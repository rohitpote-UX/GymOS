import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Download,
  Dumbbell,
  ExternalLink,
  Eye,
  LogOut,
  MapPin,
  Maximize2,
  Navigation,
  Phone,
  Power,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Smartphone,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import PosterPrint from './PosterPrint';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { confirmSheet, toast } from '../../components/feedback/feedbackStore';
import { formatDate, formatDateTime, formatNumber } from '../../lib/formatters';

interface MemberSummary {
  id: number;
  member_code: string;
  first_name: string;
  last_name: string;
  phone: string;
  status: string;
  photo_data?: string;
  avatar_url?: string;
  outstanding_balance?: number;
}

interface AttendanceItem {
  id: number;
  client_uuid?: string;
  check_in_at: string;
  check_out_at?: string;
  method: string;
  latitude?: number;
  longitude?: number;
  member: MemberSummary;
}

interface GymQrItem {
  id: number;
  gym_id: number;
  branch_id: number;
  token: string;
  code: string;
  name: string;
  is_active: boolean;
  require_location: boolean;
  latitude?: number;
  longitude?: number;
  radius_meters: number;
  require_staff_confirmation: boolean;
  scan_count: number;
  last_scanned_at?: string;
  created_at: string;
  branch?: {
    id: number;
    name: string;
    code?: string;
    address?: string;
    city?: string;
    phone?: string;
  };
}


