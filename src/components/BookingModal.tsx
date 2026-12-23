import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Check,
  Calendar,
  Clock,
  ChevronLeft,
  ChevronRight,
  Copy,
  Printer,
  Search,
  AlertCircle,
  Sparkles,
  MapPin,
  Phone,
} from 'lucide-react';
import type { Appointment, ClinicContent, Lang, ServiceItem } from '../types';
import { api } from '../api';
import { formatDzd, STATUS_LABELS, UI_TEXT } from '../i18n';

interface BookingModalProps {
  open: boolean;
  initialTab?: 'book' | 'track';
  initialServiceId?: string;
  lang: Lang;
  services: ServiceItem[];
  content: ClinicContent;
  onClose: () => void;
}

function getNextOpenDates(count: number, closedWeekday: number): string[] {
  const result: string[] = [];
  const d = new Date();
  while (result.length < count) {
    if (d.getDay() !== closedWeekday) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      result.push(`${y}-${m}-${day}`);
    }
    d.setDate(d.getDate() + 1);
  }
  return result;
}

function formatDateReadable(iso: string, lang: Lang): { weekday: string; dayNum: string; month: string } {
  const d = new Date(`${iso}T12:00:00Z`);
  const locale = lang === 'ar' ? 'ar-DZ' : 'fr-FR';
  return {
    weekday: new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(d),
    dayNum: new Intl.DateTimeFormat(locale, { day: '2-digit' }).format(d),
    month: new Intl.DateTimeFormat(locale, { month: 'short' }).format(d),
  };
}

