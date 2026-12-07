import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { setAppLanguage } from '../i18n';
import {
  CheckCircle2,
  AlertCircle,
  MapPin,
  Clock,
  Dumbbell,
  Phone,
  ShieldCheck,
  UserCheck,
  Sparkles,
  ArrowRight,
  RefreshCw,
  AlertTriangle,
  Calendar,
  Languages,
  Ticket,
  User,
  CreditCard,
  QrCode,
  Check,
  Printer,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import api, { errorMessage } from '../api/client';
import { toast } from '../components/feedback/feedbackStore';
import { useAuth } from '../context/AuthContext';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { formatDate, formatCurrency } from '../lib/formatters';
import { openCheckout } from '../lib/razorpay';

interface QrInfo {
  valid: boolean;
  token?: string;
  qr_code?: string;
  gym: {
    id?: number;
    name: string;
    slug?: string;
    logo_url?: string;
    phone?: string;
  };
  branch: {
    id?: number;
    name: string;
    code?: string;
    address?: string;
    city?: string;
    phone?: string;
  };
  visitor_pass?: {
    enabled: boolean;
    base_price: number;
    gst_rate: number;
    gst_amount: number;
    total_amount: number;
    currency: string;
    access_hours: string;
    valid_for: string;
    online_pay_available?: boolean;
    fake?: boolean;
  };
  settings?: {
    dues_policy?: string;
    require_location?: boolean;
    radius_meters?: number;
    require_staff_confirmation?: boolean;
  };
}

interface VerifiedMember {
  id: number;
  name: string;
  member_code: string;
  phone: string;
  raw_phone?: string;
  plan_name: string;
  end_date: string;
  days_remaining: number;
  outstanding_balance: number;
  dues_warning?: string | null;
}

interface VisitorPassReceipt {
  id: number;
  pass_code: string;
  full_name: string;
  phone: string;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  valid_on: string;
  check_in_at: string;
  expires_at: string;
  attendance_log_id?: number;
  branch?: {
    name: string;
    address?: string;
    city?: string;
  };
}

export default function SelfCheckIn() {
  const { token, gymSlug, branchCode } = useParams<{ token?: string; gymSlug?: string; branchCode?: string }>();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();

  // Selected Tab: 'member' | 'visitor'
  const [activeMode, setActiveMode] = useState<'member' | 'visitor'>('member');

  const [loading, setLoading] = useState(true);
  const [qrInfo, setQrInfo] = useState<QrInfo | null>(null);
  const [activeToken, setActiveToken] = useState<string | null>(token || null);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);

  // Current live time ticker
  const [currentTime, setCurrentTime] = useState(new Date());

  // Existing Member flow state
  const [phone, setPhone] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [staffPunching, setStaffPunching] = useState(false);
  const [verifiedMember, setVerifiedMember] = useState<VerifiedMember | null>(null);
  const [confirmationToken, setConfirmationToken] = useState<string | null>(null);
  const [alreadyCheckedInMessage, setAlreadyCheckedInMessage] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [duesBlockedError, setDuesBlockedError] = useState<string | null>(null);

  // Check-in confirmation state
  const [confirming, setConfirming] = useState(false);
  const [checkedInSuccess, setCheckedInSuccess] = useState<{
    check_in_time: string;
    check_in_date: string;
    branch_name: string;
    member_name: string;
    plan_name: string;
  } | null>(null);

  // Visitor Pass flow state
  const [visitorForm, setVisitorForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    gender: 'male',
    emergency_contact: '',
  });
  const [visitorSubmitting, setVisitorSubmitting] = useState(false);
  const [visitorError, setVisitorError] = useState<string | null>(null);
  const [visitorPassReceipt, setVisitorPassReceipt] = useState<VisitorPassReceipt | null>(null);

  // Keep live time updated
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Restore saved language preference
  useEffect(() => {
    const savedLang = localStorage.getItem('gym_checkin_lang');
    if (savedLang && ['en', 'mr', 'hi'].includes(savedLang)) {
      void setAppLanguage(savedLang, 'gym_checkin_lang');
    }
  }, []);

  // Load facility info by either Token or GymSlug + BranchCode
  useEffect(() => {
    const fetchFacility = async () => {
      try {
        setLoading(true);
        setErrorStatus(null);

        let res;
        if (gymSlug && branchCode) {
          res = await api.get<QrInfo>(`/self-check-in/resolve/${gymSlug}/${branchCode}`);
        } else if (token) {
          res = await api.get<QrInfo>(`/self-check-in/info/${token}`);
        } else {
          setErrorStatus('No gym or branch specified in check-in URL.');
          setLoading(false);
          return;
        }

        setQrInfo(res.data);
        if (res.data.token) {
          setActiveToken(res.data.token);
        }

        // Check if member phone is remembered on this device
        const remembered = localStorage.getItem('gym_remembered_phone');
        if (remembered) {
          setPhone(remembered);
          if (res.data.token) {
            autoVerify(remembered, res.data.token);
          }
        } else if (user && user.role === 'member' && user.phone) {
          setPhone(user.phone);
          if (res.data.token) {
            autoVerify(user.phone, res.data.token);
          }
        }
      } catch (err: any) {
        const msg = err.response?.data?.message || 'Unable to load gym facility information. Please ask the front desk.';
        setErrorStatus(msg);
      } finally {
        setLoading(false);
      }
    };

    fetchFacility();
  }, [token, gymSlug, branchCode]);

  const changeLanguage = (lang: string) => {
    void setAppLanguage(lang, 'gym_checkin_lang');
  };

  const autoVerify = async (phoneNum: string, qrToken: string) => {
    try {
      setVerifying(true);
      setVerifyError(null);
      setDuesBlockedError(null);

      const res = await api.post<any>('/self-check-in/verify-member', {
        token: qrToken,
        phone: phoneNum,
      });

      if (res.data.already_checked_in) {
        setAlreadyCheckedInMessage(res.data.message);
      } else {
        setVerifiedMember(res.data.member);
        setConfirmationToken(res.data.confirmation_token);
      }
    } catch (err: any) {
      if (err.response?.data?.dues_blocked) {
        setDuesBlockedError(err.response.data.message);
      } else {
        // Silently skip auto-verify error so user can input manually
        console.warn('Auto-verify skipped:', err.response?.data?.message);
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || !activeToken) return;
    setVerifyError(null);
    setDuesBlockedError(null);
    setAlreadyCheckedInMessage(null);
    setVerifiedMember(null);

    try {
      setVerifying(true);
      const res = await api.post<any>('/self-check-in/verify-member', {
        token: activeToken,
        phone: phone.trim(),
      });

      if (rememberDevice) {
        localStorage.setItem('gym_remembered_phone', phone.trim());
      } else {
        localStorage.removeItem('gym_remembered_phone');
      }

      if (res.data.already_checked_in) {
        setAlreadyCheckedInMessage(res.data.message);
      } else {
        setVerifiedMember(res.data.member);
        setConfirmationToken(res.data.confirmation_token);
      }
    } catch (err: any) {
      if (err.response?.data?.dues_blocked) {
        setDuesBlockedError(err.response.data.message);
      } else {
        setVerifyError(err.response?.data?.message || 'Could not verify member profile. Please contact the front desk.');
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleConfirmCheckIn = async () => {
    if (!activeToken || !confirmationToken) return;

    setConfirming(true);
    setVerifyError(null);

    const performConfirm = async (lat?: number, lon?: number) => {
      try {
        const res = await api.post<any>('/self-check-in/confirm', {
          token: activeToken,
          confirmation_token: confirmationToken,
          latitude: lat,
          longitude: lon,
        });

        if (res.data.already_checked_in) {
          setAlreadyCheckedInMessage(res.data.message);
        } else {
          setCheckedInSuccess({
            check_in_time: res.data.check_in_time,
            check_in_date: res.data.check_in_date,
            branch_name: res.data.branch_name,
            member_name: res.data.member_name,
            plan_name: res.data.plan_name,
          });
        }
      } catch (err: any) {
        setVerifyError(err.response?.data?.message || 'Failed to record attendance. Please try again or speak with the receptionist.');
      } finally {
        setConfirming(false);
      }
    };

    if (qrInfo?.settings?.require_location && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          performConfirm(position.coords.latitude, position.coords.longitude);
        },
        () => {
          setConfirming(false);
          setVerifyError(
            i18n.language === 'mr'
              ? 'जिमच्या नियमांनुसार उपस्थिती नोंदवण्यासाठी GPS लोकेशन आवश्यक आहे. कृपया लोकेशन परवानगी द्या.'
              : i18n.language === 'hi'
              ? 'जिम के नियमों के अनुसार उपस्थिति दर्ज करने के लिए GPS लोकेशन अनिवार्य है। कृपया लोकेशन अनुमति दें।'
              : 'Gym policy requires GPS location verification. Please allow location access to check in.'
          );
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } else {
      performConfirm();
    }
  };

  // -------------------------------------------------------------
  // VISITOR 1-DAY PASS PAYMENT & VERIFICATION
  // -------------------------------------------------------------
  const handleVisitorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitorForm.full_name.trim() || !visitorForm.phone.trim()) {
      setVisitorError('Please enter your full name and 10-digit mobile number.');
      return;
    }

    setVisitorSubmitting(true);
    setVisitorError(null);

    try {
      // 1. Create order on backend with dynamic pricing & taxes
      const orderRes = await api.post<any>('/self-check-in/visitor-order', {
        token: activeToken,
        gym_slug: gymSlug,
        branch_code: branchCode,
        full_name: visitorForm.full_name.trim(),
        phone: visitorForm.phone.trim(),
        email: visitorForm.email.trim() || undefined,
        gender: visitorForm.gender,
        emergency_contact: visitorForm.emergency_contact.trim() || undefined,
      });

      const orderData = orderRes.data;

      const paymentResponse = await openCheckout({
        key: orderData.razorpay_key_id,
        amount_paise: orderData.amount_paise,
        order_id: orderData.order_id,
        name: orderData.gym_name || qrInfo?.gym?.name || 'GymOS Fitness',
        description: `1-Day Visitor Pass (${orderData.pass_code})`,
        prefill: {
          name: visitorForm.full_name,
          contact: visitorForm.phone,
          email: visitorForm.email,
        },
        fake: Boolean(orderData.fake ?? pricing.fake),
        confirmText: t(
          'checkin.confirm_test_payment',
          'Test payment: Confirm simulated 1-Day Visitor Pass payment?'
        ),
      });

      if (!paymentResponse) {
        setVisitorSubmitting(false);
        return;
      }

      await verifyVisitorPayment(
        orderData.pass_code,
        paymentResponse.razorpay_payment_id,
        paymentResponse.razorpay_order_id,
        paymentResponse.razorpay_signature
      );
    } catch (err: any) {
      const code = err?.response?.data?.code;
      if (code === 'online_pay_off') {
        setVisitorError(
          t('checkin.pay_at_reception', 'Please pay at the reception counter')
        );
      } else {
        setVisitorError(
          errorMessage(err) ||
            'Failed to initiate pass order. Please check with reception.'
        );
      }
      setVisitorSubmitting(false);
    }
  };

  const verifyVisitorPayment = async (
    passCode: string,
    paymentId: string,
    orderId?: string,
    signature?: string | null
  ) => {
    try {
      const res = await api.post<any>('/self-check-in/visitor-verify-payment', {
        pass_code: passCode,
        razorpay_payment_id: paymentId,
        razorpay_order_id: orderId,
        razorpay_signature: signature,
      });

      if (res.data.success) {
        setVisitorPassReceipt(res.data.pass);
      } else {
        setVisitorError(res.data.message || 'Payment verification could not be completed.');
      }
    } catch (err: any) {
      setVisitorError(err.response?.data?.message || 'Payment verification failed.');
    } finally {
      setVisitorSubmitting(false);
    }
  };

  const pricing = qrInfo?.visitor_pass || {
    enabled: true,
    base_price: 200,
    gst_rate: 18,
    gst_amount: 36,
    total_amount: 236,
    currency: 'INR',
    access_hours: '06:00 AM - 10:00 PM',
    valid_for: 'Today until facility closing',
    online_pay_available: false,
    fake: false,
  };
  const visitorOnlinePayAvailable = Boolean(pricing.online_pay_available);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white flex flex-col justify-between selection:bg-ak-red-solid selection:text-white font-sans overflow-x-clip">
      {/* Top Header / Facility Brand Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-md mx-auto px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {qrInfo?.gym?.logo_url ? (
              <img
                src={qrInfo.gym.logo_url}
                alt={qrInfo.gym.name}
                className="w-9 h-9 rounded-xl object-cover border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-ak-red-solid flex items-center justify-center font-extrabold text-white text-base shadow-[var(--ak-shadow-card)] shrink-0">
                <Dumbbell className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="font-extrabold text-slate-900 dark:text-white text-sm leading-tight truncate">
                {qrInfo?.gym?.name || 'Gym Facility'}
              </h1>
              <p className="text-[13px] text-ak-red font-semibold flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">{qrInfo?.branch?.name || 'Main Branch'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <ThemeSwitcher variant="icon" />
            {/* Multilingual Switcher */}
            <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800/80 rounded-xl p-1 border border-slate-300 dark:border-slate-700/80 text-xs">
              <button
                onClick={() => changeLanguage('en')}
                className={`px-2 py-1 rounded-lg font-bold transition text-[13px] cursor-pointer ${
                  i18n.language === 'en'
                    ? 'bg-ak-red-solid text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                onClick={() => changeLanguage('mr')}
                className={`px-2 py-1 rounded-lg font-bold transition text-[13px] cursor-pointer ${
                  i18n.language === 'mr'
                    ? 'bg-ak-red-solid text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                मराठी
              </button>
              <button
                onClick={() => changeLanguage('hi')}
                className={`px-2 py-1 rounded-lg font-bold transition text-[13px] cursor-pointer ${
                  i18n.language === 'hi'
                    ? 'bg-ak-red-solid text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                हिंदी
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-md w-full mx-auto p-4 flex flex-col justify-start space-y-4">
        {/* Loading Spinner */}
        {loading ? (
          <div className="text-center py-20 bg-white dark:bg-slate-900/60 shadow-xs dark:shadow-none rounded-[1.25rem] border border-slate-200 dark:border-slate-800/80 p-8 shadow-[var(--ak-shadow-card)] my-auto">
            <RefreshCw className="w-10 h-10 text-red-500 animate-spin mx-auto mb-4" />
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-200">
              {i18n.language === 'mr'
                ? 'जिम तपशील तपासत आहे...'
                : i18n.language === 'hi'
                ? 'जिम विवरण सत्यापित हो रहा है...'
                : 'Connecting to gym facility...'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {i18n.language === 'mr' ? 'कृपया एक क्षण थांबा' : i18n.language === 'hi' ? 'कृपया प्रतीक्षा करें' : 'Please wait a moment'}
            </p>
          </div>
        ) : errorStatus ? (
          /* Error Screen */
          <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-500/30 rounded-[1.25rem] p-6 text-center shadow-[var(--ak-shadow-card)] my-auto">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto mb-4 text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
              {i18n.language === 'mr' ? 'क्यूआर कोड अमान्य आहे' : i18n.language === 'hi' ? 'क्यूआर कोड अमान्य है' : 'Check-In Unavailable'}
            </h2>
            <p className="text-sm text-rose-700 dark:text-rose-200/90 mb-6 leading-relaxed">
              {errorStatus}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900/60 shadow-xs dark:shadow-none p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              {i18n.language === 'mr'
                ? 'कृपया जिम स्वागत कक्षाशी (रिसेप्शन) संपर्क साधा.'
                : i18n.language === 'hi'
                ? 'कृपया जिम स्वागत डेस्क से संपर्क करें।'
                : 'Please ask the gym reception desk for assistance or scan the counter QR.'}
            </p>
          </div>
        ) : visitorPassReceipt ? (
          /* ----------------------------------------------------------- */
          /* VISITOR PASS ISSUED & ATTENDANCE RECORDED CELEBRATION CARD  */
          /* ----------------------------------------------------------- */
          <div className="bg-ak-surface border border-emerald-500/40 rounded-[1.25rem] p-6 text-center shadow-[var(--ak-shadow-card)] animate-in zoom-in-95 duration-200 space-y-5">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400 shadow-[var(--ak-shadow-card)]">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-extrabold">
                <Sparkles className="w-3.5 h-3.5" />
                {i18n.language === 'mr' ? 'वन-डे पास सक्रिय व हजेरी नोंदवली!' : i18n.language === 'hi' ? 'वन-डे पास सक्रिय और उपस्थिति दर्ज!' : 'Visitor Pass Active & Attendance Logged!'}
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2">
                {visitorPassReceipt.full_name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                {t('att.pass', 'Pass:')} {visitorPassReceipt.pass_code}
              </p>
            </div>

            {/* Turnstile / Front Desk Scannable QR Code */}
            <div className="p-4 bg-white rounded-2xl inline-block shadow-[var(--ak-shadow-card)]">
              <QRCodeSVG
                value={`VISITOR:${visitorPassReceipt.pass_code}`}
                size={170}
                level="H"
                includeMargin={false}
              />
            </div>

            <div className="bg-white/95 dark:bg-slate-900/90 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 text-left space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">{t('att.validity', 'Validity:')}</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{t('att.today_until_facility_closing', 'Today until facility closing')}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">{t('att.amount_paid', 'Amount Paid:')}</span>
                <span className="font-bold text-slate-900 dark:text-white">₹{visitorPassReceipt.total_amount} {t('att.incl_gst', '(Incl. GST)')}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">{t('att.branch_2', 'Branch:')}</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{qrInfo?.branch?.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">{t('att.check_in_time_3', 'Check-in Time:')}</span>
                <span className="tabular-nums text-slate-700 dark:text-slate-300">
                  {new Date(visitorPassReceipt.check_in_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>

            <p className="text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {t('att.show_this_pass_code_to', 'Show this pass code to the floor trainer or scan at the turnstile gate. Welcome to')} {qrInfo?.gym?.name}!
            </p>

            <button
              onClick={() => window.print()}
              className="w-full py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer border border-slate-300 dark:border-slate-700"
            >
              <Printer className="w-4 h-4" />
              <span>{t('att.save_print_digital_pass', 'Save / Print Digital Pass')}</span>
            </button>
          </div>
        ) : checkedInSuccess ? (
          /* ----------------------------------------------------------- */
          /* EXISTING MEMBER CHECK-IN SUCCESS CELEBRATION                */
          /* ----------------------------------------------------------- */
          <div className="bg-ak-surface border border-emerald-500/40 rounded-[1.25rem] p-6 text-center shadow-[var(--ak-shadow-card)] animate-in zoom-in-95 duration-200 space-y-5">
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400 shadow-[var(--ak-shadow-card)]">
              <CheckCircle2 className="w-12 h-12" />
            </div>

            <div>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-extrabold">
                <Sparkles className="w-3.5 h-3.5" />
                {i18n.language === 'mr' ? 'उपस्थिती यशस्वी!' : i18n.language === 'hi' ? 'उपस्थिति दर्ज हो गई!' : 'Check-In Successful!'}
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2">
                {checkedInSuccess.member_name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {checkedInSuccess.plan_name}
              </p>
            </div>

            <div className="bg-white/95 dark:bg-slate-900/90 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 text-left space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  {i18n.language === 'mr' ? 'हजेरी वेळ' : i18n.language === 'hi' ? 'समय' : 'Time'}
                </span>
                <span className="font-bold text-slate-900 dark:text-white text-sm">
                  {checkedInSuccess.check_in_time}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  {i18n.language === 'mr' ? 'तारीख' : i18n.language === 'hi' ? 'दिनांक' : 'Date'}
                </span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {formatDate(checkedInSuccess.check_in_date, i18n.language)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  {i18n.language === 'mr' ? 'शाखा' : i18n.language === 'hi' ? 'शाखा' : 'Branch'}
                </span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {checkedInSuccess.branch_name}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              💪 {i18n.language === 'mr' ? 'आजचा व्यायाम जोरदार करा!' : i18n.language === 'hi' ? 'आज का वर्कआउट शानदार बनाएं!' : 'Have a powerful workout session today!'}
            </div>

            <Link
              to="/portal"
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition border border-slate-300 dark:border-slate-700"
            >
              {i18n.language === 'mr' ? 'माझे सदस्य पोर्टल पहा' : i18n.language === 'hi' ? 'सदस्य पोर्टल देखें' : 'View Member Portal'}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          /* ----------------------------------------------------------- */
          /* STANDARD CHECK-IN INTERFACE: TWO LARGE PRIMARY OPTIONS      */
          /* ----------------------------------------------------------- */
          <div className="space-y-4">
            {/* Live Facility Context Bar */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <div>
                <span className="text-[13px] font-bold text-slate-500 dark:text-slate-400 block">
                  {currentTime.toLocaleDateString(i18n.language === 'mr' ? 'mr-IN' : i18n.language === 'hi' ? 'hi-IN' : 'en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
                <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[13px] text-emerald-600 dark:text-emerald-400 font-bold block">
                  {t('att.gym_open', '● Gym Open')}
                </span>
                <span className="text-[13px] text-slate-500 dark:text-slate-400">
                  {pricing.access_hours}
                </span>
              </div>
            </div>

            {/* TWO LARGE PRIMARY MODE CARDS */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveMode('member');
                  setVerifyError(null);
                  setDuesBlockedError(null);
                }}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  activeMode === 'member'
                    ? 'bg-ak-red-solid text-white border-ak-red-solid shadow-[var(--ak-shadow-card)]'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <User className="w-6 h-6" />
                  {activeMode === 'member' && <CheckCircle2 className="w-4 h-4 text-white" />}
                </div>
                <div>
                  <h3 className="font-extrabold text-sm">
                    {i18n.language === 'mr' ? 'विद्यमान सदस्य' : i18n.language === 'hi' ? 'मौजूदा सदस्य' : 'Existing Member'}
                  </h3>
                  <p className="text-[13px] opacity-80 mt-0.5">
                    {i18n.language === 'mr' ? 'सेल्फ हजेरी नोंदवा' : i18n.language === 'hi' ? 'सेल्फ अटेंडेंस' : 'Mark Daily Attendance'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveMode('visitor');
                  setVisitorError(null);
                }}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  activeMode === 'visitor'
                    ? 'bg-ak-red-solid text-white border-ak-red-solid shadow-[var(--ak-shadow-card)]'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <Ticket className="w-6 h-6" />
                  {activeMode === 'visitor' && <CheckCircle2 className="w-4 h-4 text-white" />}
                </div>
                <div>
                  <h3 className="font-extrabold text-sm">
                    {i18n.language === 'mr' ? 'वन-डे व्हिजिटर' : i18n.language === 'hi' ? '1-डे विजिटर' : 'Visitor / 1-Day Pass'}
                  </h3>
                  <p className="text-[13px] opacity-80 mt-0.5">
                    ₹{pricing.total_amount} {i18n.language === 'mr' ? 'एक दिवसाचा प्रवेश' : i18n.language === 'hi' ? 'एक दिन प्रवेश' : 'Single Day Pass'}
                  </p>
                </div>
              </button>
            </div>

            {/* ======================================================== */}
            {/* OPTION 1: EXISTING MEMBER WORKFLOW                       */}
            {/* ======================================================== */}
            {user && user.role !== 'member' && activeToken && (
              <div className="ak-card p-4 flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-ak-ink">{t('selfcheck.staff_hint', 'You are logged in as staff')}</p>
                <button
                  type="button"
                  disabled={staffPunching}
                  onClick={async () => {
                    setStaffPunching(true);
                    try {
                      const res = await api.post<{ state: 'in' | 'out'; today: { in: string | null; out: string | null } }>('/attendance/staff/punch', { qr_token: activeToken });
                      toast.success(
                        res.data.state === 'in'
                          ? t('staff_att.punched_in', 'Punched in at {{time}}', { time: res.data.today.in })
                          : t('staff_att.punched_out', 'Punched out at {{time}}', { time: res.data.today.out })
                      );
                    } catch (err) {
                      toast.error(errorMessage(err));
                    } finally {
                      setStaffPunching(false);
                    }
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-ak-red-solid text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {t('selfcheck.punch_staff', 'Punch in as staff')}
                </button>
              </div>
            )}

            {activeMode === 'member' && (
              <div className="bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-[1.25rem] p-5 shadow-[var(--ak-shadow-card)] space-y-4">
                {alreadyCheckedInMessage ? (
                  /* Already checked in today */
                  <div className="text-center py-4 space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-600 dark:text-amber-400">
                      <UserCheck className="w-7 h-7" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {i18n.language === 'mr' ? 'आज हजेरी आधीच नोंदवली आहे' : i18n.language === 'hi' ? 'आज की उपस्थिति पहले से दर्ज है' : 'Already Checked In Today'}
                    </h3>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {alreadyCheckedInMessage}
                    </p>
                    <button
                      onClick={() => {
                        setAlreadyCheckedInMessage(null);
                        setVerifiedMember(null);
                        setPhone('');
                      }}
                      className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold"
                    >
                      {i18n.language === 'mr' ? 'दुसऱ्या सदस्यासाठी तपासा' : i18n.language === 'hi' ? 'अन्य सदस्य के लिए जांचें' : 'Check for another member'}
                    </button>
                  </div>
                ) : duesBlockedError ? (
                  /* Dues Blocked Notice */
                  <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-center space-y-3">
                    <div className="w-12 h-12 rounded-xl bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                      <AlertTriangle className="w-6 h-6" />
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                      {i18n.language === 'mr' ? 'प्रवेश थांबवण्यात आला आहे' : i18n.language === 'hi' ? 'प्रवेश रोका गया' : 'Check-In Blocked: Pending Dues'}
                    </h4>
                    <p className="text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                      {duesBlockedError}
                    </p>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400">
                      {t('att.please_clear_your_outstanding_membership', 'Please clear your outstanding membership dues at the reception counter to continue.')}
                    </p>
                    <button
                      onClick={() => setDuesBlockedError(null)}
                      className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold"
                    >
                      {t('att.try_again', 'Try Again')}
                    </button>
                  </div>
                ) : !verifiedMember ? (
                  /* Step 1: Member Phone / Code Input */
                  <form onSubmit={handleVerify} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        {i18n.language === 'mr'
                          ? 'नोंदणीकृत मोबाईल नंबर किंवा सदस्य आयडी'
                          : i18n.language === 'hi'
                          ? 'पंजीकृत मोबाइल नंबर या सदस्य आईडी'
                          : 'Registered Mobile Number or Member ID'}
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder={t('att.e_g_98220_12345_icf', 'e.g. 98220 12345 / ICF-0001')}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700/80 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-ak-red focus:ring-1 focus:ring-ak-red"
                          autoFocus
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-500 dark:text-slate-400">
                      <input
                        type="checkbox"
                        checked={rememberDevice}
                        onChange={(e) => setRememberDevice(e.target.checked)}
                        className="w-4 h-4 accent-ak-red rounded cursor-pointer"
                      />
                      <span>
                        {i18n.language === 'mr' ? 'हे डिव्हाइस लक्षात ठेवा' : i18n.language === 'hi' ? 'यह डिवाइस याद रखें' : 'Remember this device for faster check-in'}
                      </span>
                    </label>

                    {verifyError && (
                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        <span>{verifyError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={verifying || !phone.trim()}
                      className="w-full py-3.5 px-4 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover active:scale-[0.98] disabled:opacity-50 text-white font-extrabold text-sm shadow-[var(--ak-shadow-card)] transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {verifying ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>{i18n.language === 'mr' ? 'पडताळणी करत आहे...' : i18n.language === 'hi' ? 'सत्यापित हो रहा है...' : 'Verifying profile...'}</span>
                        </>
                      ) : (
                        <>
                          <span>{i18n.language === 'mr' ? 'सदस्यत्व तपासा' : i18n.language === 'hi' ? 'सदस्यता जांचें' : 'Verify Membership'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  /* Step 2: Member Verified — Confirm Attendance */
                  <div className="space-y-4 animate-in fade-in duration-200">
                    <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[13px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          {i18n.language === 'mr' ? 'सदस्य ओळख पटली' : i18n.language === 'hi' ? 'पहचान सत्यापित' : 'Member Verified'}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[13px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {verifiedMember.member_code}
                        </span>
                      </div>

                      <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                        {verifiedMember.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          localStorage.removeItem('gym_remembered_phone');
                          setVerifiedMember(null);
                          setConfirmationToken(null);
                          setPhone('');
                        }}
                        className="text-xs font-semibold text-ak-muted underline cursor-pointer"
                      >
                        {t('selfcheck.not_you', 'Not you? Use another number')}
                      </button>
                      <p className="text-xs text-ak-red font-semibold mt-0.5">
                        {verifiedMember.plan_name}
                      </p>

                      <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-slate-500 dark:text-slate-400 block text-[13px]">
                            {i18n.language === 'mr' ? 'मुदत संपण्याची तारीख' : i18n.language === 'hi' ? 'समाप्ति तिथि' : 'Valid Until'}
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {formatDate(verifiedMember.end_date, i18n.language)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400 block text-[13px]">
                            {i18n.language === 'mr' ? 'शिल्लक दिवस' : i18n.language === 'hi' ? 'शेष दिन' : 'Days Remaining'}
                          </span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            {verifiedMember.days_remaining} {i18n.language === 'mr' ? 'दिवस' : i18n.language === 'hi' ? 'दिन' : 'days'}
                          </span>
                        </div>
                      </div>

                      {verifiedMember.dues_warning && (
                        <div className="mt-3 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-[13px] flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>{verifiedMember.dues_warning}</span>
                          </span>
                        </div>
                      )}
                    </div>

                    {verifyError && (
                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        <span>{verifyError}</span>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setVerifiedMember(null);
                          setConfirmationToken(null);
                        }}
                        className="py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer border border-slate-300 dark:border-slate-700"
                      >
                        {i18n.language === 'mr' ? 'मागे जा' : i18n.language === 'hi' ? 'पीछे' : 'Back'}
                      </button>

                      <button
                        type="button"
                        disabled={confirming}
                        onClick={handleConfirmCheckIn}
                        className="flex-1 py-3.5 px-4 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover active:scale-[0.98] disabled:opacity-50 text-white font-extrabold text-sm shadow-[var(--ak-shadow-card)] transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {confirming ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>{i18n.language === 'mr' ? 'हजेरी नोंदवत आहे...' : i18n.language === 'hi' ? 'उपस्थिति दर्ज हो रही है...' : 'Marking Attendance...'}</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-5 h-5" />
                            <span>{i18n.language === 'mr' ? 'हजेरी निश्चित करा' : i18n.language === 'hi' ? 'उपस्थिति दर्ज करें' : 'Confirm Check-In'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ======================================================== */}
            {/* OPTION 2: VISITOR / ONE-DAY PASS WORKFLOW                */}
            {/* ======================================================== */}
            {activeMode === 'visitor' && (
              <div className="bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-[1.25rem] p-5 shadow-[var(--ak-shadow-card)] space-y-4">
                {/* Dynamic Price Display Card */}
                <div className="p-4 rounded-2xl bg-ak-sunken border border-ak-line space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[13px] font-bold text-slate-500 dark:text-slate-400 block">
                        {t('att.one_day_facility_pass', 'One-Day Facility Pass')}
                      </span>
                      <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                        {t('att.full_gym_access_pass', 'Full Gym Access Pass')}
                      </h4>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        ₹{pricing.total_amount}
                      </span>
                      <span className="text-[13px] text-slate-500 dark:text-slate-400 block">
                        (₹{pricing.base_price} + {pricing.gst_rate}{t('att.gst_2', '% GST)')}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[13px] text-slate-500 dark:text-slate-400">
                    <span>{t('att.valid_today', '🕒 Valid Today:')} {pricing.access_hours}</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{t('att.instant_entry', 'Instant Entry')}</span>
                  </div>
                </div>

                <form onSubmit={handleVisitorSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {i18n.language === 'mr' ? 'तुमचे पूर्ण नाव' : i18n.language === 'hi' ? 'आपका पूरा नाम' : 'Full Name'} *
                    </label>
                    <input
                      type="text"
                      required
                      value={visitorForm.full_name}
                      onChange={(e) => setVisitorForm({ ...visitorForm, full_name: e.target.value })}
                      placeholder={t('att.e_g_rahul_sharma', 'e.g. Rahul Sharma')}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-ak-red"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {i18n.language === 'mr' ? 'मोबाईल नंबर' : i18n.language === 'hi' ? 'मोबाइल नंबर' : '10-Digit Mobile Number'} *
                    </label>
                    <input
                      type="tel"
                      required
                      value={visitorForm.phone}
                      onChange={(e) => setVisitorForm({ ...visitorForm, phone: e.target.value })}
                      placeholder="e.g. 98765 43210"
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-ak-red"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                        {t('att.email_optional', 'Email (Optional)')}
                      </label>
                      <input
                        type="email"
                        value={visitorForm.email}
                        onChange={(e) => setVisitorForm({ ...visitorForm, email: e.target.value })}
                        placeholder="rahul@example.com"
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                        {t('att.gender', 'Gender')}
                      </label>
                      <select
                        value={visitorForm.gender}
                        onChange={(e) => setVisitorForm({ ...visitorForm, gender: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="male">{t('att.male', 'Male')}</option>
                        <option value="female">{t('att.female', 'Female')}</option>
                        <option value="other">{t('att.other', 'Other')}</option>
                      </select>
                    </div>
                  </div>

                  {visitorError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <span>{visitorError}</span>
                    </div>
                  )}

                  {visitorOnlinePayAvailable ? (
                    <button
                      type="submit"
                      disabled={visitorSubmitting}
                      className="w-full min-h-[44px] py-3.5 px-4 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover active:scale-[0.98] disabled:opacity-50 text-white font-extrabold text-sm shadow-[var(--ak-shadow-card)] transition flex items-center justify-center gap-2 cursor-pointer mt-2"
                    >
                      {visitorSubmitting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>{t('checkin.processing_order', 'Processing Order...')}</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" />
                          <span>
                            {t('checkin.pay_and_get_pass', 'Pay ₹{{amount}} & Get 1-Day Pass', {
                              amount: pricing.total_amount,
                            })}
                          </span>
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs font-medium text-center">
                      {t('checkin.pay_at_reception', 'Please pay at the reception counter')}
                    </div>
                  )}
                </form>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer Branding */}
      <footer className="py-4 text-center text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-900">
        <p>
          {t('att.powered_by', 'Powered by')} <strong className="text-slate-500 dark:text-slate-400">{t('att.gymos', 'GymOS')}</strong> {t('att.smart_facility_infrastructure', '• Smart Facility Infrastructure')}
        </p>
      </footer>
    </div>
  );
}
