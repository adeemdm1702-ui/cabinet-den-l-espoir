import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { Lang } from '../types';
import { UI_TEXT } from '../i18n';

interface IntroRevealProps {
  lang: Lang;
  onComplete: () => void;
}

export function IntroReveal({ lang, onComplete }: IntroRevealProps) {
  const [visible, setVisible] = useState(true);
  const t = UI_TEXT[lang];

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setVisible(false);
      onComplete();
      return;
    }
    const timer = window.setTimeout(() => {
      setVisible(false);
      window.setTimeout(onComplete, 480);
    }, 2050);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  const handleSkip = () => {
    setVisible(false);
    window.setTimeout(onComplete, 260);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="clinic-3d-intro"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#181A15] px-6 text-[#F6F2EA]"
          style={{ perspective: '1200px' }}
        >
          {/* Ambient radial champagne glow */}
          <motion.div
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1.25 }}
            transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(201,173,126,0.22)_0%,transparent_65%)]"
          />

          <div className="relative flex flex-col items-center">
            {/* Dual 3D orbital champagne rings */}
            <motion.div
              initial={{ opacity: 0, rotateX: 65, rotateZ: -40, scale: 0.75 }}
              animate={{ opacity: 1, rotateX: 65, rotateZ: 320, scale: 1 }}
              transition={{ duration: 2.2, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute -inset-8 rounded-full border border-[#C9AD7E]/45"
            />
            <motion.div
              initial={{ opacity: 0, rotateY: 60, rotateZ: 30, scale: 0.8 }}
              animate={{ opacity: 1, rotateY: 60, rotateZ: -200, scale: 1.08 }}
              transition={{ duration: 2.2, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute -inset-12 rounded-full border border-[#C9AD7E]/25"
            />

            {/* 3D Monogram Reveal */}
            <motion.div
              initial={{ opacity: 0, rotateY: -35, scale: 0.82 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
              className="relative h-44 w-44 overflow-hidden sm:h-52 sm:w-52"
            >
              <img
                src="/assets/clinical/logo-original.jpg"
                alt="عيادة الأمل لطب الأسنان"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain mix-blend-lighten"
              />
            </motion.div>

            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.85, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="mt-5 h-px w-52 origin-center bg-gradient-to-r from-transparent via-[#E2CB9E] to-transparent"
            />

            <motion.h2
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.5 }}
              className="mt-4 font-display text-2xl font-medium text-gold-gradient"
            >
              {lang === 'ar' ? 'عيادة الأمل لطب الأسنان' : "Cabinet Dentaire L'espoir"}
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.72 }}
              className="mt-1.5 text-xs tracking-wide text-[#DFD2C0]/80"
            >
              {lang === 'ar' ? 'الدكتورة بن عربية · فرندة، تيارت' : 'Dr. Ben Arabia · Frenda, Tiaret'}
            </motion.p>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="absolute bottom-8 end-8 border border-[#C9AD7E]/30 px-4 py-1.5 text-xs text-[#E2CB9E] transition-colors hover:bg-[#C9AD7E]/15"
          >
            {t.skipIntro}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
