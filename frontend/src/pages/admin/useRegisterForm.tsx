import React, { useEffect, useState } from 'react';
import { Check, Upload } from 'lucide-react';
import api from '../../api/client';
import type { useAdminCore } from './useAdminCore';

/** New-gym form fields, slug check, logo and password helpers (moved as-is). */
export function useRegisterForm(prev: ReturnType<typeof useAdminCore>) {
  const { showToast } = prev;
  // -------------------------------------------------------------
  // Form State: 3-Section + New Gym Modal
  // -------------------------------------------------------------
  // Section A: Gym Information
  const [regName, setRegName] = useState('');
  const [regNameMr, setRegNameMr] = useState('');
  const [regNameHi, setRegNameHi] = useState('');
  const [regShortName, setRegShortName] = useState('');
  const [regSlug, setRegSlug] = useState('');
  const [slugManualOverride, setSlugManualOverride] = useState(false);
  const [slugChecking, setSlugChecking] = useState(false);
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);
  const [slugSuggestion, setSlugSuggestion] = useState<string | null>(null);
  const [regLogoBase64, setRegLogoBase64] = useState<string | null>(null);
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regLanguage, setRegLanguage] = useState<'en' | 'mr' | 'hi'>('en');

  // Section B: Owner Account
  const [regOwnerName, setRegOwnerName] = useState('');
  const [regOwnerMobile, setRegOwnerMobile] = useState('');
  const [regOwnerEmail, setRegOwnerEmail] = useState('');
  const [regOwnerPassword, setRegOwnerPassword] = useState('GymAdmin@2026');
  const [regOwnerConfirmPassword, setRegOwnerConfirmPassword] = useState('GymAdmin@2026');
  const [showPassword, setShowPassword] = useState(false);

  // Section C: Subscription
  const [regPlanId, setRegPlanId] = useState<number | ''>('');
  const [regPaymentOption, setRegPaymentOption] = useState<'pending' | 'paid'>('paid');
  const [regPaymentReference, setRegPaymentReference] = useState('');
  const [regPaymentMethod, setRegPaymentMethod] = useState<'bank_transfer' | 'upi' | 'cash' | 'razorpay'>('upi');
  const [regDurationMonths, setRegDurationMonths] = useState(1);

  // -------------------------------------------------------------
  // Auto-generate Slug & Live Availability Check
  // -------------------------------------------------------------
  const generateSlugFromName = (text: string) => {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  const handleGymNameChange = (val: string) => {
    setRegName(val);
    if (!slugManualOverride) {
      const generated = generateSlugFromName(val);
      setRegSlug(generated);
    }
  };

  // Debounced checkSlug
  useEffect(() => {
    if (!regSlug || regSlug.trim().length < 2) {
      setSlugAvailable(null);
      setSlugSuggestion(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSlugChecking(true);
        const res = await api.get<{ available: boolean; slug: string; suggestion?: string }>('/admin/check-slug', {
          params: { slug: regSlug },
        });
        setSlugAvailable(res.data.available);
        setSlugSuggestion(res.data.suggestion || null);
      } catch {
        setSlugAvailable(null);
      } finally {
        setSlugChecking(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [regSlug]);

  // Handle Logo Upload to Base64
  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      showToast('Logo file must be under 2MB', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRegLogoBase64(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Generate secure password
  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
    let pwd = '';
    for (let i = 0; i < 12; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setRegOwnerPassword(pwd);
    setRegOwnerConfirmPassword(pwd);
  };

  return {
    regName,
    setRegName,
    regNameMr,
    setRegNameMr,
    regNameHi,
    setRegNameHi,
    regShortName,
    setRegShortName,
    regSlug,
    setRegSlug,
    slugManualOverride,
    setSlugManualOverride,
    slugChecking,
    setSlugChecking,
    slugAvailable,
    setSlugAvailable,
    slugSuggestion,
    setSlugSuggestion,
    regLogoBase64,
    setRegLogoBase64,
    regPhone,
    setRegPhone,
    regEmail,
    setRegEmail,
    regAddress,
    setRegAddress,
    regLanguage,
    setRegLanguage,
    regOwnerName,
    setRegOwnerName,
    regOwnerMobile,
    setRegOwnerMobile,
    regOwnerEmail,
    setRegOwnerEmail,
    regOwnerPassword,
    setRegOwnerPassword,
    regOwnerConfirmPassword,
    setRegOwnerConfirmPassword,
    showPassword,
    setShowPassword,
    regPlanId,
    setRegPlanId,
    regPaymentOption,
    setRegPaymentOption,
    regPaymentReference,
    setRegPaymentReference,
    regPaymentMethod,
    setRegPaymentMethod,
    regDurationMonths,
    setRegDurationMonths,
    generateSlugFromName,
    handleGymNameChange,
    handleLogoFileChange,
    generateRandomPassword,
  };
}
