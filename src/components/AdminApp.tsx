import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  FolderHeart,
  Stethoscope,
  Activity,
  Wallet,
  Receipt,
  TrendingUp,
  BarChart3,
  Images,
  Sparkles,
  FileText,
  Bell,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import type { AdminStateResponse } from '../api';
import { ApiError, api, getAdminToken, setAdminToken } from '../api';
import type { Lang } from '../types';
import { AdminAuthGate } from './admin/AdminAuthGate';
import { AdminOverview } from './admin/AdminOverview';
import { AdminAppointments } from './admin/AdminAppointments';
import { AdminPatients } from './admin/AdminPatients';
import { AdminTreatments } from './admin/AdminTreatments';
import { AdminExpenses } from './admin/AdminExpenses';
import { AdminFinance } from './admin/AdminFinance';
import { AdminGallery } from './admin/AdminGallery';
import {
  AdminContentCms,
  AdminNotifications,
  AdminServices,
  AdminSettings,
} from './admin/AdminCmsAndSettings';

interface AdminAppProps {
  lang: Lang;
  onToggleLang: (next: Lang) => void;
  onExit: () => void;
}

export type AdminSection =
  | 'overview'
  | 'appointments'
  | 'patients'
  | 'records'
  | 'odontogram'
  | 'treatments'
  | 'payments'
  | 'expenses'
  | 'profits'
  | 'reports'
  | 'gallery'
  | 'services'
  | 'content'
  | 'notifications'
  | 'settings';

