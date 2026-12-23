import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import type { Lang, PublicBootstrapResponse } from './types';
import { IntroReveal } from './components/IntroReveal';
import { PublicSite } from './components/PublicSite';
import { AdminApp } from './components/AdminApp';

export default function App() {
  const [lang, setLang] = useState<Lang>('ar');
  const [mode, setMode] = useState<'public' | 'admin'>(() =>
    typeof window !== 'undefined' && window.location.hash === '#admin' ? 'admin' : 'public'
  );
  const [introDone, setIntroDone] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.hash === '#admin'
  );
  const [bootstrap, setBootstrap] = useState<PublicBootstrapResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const syncHash = () => {
      if (window.location.hash === '#admin') {
        setMode('admin');
        setIntroDone(true);
      } else {
        setMode('public');
      }
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const loadPublicData = useCallback(async () => {
    try {
      const data = await api.getPublicBootstrap();
      setBootstrap(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل بيانات العيادة'
            : 'Erreur de chargement'
      );
    }
  }, [lang]);

  useEffect(() => {
    loadPublicData();
  }, [loadPublicData]);

  const openAdmin = () => {
    window.location.hash = 'admin';
    setMode('admin');
    setIntroDone(true);
  };

  const exitAdmin = () => {
    window.location.hash = '';
    setMode('public');
    // Refresh public site immediately so CMS/service/gallery edits appear live
    loadPublicData();
  };

  if (mode === 'admin') {
    return <AdminApp lang={lang} onToggleLang={setLang} onExit={exitAdmin} />;
  }

  return (
    <>
      {!introDone && <IntroReveal lang={lang} onComplete={() => setIntroDone(true)} />}

      {error ? (
        <div className="luxury-mesh flex min-h-screen flex-col items-center justify-center px-6 text-center text-[#F6F2EA]">
          <img
            src="/assets/clinical/logo-original.jpg"
            alt="عيادة الأمل لطب الأسنان"
            referrerPolicy="no-referrer"
            className="mb-5 h-20 w-20 object-contain mix-blend-lighten opacity-90"
          />
          <p className="font-display text-3xl text-[#FCF9F4]">
            {lang === 'ar' ? 'عيادة الأمل لطب الأسنان' : "Cabinet Dentaire L'espoir"}
          </p>
          <p className="mt-2 max-w-md text-sm text-[#DFD2C0]/80">{error}</p>
          <button
            type="button"
            onClick={loadPublicData}
            className="mt-6 bg-[#C9AD7E] px-7 py-3 text-xs font-semibold text-[#141512] transition-colors hover:bg-[#E2CB9E]"
          >
            {lang === 'ar' ? 'إعادة المحاولة' : 'Réessayer'}
          </button>
        </div>
      ) : !bootstrap ? (
        <div className="luxury-mesh flex min-h-screen flex-col items-center justify-center gap-4 text-[#F6F2EA]">
          <div className="relative flex h-28 w-28 items-center justify-center">
            <div className="absolute inset-0 animate-spin rounded-full border border-[#C9AD7E]/25 border-t-[#E2CB9E]" />
            <img
              src="/assets/clinical/logo-original.jpg"
              alt="عيادة الأمل لطب الأسنان"
              referrerPolicy="no-referrer"
              className="h-20 w-20 object-contain mix-blend-lighten opacity-90"
            />
          </div>
          <p className="text-xs tracking-wide text-[#C9AD7E]">
            {lang === 'ar' ? 'جاري تحميل العيادة…' : 'Chargement du cabinet…'}
          </p>
        </div>
      ) : (
        <PublicSite
          lang={lang}
          onToggleLang={setLang}
          content={bootstrap.content}
          services={bootstrap.services}
          gallery={bootstrap.gallery}
          testimonials={bootstrap.testimonials}
          onOpenAdmin={openAdmin}
        />
      )}
    </>
  );
}