export function BookingModal({
  open,
  initialTab = 'book',
  initialServiceId,
  lang,
  services,
  content,
  onClose,
}: BookingModalProps) {
  const t = UI_TEXT[lang];
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'book' | 'track'>(initialTab);
  // 6-step journey: 0 = Welcome, 1 = Service, 2 = Date, 3 = Time, 4 = Details, 5 = Confirm
  const [step, setStep] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [serviceId, setServiceId] = useState<string>('');
  const [date, setDate] = useState<string>('');
  const [slot, setSlot] = useState<string>('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [slots, setSlots] = useState<Array<{ time: string; period: 'morning' | 'afternoon'; available: boolean }>>([]);
  const [isClosed, setIsClosed] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);
  const [copied, setCopied] = useState(false);

  // Tracking state
  const [trackRef, setTrackRef] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackResult, setTrackResult] = useState<{
    reference: string;
    serviceNameFr: string;
    serviceNameAr: string;
    date: string;
    slot: string;
    period: 'morning' | 'afternoon';
    status: Appointment['status'];
    patientName: string;
    priceDzd: number;
  } | null>(null);

  const upcomingDates = getNextOpenDates(18, content.closedWeekday);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setError(null);
    setTrackError(null);
    setConfirmed(null);
    setTrackResult(null);
    setCopied(false);
    if (initialServiceId && services.some((s) => s.id === initialServiceId)) {
      setServiceId(initialServiceId);
      setStep(2);
    } else {
      setServiceId(services[0]?.id || '');
      setStep(0);
    }
    setDate(upcomingDates[0] || '');
    setSlot('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTab, initialServiceId]);

  useEffect(() => {
    if (!open || !date || tab !== 'book') return;
    let active = true;
    setLoadingSlots(true);
    setError(null);
    api
      .getAvailability(date)
      .then((res) => {
        if (!active) return;
        setIsClosed(res.isClosed);
        setSlots(res.slots);
        setSlot((prev) => (res.slots.some((s) => s.time === prev && s.available) ? prev : ''));
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'خطأ');
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [open, date, tab]);

  if (!open) return null;

  const selectedService = services.find((s) => s.id === serviceId);
  const morningSlots = slots.filter((s) => s.period === 'morning');
  const afternoonSlots = slots.filter((s) => s.period === 'afternoon');

  const handleConfirm = async () => {
    setError(null);
    if (!patientName.trim() || patientName.trim().length < 2) {
      setError(isAr ? 'يرجى إدخال الاسم الكامل.' : 'Veuillez saisir votre nom complet.');
      return;
    }
    if (!patientPhone.trim() || patientPhone.trim().length < 8) {
      setError(isAr ? 'يرجى إدخال رقم هاتف صحيح.' : 'Veuillez saisir un numéro valide.');
      return;
    }
    setSubmitting(true);
    try {
      const apt = await api.createPublicBooking({
        serviceId,
        date,
        slot,
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim(),
        notes: notes.trim(),
      });
      setConfirmed(apt);
      setStep(5);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ في الحجز';
      setError(msg);
      if (date) {
        api.getAvailability(date).then((res) => setSlots(res.slots)).catch(() => undefined);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackResult(null);
    setTrackLoading(true);
    try {
      const res = await api.trackBooking(trackRef.trim(), trackPhone.trim());
      setTrackResult(res);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'غير موجود');
    } finally {
      setTrackLoading(false);
    }
  };

  const handleCopyRef = () => {
    if (!confirmed) return;
    navigator.clipboard?.writeText(confirmed.reference).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const stepLabels = [t.welcomeStep, t.step1, t.step2, t.step3, t.step4, t.step5];
  const progressPct = ((step + 1) / 6) * 100;

  return (
    <AnimatePresence>
      <motion.div
        key="booking-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0E0B]/82 p-3 sm:p-5 backdrop-blur-md"
        onClick={onClose}
      >
        <motion.div
          key="booking-dialog"
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.97 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden border border-[#C9AD7E]/35 bg-[#1B1D18] text-[#F6F2EA] shadow-2xl"
        >
          {/* Animated gold top progress rail */}
          {tab === 'book' && (
            <div className="h-1 w-full bg-[#2B2F25]">
              <motion.div
                className="h-full bg-gradient-to-r from-[#9B7B45] via-[#E2CB9E] to-[#C9AD7E]"
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
          )}

          {/* Header */}
          <div className="flex items-center justify-between gap-4 border-b border-[#F6F2EA]/10 bg-[#151713] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-4">
              <h2 className="font-display text-2xl font-medium text-[#FCF9F4]">
                {tab === 'book' ? t.bookingTitle : t.trackTitle}
              </h2>
              <div className="flex items-center gap-1 border border-[#C9AD7E]/20 bg-[#22251E] p-0.5">
                <button
                  type="button"
                  onClick={() => setTab('book')}
                  className={`px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === 'book'
                      ? 'bg-[#C9AD7E] text-[#141512]'
                      : 'text-[#DFD2C0]/80 hover:text-[#FCF9F4]'
                  }`}
                >
                  {t.newBookingTab}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('track')}
                  className={`px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === 'track'
                      ? 'bg-[#C9AD7E] text-[#141512]'
                      : 'text-[#DFD2C0]/80 hover:text-[#FCF9F4]'
                  }`}
                >
                  {t.trackTab}
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="flex h-9 w-9 items-center justify-center text-[#DFD2C0] transition-colors hover:bg-[#2F3428] hover:text-[#FCF9F4]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Body */}
          <div className="overflow-y-auto px-5 py-6 sm:px-6">
            {tab === 'track' ? (
              <form onSubmit={handleTrack} className="space-y-5">
                <p className="text-sm text-[#DFD2C0]/85">
                  {isAr
                    ? 'أدخل الرمز المرجعي ورقم الهاتف للتحقق الفوري من حالة موعدك.'
                    : 'Saisissez votre référence unique et votre téléphone pour suivre votre rendez-vous.'}
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs text-[#C9AD7E]">{t.trackRefLabel}</label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={trackRef}
                      onChange={(e) => setTrackRef(e.target.value.toUpperCase())}
                      placeholder="ESP-2026-1041"
                      className="font-mono-num w-full border border-[#F6F2EA]/15 bg-[#141512] px-3.5 py-2.5 text-sm text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-[#C9AD7E]">{t.trackPhoneLabel}</label>
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      value={trackPhone}
                      onChange={(e) => setTrackPhone(e.target.value)}
                      placeholder="+213 661 12 34 56"
                      className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3.5 py-2.5 text-sm text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={trackLoading}
                  className="inline-flex items-center gap-2 bg-[#C9AD7E] px-6 py-2.5 text-sm font-semibold text-[#141512] transition-colors hover:bg-[#E2CB9E]"
                >
                  <Search className="h-4 w-4" />
                  {trackLoading ? '...' : t.trackSearchBtn}
                </button>

                {trackError && (
                  <div className="flex items-start gap-2.5 border border-[#D47A70]/60 bg-[#4A201D] p-3.5 text-sm text-[#FBD5D0]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{trackError}</span>
                  </div>
                )}

                {trackResult && (
                  <div className="border border-[#C9AD7E]/30 bg-[#141512] p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F6F2EA]/10 pb-3">
                      <span className="font-mono-num text-sm font-medium text-[#E2CB9E]">
                        {trackResult.reference}
                      </span>
                      <span className="text-xs font-semibold text-[#C9AD7E]">
                        {STATUS_LABELS[trackResult.status][lang]}
                      </span>
                    </div>
                    <div className="grid gap-3 text-sm sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-[#B9B3A4]">{t.fullNameLabel}</p>
                        <p className="font-medium text-[#FCF9F4]">{trackResult.patientName}</p>
                      </div>
                      <div>
                        <p className="text-xs text-[#B9B3A4]">{t.step1}</p>
                        <p className="font-medium text-[#FCF9F4]">
                          {isAr ? trackResult.serviceNameAr : trackResult.serviceNameFr}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-[#B9B3A4]">{t.step2}</p>
                        <p className="font-mono-num font-medium text-[#FCF9F4]">{trackResult.date}</p>
                      </div>
                      <div>
                        <p className="text-xs text-[#B9B3A4]">{t.step3}</p>
                        <p className="font-mono-num font-medium text-[#E2CB9E]">
                          {trackResult.slot} · {formatDzd(trackResult.priceDzd, lang)}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </form>
            ) : (
              <div className="space-y-6">
                {/* 6-step animated indicator */}
                <div className="flex items-center justify-between gap-1 border-b border-[#F6F2EA]/10 pb-4">
                  {stepLabels.map((label, idx) => {
                    const num = idx as 0 | 1 | 2 | 3 | 4 | 5;
                    const active = step === num;
                    const done = step > num;
                    return (
                      <div key={label} className="flex items-center gap-1.5 text-[11px]">
                        <span
                          className={`flex h-6 w-6 items-center justify-center font-mono-num text-[11px] font-medium transition-all ${
                            done
                              ? 'bg-[#2F3428] text-[#E2CB9E]'
                              : active
                                ? 'bg-[#C9AD7E] text-[#141512]'
                                : 'bg-[#262922] text-[#9A9587]'
                          }`}
                        >
                          {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                        </span>
                        <span
                          className={`hidden sm:inline whitespace-nowrap ${
                            active ? 'font-semibold text-[#E2CB9E]' : 'text-[#9A9587]'
                          }`}
                        >
                          {label}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {error && (
                  <div className="flex items-start gap-2.5 border border-[#D47A70]/60 bg-[#4A201D] p-3 text-xs text-[#FBD5D0]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <AnimatePresence mode="wait">
                  {/* Step 0: Welcome Screen */}
                  {step === 0 && (
                    <motion.div
                      key="step-0"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -12 }}
                      className="space-y-6 py-4 text-center"
                    >
                      <img
                        src="/assets/clinical/logo-original.jpg"
                        alt="عيادة الأمل"
                        referrerPolicy="no-referrer"
                        className="mx-auto h-20 w-20 object-contain mix-blend-lighten"
                      />
                      <div>
                        <p className="inline-flex items-center gap-1.5 text-xs text-[#C9AD7E]">
                          <Sparkles className="h-3.5 w-3.5" />
                          {isAr ? content.clinicNameAr : content.clinicName}
                        </p>
                        <h3 className="mt-2 font-display text-3xl font-medium text-[#FCF9F4]">
                          {isAr ? 'أهلاً بك في رحلة ابتسامتك' : 'Bienvenue dans votre espace de soin'}
                        </h3>
                        <p className="mx-auto mt-2 max-w-md text-sm text-[#DFD2C0]/80">
                          {isAr
                            ? 'احجز موعدك مع الدكتورة بن عربية في خطوات بسيطة مع تأكيد فوري لرمز الحجز.'
                            : 'Réservez votre consultation avec le Dr. Ben Arabia en quelques instants avec référence unique.'}
                        </p>
                      </div>
                      <div className="mx-auto grid max-w-md gap-3 border border-[#C9AD7E]/20 bg-[#141512] p-4 text-start text-xs text-[#DFD2C0] sm:grid-cols-2">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 shrink-0 text-[#C9AD7E]" />
                          <span>{content.address[lang]}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Phone className="h-4 w-4 shrink-0 text-[#C9AD7E]" />
                          <span dir="ltr" className="font-mono-num">{content.phone}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="bg-[#C9AD7E] px-8 py-3.5 text-sm font-semibold text-[#141512] transition-colors hover:bg-[#E2CB9E]"
                      >
                        {isAr ? 'ابدأ اختيار العلاج' : 'Commencer la réservation'}
                      </button>
                    </motion.div>
                  )}

                  {/* Step 1: Select Treatment */}
                  {step === 1 && (
                    <motion.div
                      key="step-1"
                      initial={{ opacity: 0, x: isAr ? -16 : 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: isAr ? 16 : -16 }}
                      className="space-y-3"
                    >
                      <p className="text-sm font-medium text-[#E2CB9E]">{t.selectTreatmentPrompt}</p>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {services.map((s) => {
                          const selected = serviceId === s.id;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setServiceId(s.id)}
                              className={`flex flex-col items-start border p-3.5 text-start transition-all ${
                                selected
                                  ? 'border-[#C9AD7E] bg-[#2F3428] text-[#FCF9F4]'
                                  : 'border-[#F6F2EA]/12 bg-[#141512] text-[#DFD2C0] hover:border-[#C9AD7E]/45'
                              }`}
                            >
                              <span className="text-sm font-semibold">{s.title[lang]}</span>
                              <span className="mt-1 font-mono-num text-xs text-[#C9AD7E]">
                                {s.durationMin} {t.servicesDuration} · {formatDzd(s.priceDzd, lang)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}

                  {/* Step 2: Select Date */}
                  {step === 2 && (
                    <motion.div
                      key="step-2"
                      initial={{ opacity: 0, x: isAr ? -16 : 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: isAr ? 16 : -16 }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-[#E2CB9E]">{t.selectDatePrompt}</p>
                        <span className="text-xs text-[#B9B3A4]">{content.workingDaysLabel[lang]}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                        {upcomingDates.map((iso) => {
                          const f = formatDateReadable(iso, lang);
                          const selected = date === iso;
                          return (
                            <button
                              key={iso}
                              type="button"
                              onClick={() => setDate(iso)}
                              className={`flex flex-col items-center border px-2 py-3 transition-colors ${
                                selected
                                  ? 'border-[#C9AD7E] bg-[#C9AD7E] text-[#141512]'
                                  : 'border-[#F6F2EA]/12 bg-[#141512] text-[#DFD2C0] hover:border-[#C9AD7E]/45'
                              }`}
                            >
                              <span className="text-[11px] opacity-85">{f.weekday}</span>
                              <span className="font-mono-num mt-0.5 text-lg font-semibold">{f.dayNum}</span>
                              <span className="text-[11px] opacity-80">{f.month}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="pt-2">
                        <label className="mb-1.5 block text-xs text-[#B9B3A4]">
                          {isAr ? 'أو اختر تاريخاً آخر:' : 'Ou choisissez une autre date :'}
                        </label>
                        <input
                          type="date"
                          dir="ltr"
                          value={date}
                          min={upcomingDates[0]}
                          onChange={(e) => setDate(e.target.value)}
                          className="border border-[#F6F2EA]/15 bg-[#141512] px-3.5 py-2 text-sm text-[#FCF9F4]"
                        />
                      </div>
                    </motion.div>
                  )}

                  {/* Step 3: Select Time Slot */}
                  {step === 3 && (
                    <motion.div
                      key="step-3"
                      initial={{ opacity: 0, x: isAr ? -16 : 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: isAr ? 16 : -16 }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between text-sm">
                        <p className="font-medium text-[#E2CB9E]">{t.selectSlotPrompt}</p>
                        <span className="inline-flex items-center gap-1.5 font-mono-num text-xs text-[#B9B3A4]">
                          <Calendar className="h-3.5 w-3.5" /> {date}
                        </span>
                      </div>

                      {loadingSlots ? (
                        <div className="grid grid-cols-4 gap-2">
                          {Array.from({ length: 8 }).map((_, i) => (
                            <div key={i} className="h-10 animate-pulse bg-[#2A2D25]" />
                          ))}
                        </div>
                      ) : isClosed ? (
                        <div className="border border-[#C9AD7E]/25 bg-[#141512] p-5 text-sm text-[#DFD2C0]">
                          {t.noSlotsClosed}
                        </div>
                      ) : slots.every((s) => !s.available) ? (
                        <div className="border border-[#C9AD7E]/25 bg-[#141512] p-5 text-sm text-[#DFD2C0]">
                          {t.noSlotsFull}
                        </div>
                      ) : (
                        <div className="space-y-5">
                          <div>
                            <p className="mb-2 flex items-center gap-1.5 text-xs text-[#C9AD7E]">
                              <Clock className="h-3.5 w-3.5" /> {t.morning}
                            </p>
                            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                              {morningSlots.map((s) => (
                                <button
                                  key={s.time}
                                  type="button"
                                  disabled={!s.available}
                                  onClick={() => setSlot(s.time)}
                                  className={`border px-3 py-2.5 font-mono-num text-xs font-medium transition-colors ${
                                    !s.available
                                      ? 'cursor-not-allowed border-[#F6F2EA]/5 bg-[#141512]/50 text-[#66635A] line-through'
                                      : slot === s.time
                                        ? 'border-[#C9AD7E] bg-[#C9AD7E] text-[#141512]'
                                        : 'border-[#F6F2EA]/15 bg-[#141512] text-[#FCF9F4] hover:border-[#C9AD7E]'
                                  }`}
                                >
                                  {s.time}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <p className="mb-2 flex items-center gap-1.5 text-xs text-[#C9AD7E]">
                              <Clock className="h-3.5 w-3.5" /> {t.afternoon}
                            </p>
                            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                              {afternoonSlots.map((s) => (
                                <button
                                  key={s.time}
                                  type="button"
                                  disabled={!s.available}
                                  onClick={() => setSlot(s.time)}
                                  className={`border px-3 py-2.5 font-mono-num text-xs font-medium transition-colors ${
                                    !s.available
                                      ? 'cursor-not-allowed border-[#F6F2EA]/5 bg-[#141512]/50 text-[#66635A] line-through'
                                      : slot === s.time
                                        ? 'border-[#C9AD7E] bg-[#C9AD7E] text-[#141512]'
                                        : 'border-[#F6F2EA]/15 bg-[#141512] text-[#FCF9F4] hover:border-[#C9AD7E]'
                                  }`}
                                >
                                  {s.time}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {/* Step 4: Details */}
                  {step === 4 && (
                    <motion.div
                      key="step-4"
                      initial={{ opacity: 0, x: isAr ? -16 : 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: isAr ? 16 : -16 }}
                      className="space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border border-[#C9AD7E]/25 bg-[#141512] p-3.5 text-xs">
                        <span className="font-semibold text-[#FCF9F4]">
                          {selectedService?.title[lang]}
                        </span>
                        <span className="font-mono-num text-[#E2CB9E]">
                          {date} · {slot} · {selectedService ? formatDzd(selectedService.priceDzd, lang) : ''}
                        </span>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs text-[#C9AD7E]">{t.fullNameLabel} *</label>
                          <input
                            type="text"
                            required
                            value={patientName}
                            onChange={(e) => setPatientName(e.target.value)}
                            placeholder={t.fullNamePlaceholder}
                            className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3.5 py-2.5 text-sm text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs text-[#C9AD7E]">{t.phoneInputLabel} *</label>
                          <input
                            type="tel"
                            required
                            dir="ltr"
                            value={patientPhone}
                            onChange={(e) => setPatientPhone(e.target.value)}
                            placeholder={t.phonePlaceholder}
                            className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3.5 py-2.5 text-sm text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs text-[#C9AD7E]">{t.notesLabel}</label>
                        <textarea
                          rows={3}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder={t.notesPlaceholder}
                          className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3.5 py-2.5 text-sm text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
                        />
                      </div>
                    </motion.div>
                  )}

                  {/* Step 5: Confirmation */}
                  {step === 5 && confirmed && (
                    <motion.div
                      key="step-5"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="space-y-5 text-center"
                    >
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#C9AD7E] text-[#141512]">
                        <Check className="h-7 w-7" />
                      </div>
                      <div>
                        <h3 className="font-display text-3xl font-medium text-[#FCF9F4]">
                          {t.bookingSuccessTitle}
                        </h3>
                        <p className="mx-auto mt-2 max-w-md text-sm text-[#DFD2C0]/85">
                          {t.bookingSuccessDesc}
                        </p>
                      </div>
                      <div className="mx-auto max-w-md border border-[#C9AD7E]/30 bg-[#141512] p-5 text-start">
                        <p className="text-xs text-[#B9B3A4]">{t.bookingRefLabel}</p>
                        <div className="mt-1 flex items-center justify-between gap-2 border-b border-[#F6F2EA]/10 pb-3">
                          <span className="font-mono-num text-xl font-semibold text-[#E2CB9E]">
                            {confirmed.reference}
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyRef}
                            className="inline-flex items-center gap-1.5 text-xs text-[#C9AD7E] hover:text-[#FCF9F4]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            {copied ? t.copiedRef : t.copyRef}
                          </button>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <p className="text-[#B9B3A4]">{t.step1}</p>
                            <p className="font-medium text-[#FCF9F4]">
                              {isAr ? confirmed.serviceNameAr : confirmed.serviceNameFr}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#B9B3A4]">{t.step2} · {t.step3}</p>
                            <p className="font-mono-num font-medium text-[#E2CB9E]">
                              {confirmed.date} · {confirmed.slot}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#B9B3A4]">{t.fullNameLabel}</p>
                            <p className="font-medium text-[#FCF9F4]">{confirmed.patientName}</p>
                          </div>
                          <div>
                            <p className="text-[#B9B3A4]">{t.phoneInputLabel}</p>
                            <p dir="ltr" className="font-mono-num font-medium text-[#FCF9F4]">{confirmed.patientPhone}</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-2 border border-[#C9AD7E]/45 px-5 py-2.5 text-xs text-[#E2CB9E] hover:bg-[#C9AD7E]/10"
                        >
                          <Printer className="h-4 w-4" />
                          {t.printReceipt}
                        </button>
                        <button
                          type="button"
                          onClick={onClose}
                          className="bg-[#C9AD7E] px-6 py-2.5 text-xs font-semibold text-[#141512]"
                        >
                          {t.close}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Navigation footer */}
                {step > 0 && step < 5 && (
                  <div className="flex items-center justify-between border-t border-[#F6F2EA]/10 pt-4">
                    <button
                      type="button"
                      onClick={() => setStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2 | 3 | 4) : 0))}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[#DFD2C0] hover:text-[#FCF9F4]"
                    >
                      {isAr ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                      {t.backBtn}
                    </button>

                    {step < 4 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          if (step === 1 && !serviceId) return;
                          if (step === 2 && !date) return;
                          if (step === 3 && !slot) {
                            setError(
                              isAr ? 'يرجى اختيار وقت متاح أولاً.' : 'Veuillez choisir un créneau disponible.'
                            );
                            return;
                          }
                          setStep((s) => (s + 1) as 2 | 3 | 4);
                        }}
                        className="inline-flex items-center gap-1.5 bg-[#C9AD7E] px-6 py-2.5 text-xs font-semibold text-[#141512] hover:bg-[#E2CB9E]"
                      >
                        {t.continueBtn}
                        {isAr ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleConfirm}
                        className="inline-flex items-center gap-2 bg-[#C9AD7E] px-6 py-2.5 text-xs font-semibold text-[#141512] hover:bg-[#E2CB9E] disabled:opacity-50"
                      >
                        {submitting ? '...' : t.confirmBookingBtn}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