export function AdminApp({ lang, onToggleLang, onExit }: AdminAppProps) {
  const isAr = lang === 'ar';
  const [authenticated, setAuthenticated] = useState<boolean>(() => Boolean(getAdminToken()));
  const [section, setSection] = useState<AdminSection>('overview');
  const [data, setData] = useState<AdminStateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const fetchState = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await api.getAdminState();
      setData(res);
    } catch (err) {
      // Only clear session & force logout on HTTP 401; otherwise show retry banner.
      if (err instanceof ApiError && err.status === 401) {
        setAdminToken(null);
        setAuthenticated(false);
        setData(null);
      } else {
        setFetchError(
          err instanceof Error
            ? err.message
            : isAr
              ? 'تعذر تحميل بيانات لوحة التحكم.'
              : 'Impossible de charger les données du tableau de bord.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [isAr]);

  useEffect(() => {
    if (authenticated) {
      fetchState();
    }
  }, [authenticated, fetchState]);

  if (!authenticated) {
    return (
      <AdminAuthGate
        lang={lang}
        onToggleLang={onToggleLang}
        onAuthenticated={() => setAuthenticated(true)}
        onBack={onExit}
      />
    );
  }

  const unreadCount = data ? data.notifications.filter((n) => !n.read).length : 0;
  const pendingBookings = data ? data.appointments.filter((a) => a.status === 'pending').length : 0;

  const navGroups: Array<{
    title: string;
    items: Array<{
      id: AdminSection;
      label: string;
      icon: typeof LayoutDashboard;
      badge?: number;
      badgeTone?: 'gold' | 'red';
    }>;
  }> = [
    {
      title: isAr ? 'المركز الرئيسي' : 'Principal',
      items: [
        { id: 'overview', label: isAr ? 'نظرة عامة' : "Vue d'ensemble", icon: LayoutDashboard },
        {
          id: 'appointments',
          label: isAr ? 'المواعيد' : 'Rendez-vous',
          icon: CalendarDays,
          badge: pendingBookings || undefined,
          badgeTone: 'gold',
        },
        { id: 'patients', label: isAr ? 'المرضى' : 'Patients', icon: Users },
        { id: 'records', label: isAr ? 'الملفات الطبية' : 'Dossiers médicaux', icon: FolderHeart },
        { id: 'odontogram', label: isAr ? 'المخطط السني' : 'Odontogramme', icon: Stethoscope },
        { id: 'treatments', label: isAr ? 'العلاجات' : 'Traitements', icon: Activity },
      ],
    },
    {
      title: isAr ? 'المالية والأرباح' : 'Finances & Résultats',
      items: [
        { id: 'payments', label: isAr ? 'المدفوعات' : 'Paiements', icon: Wallet },
        { id: 'expenses', label: isAr ? 'المصاريف' : 'Dépenses', icon: Receipt },
        { id: 'profits', label: isAr ? 'الأرباح الصافية' : 'Bénéfices', icon: TrendingUp },
        { id: 'reports', label: isAr ? 'التقارير المالية' : 'Rapports financiers', icon: BarChart3 },
      ],
    },
    {
      title: isAr ? 'الموقع والنظام' : 'Site & Système',
      items: [
        { id: 'gallery', label: isAr ? 'معرض قبل وبعد' : 'Galerie Avant/Après', icon: Images },
        { id: 'services', label: isAr ? 'الخدمات والأسعار' : 'Services & Tarifs', icon: Sparkles },
        { id: 'content', label: isAr ? 'إدارة الموقع' : 'Gestion du site', icon: FileText },
        {
          id: 'notifications',
          label: isAr ? 'الإشعارات' : 'Notifications',
          icon: Bell,
          badge: unreadCount || undefined,
          badgeTone: 'red',
        },
        { id: 'settings', label: isAr ? 'الإعدادات' : 'Paramètres', icon: Settings },
      ],
    },
  ];

  const handleLogout = () => {
    setAdminToken(null);
    setAuthenticated(false);
    setData(null);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col border-e border-[#C9AD7E]/20 bg-[#141512] text-[#DFD2C0]">
      <div className="flex items-center gap-3 border-b border-[#C9AD7E]/15 px-5 py-5">
        <img
          src="/assets/clinical/logo-original.jpg"
          alt={isAr ? 'شعار عيادة الأمل' : 'Logo'}
          referrerPolicy="no-referrer"
          className="h-10 w-10 object-contain mix-blend-lighten"
        />
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-medium leading-tight text-[#FCF9F4]">
            {isAr ? 'عيادة الأمل' : "L'espoir"}
          </p>
          <p className="truncate text-[11px] text-[#C9AD7E]">
            {isAr ? 'الدكتورة بن عربية' : 'Dr. Ben Arabia'}
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-wider text-[#B9B3A4]/60 uppercase">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center justify-between border-s-2 px-3 py-2 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#E2CB9E] bg-[#24281E] text-[#FCF9F4]'
                        : 'border-transparent text-[#DFD2C0]/75 hover:bg-[#1C1F17] hover:text-[#FCF9F4]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${active ? 'text-[#E2CB9E]' : 'text-[#9F998A]'}`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span
                        className={`font-mono-num px-1.5 py-0.5 text-[10px] font-semibold ${
                          item.badgeTone === 'red'
                            ? 'bg-[#6F2D27] text-[#FBD5D0]'
                            : 'bg-[#C9AD7E]/20 text-[#E2CB9E]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="space-y-1 border-t border-[#C9AD7E]/15 p-3 text-xs">
        <button
          type="button"
          onClick={() => onToggleLang(lang === 'ar' ? 'fr' : 'ar')}
          className="flex w-full items-center justify-between px-3 py-2 text-[#DFD2C0] transition-colors hover:bg-[#1E2119]"
        >
          <span>{isAr ? 'تبديل اللغة' : 'Langue'}</span>
          <span className="font-semibold text-[#E2CB9E]">
            {lang === 'ar' ? 'FR' : 'العربية'}
          </span>
        </button>
        <button
          type="button"
          onClick={onExit}
          className="flex w-full items-center gap-2.5 px-3 py-2 text-[#DFD2C0] transition-colors hover:bg-[#1E2119]"
        >
          <ExternalLink className="h-4 w-4 text-[#C9AD7E]" />
          <span>{isAr ? 'العودة للموقع العام' : 'Voir le site public'}</span>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 px-3 py-2 text-[#E5A39B] transition-colors hover:bg-[#3A201D]"
        >
          <LogOut className="h-4 w-4" />
          <span>{isAr ? 'تسجيل الخروج' : 'Déconnexion'}</span>
        </button>
      </div>
    </div>
  );

  const activeLabel =
    navGroups.flatMap((g) => g.items).find((i) => i.id === section)?.label || '';

  return (
    <div className="flex min-h-screen bg-[#161813] text-[#F6F2EA]">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/75 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <div className="h-full w-72 max-w-[82vw]" onClick={(e) => e.stopPropagation()}>
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label={isAr ? 'إغلاق القائمة' : 'Fermer'}
            className="m-4 flex h-10 w-10 items-center justify-center border border-[#C9AD7E]/30 bg-[#141512] text-[#F6F2EA]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (Mobile + Subtle Desktop Controls) */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#C9AD7E]/15 bg-[#141512]/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label={isAr ? 'فتح القائمة' : 'Menu'}
              className="flex h-9 w-9 items-center justify-center border border-[#C9AD7E]/25 bg-[#1D2019] text-[#E2CB9E] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#E2CB9E]">
                {activeLabel}
              </p>
              <p className="truncate text-[10px] text-[#B9B3A4] hidden sm:block">
                {isAr
                  ? 'نظام إدارة عيادة الأمل لطب الأسنان · فرندة، تيارت'
                  : "Cabinet Dentaire L'espoir · Frenda, Tiaret"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchState}
              disabled={loading}
              title={isAr ? 'تحديث البيانات' : 'Actualiser'}
              className="flex h-9 w-9 items-center justify-center border border-[#F6F2EA]/12 bg-[#1D2019] text-[#DFD2C0] transition-colors hover:border-[#C9AD7E]/50 hover:text-[#E2CB9E] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setSection('notifications')}
              title={isAr ? 'الإشعارات' : 'Notifications'}
              className="relative flex h-9 w-9 items-center justify-center border border-[#F6F2EA]/12 bg-[#1D2019] text-[#DFD2C0] transition-colors hover:border-[#C9AD7E]/50 hover:text-[#E2CB9E]"
            >
              <Bell className="h-3.5 w-3.5" />
              {unreadCount > 0 && (
                <span className="absolute -end-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B33B2E] px-1 font-mono-num text-[9px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onToggleLang(lang === 'ar' ? 'fr' : 'ar')}
              className="hidden border border-[#C9AD7E]/25 bg-[#1D2019] px-3 py-2 text-[11px] font-medium text-[#E2CB9E] hover:bg-[#C9AD7E]/15 sm:block"
            >
              {lang === 'ar' ? 'FR' : 'العربية'}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {fetchError && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-[#D47A70]/60 bg-[#3B1B18] p-4 text-xs text-[#FBD5D0]">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{fetchError}</span>
              </div>
              <button
                type="button"
                onClick={fetchState}
                className="border border-[#FBD5D0]/40 px-3 py-1.5 text-[11px] font-medium hover:bg-white/10"
              >
                {isAr ? 'إعادة المحاولة' : 'Réessayer'}
              </button>
            </div>
          )}

          {!data ? (
            <div className="space-y-5">
              <div className="h-10 w-64 animate-pulse bg-[#22251D]" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="h-28 animate-pulse bg-[#22251D]" />
                <div className="h-28 animate-pulse bg-[#22251D]" />
                <div className="h-28 animate-pulse bg-[#22251D]" />
                <div className="h-28 animate-pulse bg-[#22251D]" />
              </div>
              <div className="h-72 animate-pulse bg-[#22251D]" />
            </div>
          ) : (
            <>
              {section === 'overview' && (
                <AdminOverview
                  data={data}
                  lang={lang}
                  onNavigate={(tab) => setSection(tab as AdminSection)}
                />
              )}
              {section === 'appointments' && (
                <AdminAppointments data={data} lang={lang} onRefresh={fetchState} notify={notify} />
              )}
              {section === 'patients' && (
                <AdminPatients
                  key="patients"
                  data={data}
                  lang={lang}
                  initialView="patients"
                  onRefresh={fetchState}
                  notify={notify}
                />
              )}
              {section === 'records' && (
                <AdminPatients
                  key="records"
                  data={data}
                  lang={lang}
                  initialView="records"
                  onRefresh={fetchState}
                  notify={notify}
                />
              )}
              {section === 'odontogram' && (
                <AdminPatients
                  key="odontogram"
                  data={data}
                  lang={lang}
                  initialView="odontogram"
                  onRefresh={fetchState}
                  notify={notify}
                />
              )}
              {section === 'treatments' && (
                <AdminTreatments data={data} lang={lang} onRefresh={fetchState} notify={notify} />
              )}
              {section === 'payments' && (
                <AdminFinance
                  key="payments"
                  data={data}
                  lang={lang}
                  mode="payments"
                  onRefresh={fetchState}
                  notify={notify}
                />
              )}
              {section === 'expenses' && (
                <AdminExpenses data={data} lang={lang} onRefresh={fetchState} notify={notify} />
              )}
              {section === 'profits' && (
                <AdminFinance
                  key="profits"
                  data={data}
                  lang={lang}
                  mode="profits"
                  onRefresh={fetchState}
                  notify={notify}
                />
              )}
              {section === 'reports' && (
                <AdminFinance
                  key="reports"
                  data={data}
                  lang={lang}
                  mode="reports"
                  onRefresh={fetchState}
                  notify={notify}
                />
              )}
              {section === 'gallery' && (
                <AdminGallery data={data} lang={lang} onRefresh={fetchState} notify={notify} />
              )}
              {section === 'services' && (
                <AdminServices data={data} lang={lang} onRefresh={fetchState} notify={notify} />
              )}
              {section === 'content' && (
                <AdminContentCms data={data} lang={lang} onRefresh={fetchState} notify={notify} />
              )}
              {section === 'notifications' && (
                <AdminNotifications data={data} lang={lang} onRefresh={fetchState} notify={notify} />
              )}
              {section === 'settings' && <AdminSettings lang={lang} notify={notify} />}
            </>
          )}
        </main>
      </div>

      {/* Subtle Floating Toast */}
      {toast && (
        <div className="fixed bottom-6 end-6 z-50 border border-[#C9AD7E]/45 bg-[#1C1F17]/95 px-5 py-3 text-xs font-medium text-[#FCF9F4] shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}
