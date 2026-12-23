import { useEffect, useState } from 'react';
import { Lock, ArrowLeft, ArrowRight, Eye, EyeOff, AlertCircle, ShieldCheck } from 'lucide-react';
import type { Lang } from '../../types';
import { api, setAdminToken } from '../../api';

interface AdminAuthGateProps {
  lang: Lang;
  onToggleLang: (next: Lang) => void;
  onAuthenticated: () => void;
  onBack: () => void;
}

export function AdminAuthGate({ lang, onToggleLang, onAuthenticated, onBack }: AdminAuthGateProps) {
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [usesEnv, setUsesEnv] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isAr = lang === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  const loadStatus = () => {
    setLoading(true);
    setError(null);
    api
      .getAuthStatus()
      .then((res) => {
        setNeedsSetup(res.needsSetup);
        setUsesEnv(res.usesEnvPasscode);
      })
      .catch((err) =>
        setError(
          err instanceof Error
            ? err.message
            : isAr
              ? 'تعذر التحقق من حالة الخادم.'
              : 'Impossible de vérifier le serveur.'
        )
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (needsSetup) {
      if (password.length < 6) {
        setError(
          isAr
            ? 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.'
            : 'Le mot de passe doit contenir au moins 6 caractères.'
        );
        return;
      }
      if (password !== confirmPassword) {
        setError(
          isAr ? 'كلمتا المرور غير متطابقتين.' : 'Les mots de passe ne correspondent pas.'
        );
        return;
      }
      setSubmitting(true);
      try {
        const res = await api.setupAdmin(password);
        setAdminToken(res.token);
        onAuthenticated();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : isAr
              ? 'تعذر إعداد حساب الإدارة.'
              : 'Échec de configuration.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.loginAdmin(password);
      setAdminToken(res.token);
      onAuthenticated();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'كلمة المرور غير صحيحة.'
            : 'Mot de passe incorrect.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="luxury-mesh relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-5 py-12 text-[#F6F2EA]">
      {/* Subtle architectural rings */}
      <div className="pointer-events-none absolute -top-32 -end-32 h-96 w-96 rounded-full border border-[#C9AD7E]/12" />
      <div className="pointer-events-none absolute -bottom-40 -start-40 h-[500px] w-[500px] rounded-full border border-[#C9AD7E]/10" />

      <div className="glass-dark relative z-10 w-full max-w-md border border-[#C9AD7E]/30 p-7 sm:p-9 shadow-[0_32px_90px_rgba(0,0,0,0.55)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/assets/clinical/logo-original.jpg"
              alt={isAr ? 'عيادة الأمل لطب الأسنان' : "Cabinet Dentaire L'espoir"}
              referrerPolicy="no-referrer"
              className="h-12 w-12 object-contain mix-blend-lighten"
            />
            <div>
              <p className="font-display text-lg font-medium leading-tight text-[#FCF9F4]">
                {isAr ? 'عيادة الأمل' : "L'espoir"}
              </p>
              <p className="text-[11px] text-[#C9AD7E]">
                {isAr ? 'الدكتورة بن عربية' : 'Dr. Ben Arabia'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleLang(lang === 'ar' ? 'fr' : 'ar')}
              className="border border-[#C9AD7E]/30 px-2.5 py-1 text-[11px] font-medium text-[#E2CB9E] transition-colors hover:bg-[#C9AD7E]/15"
            >
              {lang === 'ar' ? 'FR' : 'عربي'}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 text-xs text-[#DFD2C0] hover:text-[#FCF9F4]"
            >
              <BackIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isAr ? 'الموقع' : 'Site'}</span>
            </button>
          </div>
        </div>

        <div className="mt-7 border-t border-[#F6F2EA]/10 pt-6">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#E2CB9E]">
            <Lock className="h-3.5 w-3.5" />
            <span>{isAr ? 'بوابة الإدارة الآمنة' : 'Espace Administration Sécurisé'}</span>
          </div>
          <h1 className="mt-2 font-display text-3xl font-medium text-[#FCF9F4]">
            {needsSetup
              ? isAr
                ? 'إعداد كلمة مرور الطبيبة'
                : 'Configurer l’accès administrateur'
              : isAr
                ? 'تسجيل الدخول للوحة العيادة'
                : 'Connexion — Dr. Ben Arabia'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#DFD2C0]/80">
            {needsSetup
              ? isAr
                ? 'الاستخدام الأول: أنشئي كلمة مرور خاصة لحماية ملفات المرضى والمواعيد والحسابات المالية. يتم حفظها مشفّرة بالكامل على الخادم.'
                : 'Première connexion : définissez votre mot de passe personnel pour protéger les dossiers patients et les finances. Il est chiffré côté serveur.'
              : usesEnv
                ? isAr
                  ? 'أدخلي رمز الإدارة المضبوط في إعدادات الخادم للدخول.'
                  : 'Saisissez le code administrateur configuré sur le serveur.'
                : isAr
                  ? 'أدخلي كلمة المرور الخاصة بك للوصول إلى نظام إدارة العيادة.'
                  : 'Saisissez votre mot de passe pour accéder au tableau de bord.'}
          </p>
        </div>

        {loading ? (
          <div className="mt-8 space-y-3">
            <div className="h-11 animate-pulse bg-[#2A2D24]" />
            <div className="h-11 animate-pulse bg-[#2A2D24]" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="flex items-start justify-between gap-2 border border-[#D47A70]/60 bg-[#4A201D]/90 p-3 text-xs text-[#FBD5D0]">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
                {!password && (
                  <button
                    type="button"
                    onClick={loadStatus}
                    className="shrink-0 underline hover:text-white"
                  >
                    {isAr ? 'تحديث' : 'Réessayer'}
                  </button>
                )}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs text-[#DFD2C0]">
                {isAr ? 'كلمة المرور' : 'Mot de passe'}
              </label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-[#C9AD7E]/25 bg-[#141512]/90 px-3.5 py-3 pe-10 text-sm text-[#FCF9F4] placeholder-[#B9B3A4]/50 focus:border-[#C9AD7E] focus:outline-none"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={isAr ? 'إظهار أو إخفاء كلمة المرور' : 'Afficher le mot de passe'}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-[#DFD2C0]/70 hover:text-[#FCF9F4]"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {needsSetup && (
              <div>
                <label className="mb-1.5 block text-xs text-[#DFD2C0]">
                  {isAr ? 'تأكيد كلمة المرور' : 'Confirmer le mot de passe'}
                </label>
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full border border-[#C9AD7E]/25 bg-[#141512]/90 px-3.5 py-3 text-sm text-[#FCF9F4] placeholder-[#B9B3A4]/50 focus:border-[#C9AD7E] focus:outline-none"
                  placeholder="••••••••"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-gradient-to-l from-[#C9AD7E] to-[#E2CB9E] py-3.5 text-sm font-semibold text-[#141512] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {submitting
                ? isAr
                  ? 'جاري التحقق…'
                  : 'Vérification…'
                : needsSetup
                  ? isAr
                    ? 'تفعيل الحساب والدخول'
                    : 'Créer le mot de passe & entrer'
                  : isAr
                    ? 'الدخول إلى لوحة العيادة'
                    : 'Accéder au tableau de bord'}
            </button>

            <div className="flex items-center justify-center gap-2 pt-2 text-[11px] text-[#B9B3A4]/80">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C9AD7E]" />
              <span>
                {isAr
                  ? 'جلسة محمية ومشفرة بدون تخزين محلي للرموز'
                  : 'Session sécurisée chiffrée côté serveur'}
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