/** Self check-in QR posters: create, secure and print branch QR codes. Moved from Attendance.tsx. */
export default function QrPosters() {
  const { t, i18n } = useTranslation();
  const { activeBranchId, user } = useAuth();

  // Self Check-in QR Codes State
  const [qrCodes, setQrCodes] = useState<GymQrItem[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<number | 'all'>('all');
  const [selectedQr, setSelectedQr] = useState<GymQrItem | null>(null);
  const [generatingQr, setGeneratingQr] = useState(false);
  const [qrActivityLogs, setQrActivityLogs] = useState<AttendanceItem[]>([]);
  const [loadingQrActivity, setLoadingQrActivity] = useState(false);

  // Geofencing Form State for selected QR
  const [editingGeofence, setEditingGeofence] = useState(false);
  const [geoReqLocation, setGeoReqLocation] = useState(false);
  const [geoLat, setGeoLat] = useState<string>('');
  const [geoLon, setGeoLon] = useState<string>('');
  const [geoRadius, setGeoRadius] = useState<number>(100);
  const [updatingGeo, setUpdatingGeo] = useState(false);

  // Printable Poster Modal State
  const [posterModalOpen, setPosterModalOpen] = useState(false);
  const [posterLanguage, setPosterLanguage] = useState<'all' | 'mr' | 'hi' | 'en'>('all');
  const [posterFormat, setPosterFormat] = useState<'a4' | 'a5'>('a4');
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const fetchQrCodes = async () => {
    try {
      const branchParam = selectedBranchId && selectedBranchId !== 'all' ? `?branch_id=${selectedBranchId}` : '';
      const res = await api.get<{ data: GymQrItem[] }>(`/attendance/qr-codes${branchParam}`);
      const list = res.data.data || [];
      setQrCodes(list);

      // Select first active QR or match activeBranchId
      if (list.length > 0) {
        const found = list.find((q) => q.branch_id === activeBranchId) || list[0];
        setSelectedQr(found);
        loadQrActivity(found.id);
        setGeoReqLocation(found.require_location);
        setGeoLat(found.latitude?.toString() || '');
        setGeoLon(found.longitude?.toString() || '');
        setGeoRadius(found.radius_meters || 100);
      } else {
        setSelectedQr(null);
      }
    } catch (err: any) {
      console.error('Failed to load QR codes:', err);
    }
  };

  const loadQrActivity = async (qrId: number) => {
    try {
      setLoadingQrActivity(true);
      const res = await api.get<{ data: AttendanceItem[] }>(`/attendance/qr-codes/${qrId}/activity`);
      setQrActivityLogs(res.data.data || []);
    } catch {
      setQrActivityLogs([]);
    } finally {
      setLoadingQrActivity(false);
    }
  };

  useEffect(() => {
    fetchQrCodes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBranchId]);

  // QR Generation & Management Actions
  const handleGenerateNewQr = async (branchId?: number) => {
    try {
      setGeneratingQr(true);
      const targetBranch = branchId || (selectedBranchId !== 'all' ? selectedBranchId : activeBranchId);
      const res = await api.post<any>('/attendance/qr-codes', {
        branch_id: targetBranch,
        name: 'Member Self Check-In QR',
      });
      toast.success('Unique Self Check-in QR code generated successfully!');
      await fetchQrCodes();
      if (res.data.qr) {
        setSelectedQr(res.data.qr);
        loadQrActivity(res.data.qr.id);
      }
    } catch (err: any) {
      toast.error(errorMessage(err));
    } finally {
      setGeneratingQr(false);
    }
  };

  const handleRegenerateQr = async () => {
    if (!selectedQr) return;
    const ok = await confirmSheet({
      title: t('attendance.regen_title', 'Make a new QR?'),
      message: t('attendance.regen_msg', 'The old QR stops working at once. Printed posters with the old QR must be replaced.'),
      confirmText: t('attendance.regen_confirm', 'Make new QR'),
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await api.post<any>(`/attendance/qr-codes/${selectedQr.id}/regenerate`);
      toast.success('QR code token regenerated! A new secure token is now live.');
      setSelectedQr(res.data.qr);
      fetchQrCodes();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const handleToggleQrStatus = async () => {
    if (!selectedQr) return;
    try {
      const res = await api.post<any>(`/attendance/qr-codes/${selectedQr.id}/toggle-status`);
      const newActive = res.data.qr.is_active;
      toast.success(newActive ? 'QR code has been activated.' : 'QR code has been deactivated.');
      setSelectedQr(res.data.qr);
      fetchQrCodes();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const handleSaveGeofence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQr) return;
    try {
      setUpdatingGeo(true);
      const res = await api.put<any>(`/attendance/qr-codes/${selectedQr.id}`, {
        require_location: geoReqLocation,
        latitude: geoLat ? parseFloat(geoLat) : null,
        longitude: geoLon ? parseFloat(geoLon) : null,
        radius_meters: geoRadius,
      });
      toast.success('Geofencing and entrance security settings saved!');
      setSelectedQr(res.data.qr);
      setEditingGeofence(false);
      fetchQrCodes();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUpdatingGeo(false);
    }
  };

  const handleDetectCoordinates = () => {
    if (!navigator.geolocation) {
      toast.error(t('attendance.geo_unsupported', 'This phone cannot share its location.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLat(pos.coords.latitude.toFixed(6));
        setGeoLon(pos.coords.longitude.toFixed(6));
        toast.success(`Detected coordinates: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
      },
      (err) => {
        toast.error(t('attendance.geo_failed', 'Could not get the location. Please allow location access.'));
      },
      { enableHighAccuracy: true }
    );
  };

  const handleDownloadPng = () => {
    if (!selectedQr) return;
    const canvas = document.getElementById('qr-canvas-download') as HTMLCanvasElement;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `GymOS-${selectedQr.code}.png`;
    a.click();
    toast.success('QR code PNG downloaded successfully!');
  };

  const copyCheckInUrl = () => {
    if (!selectedQr) return;
    const url = `${window.location.origin}/check-in/${selectedQr.token}`;
    navigator.clipboard.writeText(url);
    toast.success('Public check-in link copied to clipboard!');
  };

  const printPoster = () => {
    window.print();
  };

  const publicUrl = selectedQr ? `${window.location.origin}/check-in/${selectedQr.token}` : '';

  return (
    <>
        <div className="space-y-6">
          {/* Branch Filter & Quick Creation Bar */}
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[var(--ak-shadow-card)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                  {t('attendance.branch_qrs', 'Branch Self Check-In QR Posters')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('attendance.branch_qrs_subtitle', 'Generate high-resolution printable posters for gym entrance')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Branch Selector */}
              {user?.branches && user.branches.length > 1 && (
                <select
                  value={selectedBranchId}
                  onChange={(e) => {
                    const val = e.target.value === 'all' ? 'all' : parseInt(e.target.value);
                    setSelectedBranchId(val);
                  }}
                  className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 font-medium"
                >
                  <option value="all">{t('att.all_gym_branches', 'All Gym Branches')}</option>
                  {user.branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              )}

              <button
                onClick={() => handleGenerateNewQr()}
                disabled={generatingQr}
                className="px-4 py-2 bg-ak-red-solid hover:bg-ak-red-hover text-white font-bold rounded-xl text-xs flex items-center gap-2 transition cursor-pointer shadow-[var(--ak-shadow-card)] disabled:opacity-50"
              >
                <QrCode className="w-4 h-4" />
                <span>{generatingQr ? 'Generating...' : 'Generate New QR'}</span>
              </button>
            </div>
          </div>

          {/* Main QR Workbench */}
          {qrCodes.length === 0 ? (
            <div className="bg-white dark:bg-slate-900/60 shadow-xs dark:shadow-none border border-slate-200 dark:border-slate-800 rounded-[1.25rem] p-12 text-center shadow-[var(--ak-shadow-card)] space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400">
                <QrCode className="w-8 h-8" />
              </div>
              <div className="max-w-md mx-auto">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {t('att.no_self_check_in_qr', 'No Self Check-in QR Codes Generated Yet')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t('att.generate_a_unique_qr_code', 'Generate a unique QR code for your gym branches. Print it on A4 paper and stick it at your front entrance so members can scan with their smartphone camera to mark attendance.')}
                </p>
              </div>
              <button
                onClick={() => handleGenerateNewQr()}
                disabled={generatingQr}
                className="px-6 py-3 bg-ak-red-solid hover:bg-ak-red-hover text-white font-bold rounded-xl text-sm transition cursor-pointer shadow-[var(--ak-shadow-card)]"
              >
                {generatingQr ? 'Generating...' : 'Generate First QR Poster'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: QR Code Visual & Actions (7 cols) */}
              <div className="lg:col-span-7 bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-[var(--ak-shadow-card)] space-y-5">
                {/* QR Selector Pills if multiple */}
                {qrCodes.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800">
                    {qrCodes.map((q) => (
                      <button
                        key={q.id}
                        onClick={() => {
                          setSelectedQr(q);
                          loadQrActivity(q.id);
                          setGeoReqLocation(q.require_location);
                          setGeoLat(q.latitude?.toString() || '');
                          setGeoLon(q.longitude?.toString() || '');
                          setGeoRadius(q.radius_meters || 100);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                          selectedQr?.id === q.id
                            ? 'bg-ak-ink text-ak-chalk font-bold'
                            : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{q.branch?.name || q.code}</span>
                      </button>
                    ))}
                  </div>
                )}

                {selectedQr && (
                  <>
                    {/* Header info */}
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                            {selectedQr.name}
                          </h3>
                          <span className={`px-2 py-0.5 rounded text-[13px] font-bold ${
                            selectedQr.is_active
                              ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                              : 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                          }`}>
                            {selectedQr.is_active ? 'Active' : 'Deactivated'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>{selectedQr.branch?.name} • {selectedQr.branch?.city || 'Main Branch'}</span>
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-[13px] text-slate-500 dark:text-slate-400 block">{t('att.code', 'Code')}</span>
                        <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                          {selectedQr.code}
                        </span>
                      </div>
                    </div>

                    {/* QR Code Presentation Box */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 p-5 rounded-2xl">
                      {/* Live Canvas / SVG Preview */}
                      <div className="flex flex-col items-center justify-center p-4 bg-white rounded-2xl shadow-[var(--ak-shadow-card)] w-fit mx-auto sm:mx-0">
                        <QRCodeCanvas
                          id="qr-canvas-download"
                          value={publicUrl}
                          size={180}
                          level="H"
                          marginSize={2}
                        />
                      </div>

                      {/* Details & Direct URL */}
                      <div className="space-y-3">
                        <div>
                          <label className="text-[13px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                            {t('att.public_self_check_in_url', 'Public Self Check-In URL')}
                          </label>
                          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 rounded-xl text-xs font-mono text-emerald-600 dark:text-emerald-400 overflow-hidden">
                            <span className="truncate flex-1">{publicUrl}</span>
                            <button
                              onClick={copyCheckInUrl}
                              className="px-2 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded font-sans text-[13px] font-semibold cursor-pointer shrink-0 transition"
                            >
                              {t('att.copy', 'Copy')}
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-white/95 dark:bg-slate-900/90 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800/60">
                            <span className="text-[13px] text-slate-500 dark:text-slate-400 block">{t('att.total_scans', 'Total Scans')}</span>
                            <span className="text-base font-extrabold text-slate-900 dark:text-white">
                              {selectedQr.scan_count || 0}
                            </span>
                          </div>
                          <div className="bg-white/95 dark:bg-slate-900/90 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800/60">
                            <span className="text-[13px] text-slate-500 dark:text-slate-400 block">{t('att.gps_shield', 'GPS Shield')}</span>
                            <span className={`text-xs font-bold ${selectedQr.require_location ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}>
                              {selectedQr.require_location ? `Active (${selectedQr.radius_meters}m)` : 'Disabled'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons: Print Poster, Download PNG, Regenerate, Toggle */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                      <button
                        onClick={() => setPosterModalOpen(true)}
                        className="py-2.5 px-3 bg-ak-red-solid hover:bg-ak-red-hover text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-[var(--ak-shadow-card)]"
                      >
                        <Printer className="w-4 h-4" />
                        <span>{t('att.print_a4_poster', 'Print A4 Poster')}</span>
                      </button>

                      <button
                        onClick={handleDownloadPng}
                        className="py-2.5 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer border border-slate-300 dark:border-slate-700"
                      >
                        <Download className="w-4 h-4" />
                        <span>{t('att.download_png', 'Download PNG')}</span>
                      </button>

                      <button
                        onClick={handleToggleQrStatus}
                        className={`py-2.5 px-3 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer border ${
                          selectedQr.is_active
                            ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40'
                            : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
                        }`}
                      >
                        <Power className="w-4 h-4" />
                        <span>{selectedQr.is_active ? 'Deactivate' : 'Activate'}</span>
                      </button>

                      <button
                        onClick={handleRegenerateQr}
                        className="py-2.5 px-3 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 border border-amber-500/30 text-amber-700 dark:text-amber-300 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                        title={t('att.invalidates_previous_token_if_compromise', 'Invalidates previous token if compromised')}
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>{t('att.regenerate', 'Regenerate')}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Right Column: Security & Fraud Prevention (5 cols) */}
              <div className="lg:col-span-5 bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-[var(--ak-shadow-card)] space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                      {t('att.entrance_geofence_fraud_shield', 'Entrance Geofence & Fraud Shield')}
                    </h3>
                  </div>
                  <span className="text-[13px] text-slate-500 dark:text-slate-400">{t('att.optional', 'Optional')}</span>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t('att.prevent_members_from_marking_attendance', 'Prevent members from marking attendance remotely by sharing photos of the QR poster. Require physical presence within your gym entrance radius.')}
                </p>

                <form onSubmit={handleSaveGeofence} className="space-y-4">
                  <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 cursor-pointer">
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white block">
                        {t('att.require_gps_geofencing', 'Require GPS Geofencing')}
                      </span>
                      <span className="text-[13px] text-slate-500 dark:text-slate-400 block">
                        {t('att.member_mobile_browser_will_verify', 'Member mobile browser will verify entrance coordinates')}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={geoReqLocation}
                      onChange={(e) => setGeoReqLocation(e.target.checked)}
                      className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                    />
                  </label>

                  {geoReqLocation && (
                    <div className="space-y-3 p-3 bg-slate-50 dark:bg-slate-950/50 rounded-xl border border-slate-200 dark:border-slate-800 animate-in fade-in duration-200">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">
                          {t('att.gym_entrance_coordinates', 'Gym Entrance Coordinates')}
                        </span>
                        <button
                          type="button"
                          onClick={handleDetectCoordinates}
                          className="text-[13px] text-emerald-600 dark:text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Navigation className="w-3 h-3" />
                          <span>{t('att.detect_location', 'Detect Location')}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[13px] text-slate-500 dark:text-slate-400 block mb-0.5">{t('att.latitude', 'Latitude')}</label>
                          <input
                            type="text"
                            value={geoLat}
                            onChange={(e) => setGeoLat(e.target.value)}
                            placeholder="e.g. 18.5204"
                            className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="text-[13px] text-slate-500 dark:text-slate-400 block mb-0.5">{t('att.longitude', 'Longitude')}</label>
                          <input
                            type="text"
                            value={geoLon}
                            onChange={(e) => setGeoLon(e.target.value)}
                            placeholder="e.g. 73.8567"
                            className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white tabular-nums"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[13px] mb-1">
                          <span className="text-slate-500 dark:text-slate-400">{t('att.allowed_distance_radius', 'Allowed Distance Radius')}</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">{geoRadius} {t('att.meters', 'meters')}</span>
                        </div>
                        <input
                          type="range"
                          min="30"
                          max="500"
                          step="10"
                          value={geoRadius}
                          onChange={(e) => setGeoRadius(parseInt(e.target.value))}
                          className="w-full accent-emerald-500 cursor-pointer"
                        />
                        <div className="flex justify-between text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
                          <span>{t('att.30m_strict_entrance', '30m (Strict entrance)')}</span>
                          <span>{t('att.150m_building_floor', '150m (Building floor)')}</span>
                          <span>{t('att.500m_campus', '500m (Campus)')}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={updatingGeo}
                    className="w-full py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold rounded-xl text-xs transition cursor-pointer border border-slate-300 dark:border-slate-700 flex items-center justify-center gap-2"
                  >
                    {updatingGeo ? <RotateCcw className="w-3.5 h-3.5 animate-spin" /> : <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                    <span>{t('att.save_security_policy', 'Save Security Policy')}</span>
                  </button>
                </form>
              </div>

              {/* Bottom Row: Today's Self Check-in Activity Log (12 cols) */}
              <div className="lg:col-span-12 bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[var(--ak-shadow-card)]">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                      {t('att.today_s_self_check_in', 'Today\'s Self Check-In Activity Feed')}
                    </h3>
                  </div>
                  {selectedQr && (
                    <button
                      onClick={() => loadQrActivity(selectedQr.id)}
                      className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
                      title={t('att.refresh', 'Refresh')}
                    >
                      <RotateCcw className={`w-3.5 h-3.5 ${loadingQrActivity ? 'animate-spin' : ''}`} />
                    </button>
                  )}
                </div>

                {loadingQrActivity ? (
                  <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-xs">
                    {t('att.loading_scan_activity', 'Loading scan activity...')}
                  </div>
                ) : qrActivityLogs.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-xs">
                    {t('att.no_members_have_checked_in', 'No members have checked in via this QR code yet today.')}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100/80 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 text-[13px] border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-4">{t('att.member_name', 'Member Name')}</th>
                          <th className="py-2.5 px-4">{t('att.member_code', 'Member Code')}</th>
                          <th className="py-2.5 px-4">{t('att.mobile', 'Mobile')}</th>
                          <th className="py-2.5 px-4">{t('att.check_in_time', 'Check-In Time')}</th>
                          <th className="py-2.5 px-4">{t('att.check_out', 'Check-Out')}</th>
                          <th className="py-2.5 px-4 text-right">{t('att.method', 'Method')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-800 dark:text-slate-200">
                        {qrActivityLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/30">
                            <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                              {log.member?.first_name} {log.member?.last_name}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                              {log.member?.member_code}
                            </td>
                            <td className="py-2.5 px-4 tabular-nums text-slate-700 dark:text-slate-300">
                              {log.member?.phone}
                            </td>
                            <td className="py-2.5 px-4 tabular-nums text-emerald-600 dark:text-emerald-400">
                              {log.check_in_at}
                            </td>
                            <td className="py-2.5 px-4 tabular-nums text-slate-500 dark:text-slate-400">
                              {log.check_out_at || 'Currently inside'}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <span className="px-2 py-0.5 rounded text-[13px] font-medium bg-teal-500/20 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                                {t('att.mobile_camera_scan', 'Mobile Camera Scan')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

      {posterModalOpen && selectedQr && (
        <PosterPrint
          selectedQr={selectedQr}
          user={user}
          publicUrl={publicUrl}
          posterLanguage={posterLanguage}
          setPosterLanguage={setPosterLanguage}
          posterFormat={posterFormat}
          setPosterFormat={setPosterFormat}
          setPosterModalOpen={setPosterModalOpen}
          printPoster={printPoster}
        />
      )}
    </>
  );
}
