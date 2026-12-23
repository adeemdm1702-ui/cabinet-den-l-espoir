import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  Legend,
} from 'recharts';
import {
  CalendarDays,
  Users,
  UserPlus,
  Clock,
  CheckCircle2,
  XCircle,
  Wallet,
  Receipt,
  TrendingUp,
  Activity,
  Bell,
  ArrowUpLeft,
  ArrowUpRight,
} from 'lucide-react';
import type { AdminStateResponse } from '../../api';
import type { Lang } from '../../types';
import { formatDzd, STATUS_LABELS } from '../../i18n';

interface AdminOverviewProps {
  data: AdminStateResponse;
  lang: Lang;
  onNavigate: (tab: string) => void;
}

export function AdminOverview({ data, lang, onNavigate }: AdminOverviewProps) {
  const isAr = lang === 'ar';
  const today = new Date().toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);
  const ArrowIcon = isAr ? ArrowUpLeft : ArrowUpRight;

  // Patient & appointment metrics
  const totalPatients = data.patients.length;
  const newPatients = data.patients.filter((p) => p.createdAt.slice(0, 7) === currentMonth).length;
  const todaysAppointments = data.appointments.filter((a) => a.date === today);
  const upcomingCount = data.appointments.filter(
    (a) => a.date >= today && (a.status === 'pending' || a.status === 'confirmed')
  ).length;
  const pendingCount = data.appointments.filter((a) => a.status === 'pending').length;
  const completedAppointments = data.appointments.filter((a) => a.status === 'completed').length;
  const cancelledAppointments = data.appointments.filter(
    (a) => a.status === 'cancelled' || a.status === 'rejected'
  ).length;

  // Treatment metrics
  const totalTreatments = data.patients.reduce((s, p) => s + p.treatments.length, 0);
  const completedTreatments = data.patients.reduce(
    (s, p) => s + p.treatments.filter((t) => t.status === 'completed').length,
    0
  );

  // Financial metrics (Collected Revenue − Operating Expenses = Net Profit)
  const totalCollected = data.payments.reduce((s, p) => s + p.amountDzd, 0);
  const totalExpenses = (data.expenses || []).reduce((s, e) => s + e.amountDzd, 0);
  const netProfit = totalCollected - totalExpenses;
  const totalInvoiced = data.patients.reduce(
    (s, p) => s + p.treatments.reduce((ts, t) => ts + t.costDzd, 0),
    0
  );
  const outstanding = Math.max(0, totalInvoiced - totalCollected);

  const financialCards = [
    {
      label: isAr ? 'المداخيل المحصّلة' : 'Revenus encaissés',
      value: formatDzd(totalCollected, lang),
      sub: `${isAr ? 'مفوتر' : 'Facturé'}: ${formatDzd(totalInvoiced, lang)}`,
      icon: Wallet,
      tone: 'text-[#87C49C]',
      border: 'border-[#6DAA82]/30',
      tab: 'payments',
    },
    {
      label: isAr ? 'إجمالي المصاريف' : 'Total dépenses',
      value: formatDzd(totalExpenses, lang),
      sub: `${(data.expenses || []).length} ${isAr ? 'عملية مصروف' : 'opérations'}`,
      icon: Receipt,
      tone: 'text-[#E5988E]',
      border: 'border-[#D67B6E]/30',
      tab: 'expenses',
    },
    {
      label: isAr ? 'صافي الربح' : 'Bénéfice net',
      value: formatDzd(netProfit, lang),
      sub: isAr ? 'المداخيل المحصّلة − المصاريف' : 'Encaissements − Dépenses',
      icon: TrendingUp,
      tone: netProfit >= 0 ? 'text-[#E2CB9E]' : 'text-[#E5988E]',
      border: 'border-[#C9AD7E]/45',
      tab: 'profits',
    },
  ];

  const opsKpis = [
    {
      label: isAr ? 'إجمالي المرضى' : 'Total patients',
      value: totalPatients,
      sub: `+${newPatients} ${isAr ? 'هذا الشهر' : 'ce mois'}`,
      icon: Users,
      tab: 'patients',
    },
    {
      label: isAr ? 'مرضى جدد' : 'Nouveaux patients',
      value: newPatients,
      sub: currentMonth,
      icon: UserPlus,
      tab: 'patients',
    },
    {
      label: isAr ? 'مواعيد اليوم' : "RDV d'aujourd'hui",
      value: todaysAppointments.length,
      sub: today,
      icon: CalendarDays,
      tab: 'appointments',
    },
    {
      label: isAr ? 'مواعيد قادمة' : 'RDV à venir',
      value: upcomingCount,
      sub: isAr ? 'مؤكدة ومنتظرة' : 'Confirmés & en attente',
      icon: Clock,
      tab: 'appointments',
    },
    {
      label: isAr ? 'قيد الانتظار' : 'En attente',
      value: pendingCount,
      sub: isAr ? 'تحتاج تأكيد الطبيبة' : 'À valider',
      icon: Clock,
      tab: 'appointments',
    },
    {
      label: isAr ? 'مواعيد مكتملة' : 'RDV terminés',
      value: completedAppointments,
      sub: isAr ? 'جلسات منجزة' : 'Séances effectuées',
      icon: CheckCircle2,
      tab: 'appointments',
    },
    {
      label: isAr ? 'ملغاة / مرفوضة' : 'Annulés / Refusés',
      value: cancelledAppointments,
      sub: isAr ? 'سجل الإلغاءات' : 'Suivi',
      icon: XCircle,
      tab: 'appointments',
    },
    {
      label: isAr ? 'إجمالي العلاجات' : 'Traitements',
      value: totalTreatments,
      sub: `${completedTreatments} ${isAr ? 'مكتمل' : 'terminés'}`,
      icon: Activity,
      tab: 'treatments',
    },
  ];

  // Combine revenue vs expense timeline by date
  const cashflowMap = new Map<string, { date: string; revenue: number; expense: number }>();
  for (const p of data.payments) {
    const cur = cashflowMap.get(p.date) || { date: p.date.slice(5), revenue: 0, expense: 0 };
    cur.revenue += p.amountDzd;
    cashflowMap.set(p.date, cur);
  }
  for (const ex of data.expenses || []) {
    const cur = cashflowMap.get(ex.date) || { date: ex.date.slice(5), revenue: 0, expense: 0 };
    cur.expense += ex.amountDzd;
    cashflowMap.set(ex.date, cur);
  }
  const cashflowSeries = Array.from(cashflowMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, val]) => val);

  const statusData = (['pending', 'confirmed', 'completed', 'cancelled', 'rejected'] as const).map(
    (s) => ({
      name: STATUS_LABELS[s][lang],
      count: data.appointments.filter((a) => a.status === s).length,
    })
  );

  // Recent combined transactions
  const recentTx = [
    ...data.payments.map((p) => ({
      id: `p-${p.id}`,
      date: p.date,
      title: p.patientName,
      subtitle: p.label,
      amount: p.amountDzd,
      kind: 'in' as const,
    })),
    ...(data.expenses || []).map((e) => ({
      id: `e-${e.id}`,
      date: e.date,
      title: e.title,
      subtitle: e.vendor || e.refNo,
      amount: e.amountDzd,
      kind: 'out' as const,
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);

  const upcomingList = data.appointments
    .filter((a) => a.date >= today && a.status !== 'cancelled' && a.status !== 'rejected')
    .sort((a, b) => `${a.date} ${a.slot}`.localeCompare(`${b.date} ${b.slot}`))
    .slice(0, 5);

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#C9AD7E]/15 pb-5">
        <div>
          <p className="text-xs font-medium text-[#C9AD7E]">
            {isAr
              ? 'مركز التحكم التنفيذي · بيانات أولية تجريبية (تجريبي)'
              : 'Centre de contrôle · Indicateurs initiaux DÉMO'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-[#FCF9F4] sm:text-4xl">
            {isAr
              ? `مرحباً ${data.content.doctorNameAr || 'الدكتورة بن عربية'}`
              : `Bonjour, ${data.content.doctorName}`}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('expenses')}
            className="border border-[#C9AD7E]/30 bg-[#1D2019] px-4 py-2.5 text-xs font-medium text-[#E2CB9E] transition-colors hover:bg-[#C9AD7E]/15"
          >
            {isAr ? 'تسجيل مصروف' : 'Ajouter dépense'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('appointments')}
            className="bg-gradient-to-l from-[#C9AD7E] to-[#E2CB9E] px-5 py-2.5 text-xs font-semibold text-[#141512] transition-opacity hover:opacity-90"
          >
            {isAr ? 'إدارة المواعيد' : 'Gérer les rendez-vous'}
          </button>
        </div>
      </div>

      {/* Primary Financial Highlights */}
      <div className="grid gap-4 md:grid-cols-3">
        {financialCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.tab)}
              className={`group relative overflow-hidden border ${card.border} bg-gradient-to-br from-[#20231B] to-[#161813] p-6 text-start transition-all hover:border-[#E2CB9E]`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#DFD2C0]/80">{card.label}</span>
                <Icon className={`h-5 w-5 ${card.tone}`} />
              </div>
              <p className={`mt-3 font-mono-num text-2xl font-semibold sm:text-3xl ${card.tone}`}>
                {card.value}
              </p>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[#B9B3A4]">
                <span>{card.sub}</span>
                <ArrowIcon className="h-3.5 w-3.5 opacity-50 transition-opacity group-hover:opacity-100" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Operational KPI Grid (8 tiles) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {opsKpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onNavigate(kpi.tab)}
              className="border border-[#F6F2EA]/10 bg-[#1B1E17] p-4 text-start transition-colors hover:border-[#C9AD7E]/45"
            >
              <div className="flex items-center justify-between text-[11px] text-[#B9B3A4]">
                <span className="truncate">{kpi.label}</span>
                <Icon className="h-3.5 w-3.5 shrink-0 text-[#C9AD7E]" />
              </div>
              <p className="mt-2 font-mono-num text-2xl font-medium text-[#FCF9F4]">{kpi.value}</p>
              <p className="mt-0.5 truncate text-[10px] text-[#9F998A]">{kpi.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-5 xl:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#FCF9F4]">
                {isAr ? 'المداخيل مقابل المصاريف (دج)' : 'Revenus vs Dépenses (DZD)'}
              </h2>
              <p className="text-[11px] text-[#B9B3A4]">
                {isAr ? 'متابعة السيولة المالية للعيادة' : 'Flux de trésorerie enregistré'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs text-[#E2CB9E] hover:underline"
            >
              {isAr ? 'التقارير الكاملة' : 'Voir rapports'}
            </button>
          </div>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={
                  cashflowSeries.length
                    ? cashflowSeries
                    : [{ date: today.slice(5), revenue: 0, expense: 0 }]
                }
              >
                <defs>
                  <linearGradient id="ovRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6DAA82" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#6DAA82" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="ovExpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D67B6E" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#D67B6E" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#2D3127" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#B9B3A4' }} />
                <YAxis tick={{ fontSize: 11, fill: '#B9B3A4' }} />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [
                    formatDzd(Number(v || 0), lang),
                    name === 'revenue'
                      ? isAr
                        ? 'المداخيل'
                        : 'Revenus'
                      : isAr
                        ? 'المصاريف'
                        : 'Dépenses',
                  ]}
                  contentStyle={{
                    backgroundColor: '#141512',
                    border: '1px solid rgba(201,173,126,0.35)',
                    color: '#FCF9F4',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  formatter={(val) =>
                    val === 'revenue'
                      ? isAr
                        ? 'المداخيل'
                        : 'Revenus'
                      : isAr
                        ? 'المصاريف'
                        : 'Dépenses'
                  }
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#6DAA82"
                  strokeWidth={2}
                  fill="url(#ovRevGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  stroke="#D67B6E"
                  strokeWidth={2}
                  fill="url(#ovExpGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-5 xl:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#FCF9F4]">
                {isAr ? 'توزيع حالات المواعيد' : 'Statut des rendez-vous'}
              </h2>
              <p className="text-[11px] text-[#B9B3A4]">
                {data.appointments.length} {isAr ? 'موعد مسجل' : 'rendez-vous'}
              </p>
            </div>
            <span className="text-[10px] font-medium text-[#C9AD7E]">
              {isAr ? 'تجريبي' : 'DÉMO'}
            </span>
          </div>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2D3127" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#B9B3A4' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#B9B3A4' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#141512',
                    border: '1px solid rgba(201,173,126,0.35)',
                    color: '#FCF9F4',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="#C9AD7E" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Operational Trio */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upcoming Appointments */}
        <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#F6F2EA]/10 pb-3">
            <h2 className="text-sm font-semibold text-[#FCF9F4]">
              {isAr ? 'المواعيد القادمة' : 'Prochains rendez-vous'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-xs text-[#E2CB9E] hover:underline"
            >
              {isAr ? 'عرض الكل' : 'Voir tout'}
            </button>
          </div>
          {upcomingList.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#B9B3A4]">
              {isAr ? 'لا توجد مواعيد قادمة.' : 'Aucun rendez-vous à venir.'}
            </p>
          ) : (
            <div className="mt-2 divide-y divide-[#F6F2EA]/8">
              {upcomingList.map((apt) => (
                <div key={apt.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#FCF9F4]">{apt.patientName}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#B9B3A4]">
                      {isAr ? apt.serviceNameAr : apt.serviceNameFr}
                    </p>
                  </div>
                  <div className="shrink-0 text-end">
                    <p className="font-mono-num text-[11px] text-[#E2CB9E]">
                      {apt.date.slice(5)} · {apt.slot}
                    </p>
                    <p className="text-[10px] text-[#9F998A]">{STATUS_LABELS[apt.status][lang]}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Financial Transactions */}
        <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-5 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-[#F6F2EA]/10 pb-3">
            <h2 className="text-sm font-semibold text-[#FCF9F4]">
              {isAr ? 'آخر الحركات المالية' : 'Transactions récentes'}
            </h2>
            <span className="font-mono-num text-[10px] text-[#E5988E]">
              {isAr ? 'مستحق:' : 'Dû:'} {formatDzd(outstanding, lang)}
            </span>
          </div>
          <div className="mt-2 divide-y divide-[#F6F2EA]/8">
            {recentTx.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#FCF9F4]">{tx.title}</p>
                  <p className="truncate text-[10px] text-[#9F998A]">
                    {tx.date} · {tx.subtitle}
                  </p>
                </div>
                <span
                  className={`shrink-0 font-mono-num text-[11px] font-semibold ${
                    tx.kind === 'in' ? 'text-[#87C49C]' : 'text-[#E5988E]'
                  }`}
                >
                  {tx.kind === 'in' ? '+' : '−'}
                  {formatDzd(tx.amount, lang)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Notifications */}
        <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-5 lg:col-span-3">
          <div className="flex items-center justify-between border-b border-[#F6F2EA]/10 pb-3">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-[#FCF9F4]">
              <Bell className="h-3.5 w-3.5 text-[#E2CB9E]" />
              {isAr ? 'الإشعارات' : 'Alertes'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="text-xs text-[#E2CB9E] hover:underline"
            >
              {isAr ? 'الكل' : 'Tout'}
            </button>
          </div>
          <div className="mt-2 space-y-2.5">
            {data.notifications.slice(0, 5).map((n) => (
              <div
                key={n.id}
                className={`border-s-2 ps-3 py-1 ${
                  n.read ? 'border-[#F6F2EA]/15 opacity-75' : 'border-[#E2CB9E]'
                }`}
              >
                <p className="text-[11px] font-semibold text-[#FCF9F4]">{n.title[lang]}</p>
                <p className="mt-0.5 text-[10px] text-[#B9B3A4] line-clamp-2">{n.message[lang]}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
