import { useRef, useState } from 'react';
import { motion, AnimatePresence, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  ArrowLeft,
  Phone,
  MapPin,
  Clock,
  Menu,
  X,
  Star,
  ShieldCheck,
  Lock,
  Sparkles,
  Award,
  HeartHandshake,
} from 'lucide-react';
import type { ClinicContent, GalleryCase, GalleryCategory, Lang, ServiceItem, TestimonialItem } from '../types';
import { formatDzd, GALLERY_CATEGORIES, UI_TEXT } from '../i18n';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import { BookingModal } from './BookingModal';
import { DentalHero3D } from './DentalHero3D';

interface PublicSiteProps {
  lang: Lang;
  onToggleLang: (next: Lang) => void;
  content: ClinicContent;
  services: ServiceItem[];
  gallery: GalleryCase[];
  testimonials: TestimonialItem[];
  onOpenAdmin: () => void;
}

const HERO_IMG = '/src/assets/images/hero_luxury_dental_suite_1798058118252.jpg';
const LOUNGE_IMG = '/src/assets/images/clinic_reception_lounge_1798058120375.jpg';
const DOCTOR_IMG = '/src/assets/images/doctor_portrait_editorial_1798058121171.jpg';
const CRAFT_IMG = '/src/assets/images/clinic_craft_ceramics_1798058120531.jpg';

function TiltServiceCard({
  service,
  idx,
  lang,
  onSelect,
}: {
  service: ServiceItem;
  idx: number;
  lang: Lang;
  onSelect: () => void;
}) {
  const cardRef = useRef<HTMLButtonElement>(null);
  const t = UI_TEXT[lang];
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg) translateY(-3px)`;
  };

  const handleLeave = () => {
    if (cardRef.current) {
      cardRef.current.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)';
    }
  };

  return (
    <motion.button
      ref={cardRef}
      type="button"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, delay: Math.min(idx * 0.04, 0.28) }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={onSelect}
      className="glass-card-3d group relative flex h-full flex-col justify-between overflow-hidden border border-[#C9AD7E]/22 bg-gradient-to-br from-[#23271E]/92 to-[#171914]/96 p-6 text-start"
    >
      {/* Subtle golden corner highlight */}
      <div className="pointer-events-none absolute -end-10 -top-10 h-28 w-28 rounded-full bg-[radial-gradient(circle,rgba(201,173,126,0.18)_0%,transparent_70%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      <div>
        <div className="flex items-center justify-between text-xs text-[#C9AD7E]">
          <span className="font-mono-num">{String(idx + 1).padStart(2, '0')}</span>
          <span className="font-mono-num text-[#B9B3A4]">
            {service.durationMin} {t.servicesDuration}
          </span>
        </div>
        <h3 className="mt-4 font-display text-2xl font-medium text-[#FCF9F4] transition-colors group-hover:text-[#E2CB9E]">
          {service.title[lang]}
        </h3>
        <p className="mt-2.5 text-sm leading-relaxed text-[#CFC8BA]">
          {service.description[lang]}
        </p>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-[#C9AD7E]/18 pt-4">
        <div>
          <span className="block font-mono-num text-sm font-semibold text-[#E2CB9E]">
            {formatDzd(service.priceDzd, lang)}
          </span>
          <span className="text-[11px] text-[#A9A294]">{service.priceNote[lang]}</span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FCF9F4] transition-transform duration-150 group-hover:text-[#E2CB9E]">
          {t.servicesAction}
          <ArrowIcon className="h-3.5 w-3.5" />
        </span>
      </div>
    </motion.button>
  );
}

export function PublicSite({
  lang,
  onToggleLang,
  content,
  services,
  gallery,
  testimonials,
  onOpenAdmin,
}: PublicSiteProps) {
  const t = UI_TEXT[lang];
  const isAr = lang === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const heroSectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [galleryFilter, setGalleryFilter] = useState<'all' | GalleryCategory>('all');
  const [lightboxCase, setLightboxCase] = useState<GalleryCase | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingTab, setBookingTab] = useState<'book' | 'track'>('book');
  const [preselectedServiceId, setPreselectedServiceId] = useState<string | undefined>(undefined);

  const openBooking = (serviceId?: string, tab: 'book' | 'track' = 'book') => {
    setPreselectedServiceId(serviceId);
    setBookingTab(tab);
    setBookingOpen(true);
    setMobileMenuOpen(false);
  };

  const filteredGallery =
    galleryFilter === 'all' ? gallery : gallery.filter((g) => g.category === galleryFilter);

  const filterKeys: Array<'all' | GalleryCategory> = [
    'all',
    'esthetique',
    'prothese',
    'blanchiment',
    'chirurgie',
  ];

  const brandWordmark = isAr ? content.clinicNameAr : content.clinicName;
  const doctorDisplay = isAr ? content.doctorNameAr || 'الدكتورة بن عربية' : content.doctorName;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#141512] text-[#F6F2EA]">
      {/* Refined Glassmorphic Header */}
      <header className="sticky top-0 z-40 border-b border-[#C9AD7E]/20 bg-[#141512]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 py-3.5 sm:px-6">
          {/* Brand Wordmark */}
          <a
            href="#top"
            className="flex items-center gap-3 whitespace-nowrap shrink-0"
          >
            <img
              src="/assets/clinical/logo-original.jpg"
              alt={brandWordmark}
              referrerPolicy="no-referrer"
              className="h-9 w-9 object-contain mix-blend-lighten"
            />
            <span className="font-display text-xl font-semibold text-[#FCF9F4]">
              {brandWordmark}
            </span>
          </a>

          {/* Single-line Navigation */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#DFD2C0]">
            <a href="#soins" className="transition-colors hover:text-[#E2CB9E] whitespace-nowrap shrink-0">
              {t.navServices}
            </a>
            <a href="#galerie" className="transition-colors hover:text-[#E2CB9E] whitespace-nowrap shrink-0">
              {t.navGallery}
            </a>
            <a href="#cabinet" className="transition-colors hover:text-[#E2CB9E] whitespace-nowrap shrink-0">
              {t.navAbout}
            </a>
            <button
              type="button"
              onClick={() => openBooking(undefined, 'track')}
              className="transition-colors hover:text-[#E2CB9E] whitespace-nowrap shrink-0"
            >
              {t.navTrack}
            </button>
          </nav>

          {/* Primary Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleLang(isAr ? 'fr' : 'ar')}
              className="hidden sm:inline-flex border border-[#C9AD7E]/30 px-3 py-2 text-xs font-medium text-[#E2CB9E] transition-colors hover:bg-[#C9AD7E]/15 whitespace-nowrap"
            >
              {isAr ? 'FR' : 'العربية'}
            </button>
            <button
              type="button"
              onClick={() => openBooking()}
              className="hidden sm:inline-flex items-center gap-2 bg-[#C9AD7E] px-5 py-2.5 text-xs font-bold text-[#141512] transition-colors hover:bg-[#E2CB9E] whitespace-nowrap"
            >
              {t.bookShort}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={isAr ? 'القائمة' : 'Menu'}
              className="flex h-10 w-10 items-center justify-center border border-[#C9AD7E]/25 text-[#FCF9F4] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden border-t border-[#C9AD7E]/20 bg-[#1B1D18] lg:hidden"
            >
              <div className="flex flex-col gap-1 px-6 py-4 text-sm">
                <a href="#soins" onClick={() => setMobileMenuOpen(false)} className="py-2.5 font-medium text-[#FCF9F4]">
                  {t.navServices}
                </a>
                <a href="#galerie" onClick={() => setMobileMenuOpen(false)} className="py-2.5 font-medium text-[#FCF9F4]">
                  {t.navGallery}
                </a>
                <a href="#cabinet" onClick={() => setMobileMenuOpen(false)} className="py-2.5 font-medium text-[#FCF9F4]">
                  {t.navAbout}
                </a>
                <button type="button" onClick={() => openBooking(undefined, 'track')} className="py-2.5 text-start font-medium text-[#FCF9F4]">
                  {t.navTrack}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAdmin();
                  }}
                  className="py-2.5 text-start font-medium text-[#E2CB9E]"
                >
                  {t.adminPortal}
                </button>
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#F6F2EA]/10 pt-3">
                  <button
                    type="button"
                    onClick={() => onToggleLang(isAr ? 'fr' : 'ar')}
                    className="border border-[#C9AD7E]/30 px-4 py-2 text-xs text-[#E2CB9E]"
                  >
                    {isAr ? 'Français' : 'العربية'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openBooking()}
                    className="flex-1 bg-[#C9AD7E] py-2.5 text-center text-xs font-bold text-[#141512]"
                  >
                    {t.bookCta}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* 1. Cinematic 3D Hero with Parallax Architectural Suite + Live Three.js Sculpture */}
      <section
        id="top"
        ref={heroSectionRef}
        className="relative flex min-h-[90vh] items-center overflow-hidden bg-[#141512]"
      >
        {/* Parallax architectural backdrop */}
        <motion.img
          src={HERO_IMG}
          alt={brandWordmark}
          referrerPolicy="no-referrer"
          style={{ y: bgY }}
          className="pointer-events-none absolute inset-0 h-[115%] w-full object-cover object-center opacity-45"
        />
        {/* Rich dark olive layered scrim */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#141512]/80 via-[#1C2017]/75 to-[#141512]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_75%_40%,rgba(201,173,126,0.16),transparent_70%)]" />

        <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-10 px-6 py-16 lg:grid-cols-12 lg:py-20">
          {/* Editorial Arabic-First Headline Column */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-3 text-xs font-medium text-[#E2CB9E]">
              <span className="h-px w-8 bg-[#C9AD7E]" />
              <span>{t.heroKicker}</span>
              <span aria-hidden="true">·</span>
              <span>{doctorDisplay}</span>
            </div>

            <h1 className="mt-5 font-display text-[clamp(2.6rem,5.4vw,5rem)] font-bold leading-[1.12] text-[#FCF9F4]">
              <span className="text-gold-gradient">{content.heroHeadline[lang]}</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#E3DACB] sm:text-lg">
              {content.heroSubheadline[lang]}
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => openBooking()}
                className="inline-flex items-center gap-2.5 bg-[#C9AD7E] px-8 py-4 text-sm font-bold text-[#141512] shadow-lg transition-all hover:bg-[#E2CB9E]"
              >
                {t.bookCta}
                <ArrowIcon className="h-4 w-4" />
              </button>
              <a
                href="#galerie"
                className="inline-flex items-center gap-2 border border-[#C9AD7E]/45 bg-[#1B1D18]/75 px-7 py-4 text-sm font-medium text-[#FCF9F4] transition-colors hover:border-[#E2CB9E] hover:text-[#E2CB9E]"
              >
                {t.exploreGallery}
              </a>
            </div>

            {/* Quiet Hero Credentials */}
            <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-[#C9AD7E]/20 pt-6 text-xs text-[#DFD2C0]">
              <span className="inline-flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#C9AD7E]" />
                {content.workingDaysLabel[lang]} · <span className="font-mono-num">{content.workingHours[lang]}</span>
              </span>
              <a
                href={`tel:${content.phone.replace(/\s+/g, '')}`}
                dir="ltr"
                className="inline-flex items-center gap-2 font-mono-num text-[#E2CB9E] hover:text-[#FCF9F4]"
              >
                <Phone className="h-4 w-4" />
                {content.phone}
              </a>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 text-[#DFD2C0] underline-offset-4 hover:text-[#E2CB9E] hover:underline"
              >
                <Lock className="h-3.5 w-3.5 text-[#C9AD7E]" />
                {t.navAdmin}
              </button>
            </div>
          </motion.div>

          {/* Live Three.js 3D Porcelain Crown & Champagne Gold Orbital Sculpture */}
          <div className="relative h-[360px] w-full sm:h-[440px] lg:col-span-5 lg:h-[520px]">
            <DentalHero3D />
          </div>
        </div>
      </section>

      {/* 2. Layered Rich Beige & Charcoal Clinic / Doctor Showcase */}
      <section id="cabinet" className="luxury-ivory-band relative overflow-hidden py-24 text-[#1C1D1A]">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid items-center gap-14 lg:grid-cols-12">
            {/* Layered overlapping imagery */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.7 }}
              className="relative lg:col-span-6"
            >
              <div className="relative z-10 overflow-hidden border-2 border-[#C9AD7E]/45 shadow-2xl">
                <img
                  src={DOCTOR_IMG}
                  alt={doctorDisplay}
                  referrerPolicy="no-referrer"
                  className="h-[460px] w-full object-cover object-top"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#141512]/90 via-[#141512]/45 to-transparent p-6 text-[#FCF9F4]">
                  <p className="font-display text-2xl font-bold">{doctorDisplay}</p>
                  <p className="mt-1 text-xs text-[#E2CB9E]">{content.doctorTitle[lang]}</p>
                </div>
              </div>

              {/* Overlapping secondary lounge photo */}
              <div className="relative -mt-16 ms-auto hidden w-60 overflow-hidden border-2 border-[#F4ECE0] shadow-xl sm:block lg:-me-10 lg:mt-[-110px] z-20">
                <img
                  src={LOUNGE_IMG}
                  alt={brandWordmark}
                  referrerPolicy="no-referrer"
                  className="h-44 w-full object-cover"
                />
              </div>
            </motion.div>

            {/* Story & Credentials */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.7, delay: 0.1 }}
              className="lg:col-span-6"
            >
              <p className="inline-flex items-center gap-2 text-xs font-bold text-[#7A5D2A]">
                <Sparkles className="h-4 w-4" />
                {t.aboutKicker}
              </p>
              <h2 className="mt-3 font-display text-[clamp(2rem,3.6vw,3.25rem)] font-bold leading-tight text-[#1C1D1A]">
                {content.philosophyTitle[lang]}
              </h2>
              <p className="mt-5 text-base leading-relaxed text-[#3E3D36]">
                {content.doctorBio[lang]}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[#525047]">
                {content.philosophyBody[lang]}
              </p>

              <div className="mt-10 grid gap-4 sm:grid-cols-3">
                {[
                  { icon: ShieldCheck, title: t.aboutCredential1, sub: t.aboutCredential1Sub },
                  { icon: Award, title: t.aboutCredential2, sub: t.aboutCredential2Sub },
                  { icon: HeartHandshake, title: t.aboutCredential3, sub: t.aboutCredential3Sub },
                ].map((cred) => {
                  const Icon = cred.icon;
                  return (
                    <div
                      key={cred.title}
                      className="border border-[#1C1D1A]/15 bg-[#FCF9F4]/70 p-4 backdrop-blur-sm"
                    >
                      <Icon className="h-5 w-5 text-[#7A5D2A]" />
                      <h3 className="mt-3 text-sm font-bold text-[#1C1D1A]">{cred.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#525047]">{cred.sub}</p>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 3. Rich Dark Olive Interactive 3D Dental Services */}
      <section id="soins" className="luxury-mesh relative py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid items-end gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold text-[#C9AD7E]">{t.servicesKicker}</p>
              <h2 className="mt-3 font-display text-[clamp(2rem,3.6vw,3.25rem)] font-bold leading-tight text-[#FCF9F4]">
                {t.servicesTitle}
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#DFD2C0]">
                {t.servicesSubtitle}
              </p>
            </div>
            <div className="relative overflow-hidden border border-[#C9AD7E]/30 lg:col-span-5">
              <img
                src={CRAFT_IMG}
                alt={isAr ? 'تيجان الزيركون والسيراميك' : 'Couronnes zircone et céramique'}
                referrerPolicy="no-referrer"
                className="h-44 w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141512]/70 to-transparent" />
            </div>
          </div>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service, idx) => (
              <TiltServiceCard
                key={service.id}
                service={service}
                idx={idx}
                lang={lang}
                onSelect={() => openBooking(service.id, 'book')}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Real Clinical Before & After Gallery */}
      <section id="galerie" className="relative border-y border-[#C9AD7E]/20 bg-[#181B14] py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#C9AD7E]">{t.galleryKicker}</p>
              <h2 className="mt-3 font-display text-[clamp(2rem,3.6vw,3.25rem)] font-bold text-[#FCF9F4]">
                {t.galleryTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#DFD2C0]">{t.gallerySubtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-1 border border-[#C9AD7E]/25 bg-[#121410] p-1">
              {filterKeys.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setGalleryFilter(key)}
                  className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    galleryFilter === key
                      ? 'bg-[#C9AD7E] text-[#141512]'
                      : 'text-[#DFD2C0] hover:text-[#FCF9F4]'
                  }`}
                >
                  {GALLERY_CATEGORIES[key][lang]}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-12 grid gap-8 md:grid-cols-2">
            {filteredGallery.map((item) => (
              <motion.article
                key={item.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45 }}
                className="overflow-hidden border border-[#C9AD7E]/25 bg-[#20231B] shadow-xl"
              >
                <BeforeAfterSlider
                  beforeImage={item.beforeImage}
                  afterImage={item.afterImage}
                  title={item.title[lang]}
                  isPair={item.isPair}
                  lang={lang}
                  onExpand={() => setLightboxCase(item)}
                />
                <div className="p-6">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#C9AD7E]">
                    <span>{GALLERY_CATEGORIES[item.category][lang]}</span>
                    {item.isPair && <span className="text-[#B9B3A4]">{t.dragHint}</span>}
                  </div>
                  <h3 className="mt-2 font-display text-2xl font-medium text-[#FCF9F4]">
                    {item.title[lang]}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#CFC8BA]">
                    {item.description[lang]}
                  </p>
                  <p className="mt-4 flex items-center gap-1.5 text-[11px] text-[#A9A294]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#C9AD7E]" />
                    <span>{item.privacyNote[lang]}</span>
                  </p>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Warm Champagne Testimonials Band (Explicitly DEMO) */}
      <section className="luxury-ivory-band py-24 text-[#1C1D1A]">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-[#7A5D2A]">
                {t.testimonialsKicker} · {t.demoBadge}
              </p>
              <h2 className="mt-2 font-display text-[clamp(2rem,3.4vw,3rem)] font-bold text-[#1C1D1A]">
                {t.testimonialsTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openBooking()}
              className="inline-flex items-center gap-2 bg-[#1D1E1B] px-7 py-3.5 text-xs font-bold text-[#F6F2EA] hover:bg-[#33372C]"
            >
              {t.bookCta}
              <ArrowIcon className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-12 grid gap-7 md:grid-cols-3">
            {testimonials.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between border border-[#1C1D1A]/15 bg-[#FCF9F4]/80 p-7 shadow-sm backdrop-blur-sm"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-0.5">
                      {Array.from({ length: item.rating }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-[#9B7B45] text-[#9B7B45]" />
                      ))}
                    </span>
                    <span className="font-semibold text-[#7A5D2A]">{t.demoBadge}</span>
                  </div>
                  <p className="mt-5 font-display text-xl leading-relaxed text-[#1C1D1A]">
                    “{item.quote[lang]}”
                  </p>
                </div>
                <div className="mt-6 border-t border-[#1C1D1A]/10 pt-4 text-xs">
                  <p className="font-bold text-[#1C1D1A]">{item.authorName}</p>
                  <p className="mt-0.5 text-[#5D5C54]">{item.treatment[lang]}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Contact & Location Architectural Showcase */}
      <section id="contact" className="luxury-mesh py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid items-stretch gap-10 lg:grid-cols-12">
            <div className="glass-dark p-8 sm:p-10 lg:col-span-7">
              <p className="text-xs font-semibold text-[#C9AD7E]">{t.contactKicker}</p>
              <h2 className="mt-3 font-display text-[clamp(2rem,3.4vw,3rem)] font-bold text-[#FCF9F4]">
                {t.contactTitle}
              </h2>

              <div className="mt-8 divide-y divide-[#C9AD7E]/20 border-y border-[#C9AD7E]/20">
                <div className="flex items-start gap-4 py-5">
                  <MapPin className="mt-1 h-5 w-5 shrink-0 text-[#C9AD7E]" />
                  <div>
                    <p className="text-xs text-[#B9B3A4]">{t.addressLabel}</p>
                    <p className="mt-0.5 text-base font-medium text-[#FCF9F4]">{content.address[lang]}</p>
                  </div>
                </div>
                <div className="flex items-start gap-4 py-5">
                  <Phone className="mt-1 h-5 w-5 shrink-0 text-[#C9AD7E]" />
                  <div>
                    <p className="text-xs text-[#B9B3A4]">{t.phoneLabel}</p>
                    <a
                      href={`tel:${content.phone.replace(/\s+/g, '')}`}
                      dir="ltr"
                      className="font-mono-num mt-0.5 inline-block text-base font-semibold text-[#E2CB9E] hover:text-[#FCF9F4]"
                    >
                      {content.phone}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-4 py-5">
                  <Clock className="mt-1 h-5 w-5 shrink-0 text-[#C9AD7E]" />
                  <div>
                    <p className="text-xs text-[#B9B3A4]">{t.hoursLabel}</p>
                    <p className="mt-0.5 text-base font-medium text-[#FCF9F4]">
                      {content.workingDaysLabel[lang]} ·{' '}
                      <span className="font-mono-num">{content.workingHours[lang]}</span>
                    </p>
                    <p className="mt-1 text-xs text-[#C9AD7E]">{t.fridayClosed}</p>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => openBooking()}
                  className="inline-flex items-center gap-2 bg-[#C9AD7E] px-7 py-3.5 text-sm font-bold text-[#141512] hover:bg-[#E2CB9E]"
                >
                  {t.bookCta}
                  <ArrowIcon className="h-4 w-4" />
                </button>
                <a
                  href={`tel:${content.phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-2 border border-[#C9AD7E]/45 px-6 py-3.5 text-sm font-medium text-[#FCF9F4] hover:bg-[#C9AD7E]/15"
                >
                  <Phone className="h-4 w-4" />
                  {t.callClinic}
                </a>
              </div>
            </div>

            <div className="flex flex-col justify-between border border-[#C9AD7E]/30 bg-gradient-to-br from-[#2C3126] to-[#141512] p-8 sm:p-10 lg:col-span-5">
              <div>
                <img
                  src="/assets/clinical/logo-original.jpg"
                  alt={brandWordmark}
                  referrerPolicy="no-referrer"
                  className="h-24 w-24 object-contain mix-blend-lighten"
                />
                <h3 className="mt-6 font-display text-3xl font-bold text-[#FCF9F4]">
                  {brandWordmark}
                </h3>
                <p className="mt-2 text-sm text-[#E2CB9E]">{doctorDisplay}</p>
                <p className="mt-1 text-xs text-[#DFD2C0]/80">{content.doctorTitle[lang]}</p>
              </div>

              <button
                type="button"
                onClick={onOpenAdmin}
                className="mt-10 flex w-full items-center justify-between border border-[#C9AD7E]/40 bg-[#141512]/70 px-5 py-4 text-sm font-medium text-[#E2CB9E] transition-colors hover:bg-[#C9AD7E] hover:text-[#141512]"
              >
                <span className="inline-flex items-center gap-2">
                  <Lock className="h-4 w-4" />
                  {t.adminPortal}
                </span>
                <ArrowIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#C9AD7E]/15 bg-[#10110E] text-[#CFC8BA]">
        <div className="mx-auto max-w-7xl px-6 py-12">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div className="flex items-center gap-3.5">
              <img
                src="/assets/clinical/logo-original.jpg"
                alt={brandWordmark}
                referrerPolicy="no-referrer"
                className="h-12 w-12 object-contain mix-blend-lighten"
              />
              <div>
                <p className="font-display text-xl font-bold text-[#FCF9F4]">{brandWordmark}</p>
                <p className="text-xs text-[#A9A294]">{content.address[lang]}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs">
              <a href="#soins" className="hover:text-[#E2CB9E]">{t.navServices}</a>
              <a href="#galerie" className="hover:text-[#E2CB9E]">{t.navGallery}</a>
              <a href="#cabinet" className="hover:text-[#E2CB9E]">{t.navAbout}</a>
              <button type="button" onClick={() => openBooking(undefined, 'track')} className="hover:text-[#E2CB9E]">
                {t.navTrack}
              </button>
              <button type="button" onClick={() => onToggleLang(isAr ? 'fr' : 'ar')} className="text-[#E2CB9E]">
                {isAr ? 'Version Française' : 'النسخة العربية'}
              </button>
            </div>
          </div>
          <div className="mt-8 border-t border-[#F6F2EA]/10 pt-5 text-[11px] text-[#8E897E]">
            <p>© {new Date().getFullYear()} {brandWordmark}. {t.copyright}</p>
            <p className="mt-2 leading-relaxed">{t.demoDisclaimer}</p>
          </div>
        </div>
      </footer>

      <BookingModal
        open={bookingOpen}
        initialTab={bookingTab}
        initialServiceId={preselectedServiceId}
        lang={lang}
        services={services}
        content={content}
        onClose={() => setBookingOpen(false)}
      />

      {/* Fullscreen Before/After Lightbox */}
      <AnimatePresence>
        {lightboxCase && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxCase(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl border border-[#C9AD7E]/30 bg-[#1B1D18] text-[#F6F2EA] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#F6F2EA]/10 px-6 py-4">
                <div>
                  <p className="text-xs text-[#C9AD7E]">
                    {GALLERY_CATEGORIES[lightboxCase.category][lang]}
                  </p>
                  <h3 className="font-display text-2xl font-medium">{lightboxCase.title[lang]}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxCase(null)}
                  aria-label={t.close}
                  className="flex h-9 w-9 items-center justify-center text-[#DFD2C0] hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <BeforeAfterSlider
                beforeImage={lightboxCase.beforeImage}
                afterImage={lightboxCase.afterImage}
                title={lightboxCase.title[lang]}
                isPair={lightboxCase.isPair}
                lang={lang}
              />
              <div className="px-6 py-4 text-sm text-[#DFD2C0]">
                <p>{lightboxCase.description[lang]}</p>
                <p className="mt-2 text-xs text-[#B9B3A4]">{lightboxCase.privacyNote[lang]}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
