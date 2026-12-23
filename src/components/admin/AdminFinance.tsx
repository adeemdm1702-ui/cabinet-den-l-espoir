import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Plus, Printer, Trash2, TrendingUp, Wallet, Receipt, AlertTriangle } from 'lucide-react';
import type { AdminStateResponse } from '../../api';
import { api } from '../../api';
import type { ExpenseCategory, Lang, PaymentRecord } from '../../types';
import { EXPENSE_CATEGORY_LABELS, formatDzd, PAYMENT_METHOD_LABELS } from '../../i18n';

interface AdminFinanceProps {
  data: AdminStateResponse;
  lang: Lang;
  mode?: 'payments' | 'profits' | 'reports';
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

type Timeframe = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'all';

export function AdminFinance({
  data,
  lang,
  mode = 'payments',
  onRefresh,
  notify,
}: AdminFinanceProps) {
  const isAr = lang === 'ar';
  const today = new Date().toISOString().slice(0, 10);
  const [timeframe, setTimeframe] = useState<Timeframe>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    patientId: data.patients[0]?.id || '',
    label: '',
    amountDzd: 5000,
    method: 'cash' as PaymentRecord['method'],
    date: today,
    notes: '',
  });

  const inRange = (isoDate: string): boolean => {
    if (timeframe === 'all') return true;
    if (timeframe === 'daily') return isoDate === today;
    if (timeframe === 'monthly') return isoDate.slice(0, 7) === today.slice(0, 7);
    if (timeframe === 'yearly') return isoDate.slice(0, 4) === today.slice(0, 4);
    // weekly: last 7 days
    const now = new Date(`${today}T12:00:00Z`).getTime();
    const d = new Date(`${isoDate}T12:00:00Z`).getTime();
    const diff = (now - d) / (1000 * 60 * 60 * 24);
    return diff >= -1 && diff <= 7;
  };

  const expenses = data.expenses || [];
  const filteredPayments = useMemo(() => data.payments.filter((p) => inRange(p.date)), [data.payments, timeframe]);
  const filteredExpenses = useMemo(() => expenses.filter((e) => inRange(e.date)), [expenses, timeframe]);

  // Core Accounting Formulas (strictly distinguished)
  const totalInvoiced = useMemo(
    () =>
      data.patients.reduce(
        (sum, p) =>
          sum + p.treatments.filter((t) => inRange(t.date)).reduce((ts, t) => ts + t.costDzd, 0),
        0
      ),
    [data.patients, timeframe]
  );
  const totalCollected = filteredPayments.reduce((s, p) => s + p.amountDzd, 0);
  const totalExpenses = filteredExpenses.reduce((s, e) => s + e.amountDzd, 0);
  const netProfit = totalCollected - totalExpenses;
  const profitMargin =
    totalCollected > 0 ? Math.round((netProfit / totalCollected) * 100) : 0;

  // All-time patient outstanding balances
  const patientBalances = data.patients
    .map((p) => {
      const billed = p.treatments.reduce((s, t) => s + t.costDzd, 0);
      const paid = data.payments
        .filter((pay) => pay.patientId === p.id)
        .reduce((s, pay) => s + pay.amountDzd, 0);
      return { id: p.id, name: p.fullName, billed, paid, remaining: Math.max(0, billed - paid) };
    })
    .filter((x) => x.remaining > 0);
  const totalOutstanding = patientBalances.reduce((s, b) => s + b.remaining, 0);

  // Payment methods breakdown
  const methodTotals = (['cash', 'baridimob', 'cib', 'transfer'] as const).map((m) => ({
    name: PAYMENT_METHOD_LABELS[m][lang],
    total: filteredPayments.filter((p) => p.method === m).reduce((s, p) => s + p.amountDzd, 0),
  }));

  // Monthly Revenue vs Expenses vs Profit
  const monthlySeries = useMemo(() => {
    const map = new Map<string, { period: string; revenue: number; expenses: number; profit: number }>();
    for (const p of data.payments) {
      const key = p.date.slice(0, 7);
      const cur = map.get(key) || { period: key, revenue: 0, expenses: 0, profit: 0 };
      cur.revenue += p.amountDzd;
      map.set(key, cur);
    }
    for (const e of expenses) {
      const key = e.date.slice(0, 7);
      const cur = map.get(key) || { period: key, revenue: 0, expenses: 0, profit: 0 };
      cur.expenses += e.amountDzd;
      map.set(key, cur);
    }
    return Array.from(map.values())
      .map((item) => ({ ...item, profit: item.revenue - item.expenses }))
      .sort((a, b) => a.period.localeCompare(b.period));
  }, [data.payments, expenses]);

  // Expense Category Pie Data
  const expensePie = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const e of filteredExpenses) {
      map.set(e.category, (map.get(e.category) || 0) + e.amountDzd);
    }
    return Array.from(map.entries()).map(([cat, value]) => ({
      name: EXPENSE_CATEGORY_LABELS[cat][lang],
      value,
      color: EXPENSE_CATEGORY_LABELS[cat].color,
    }));
  }, [filteredExpenses, lang]);

  // Combined financial timeline for reports
  const timeline = useMemo(
    () =>
      [
        ...filteredPayments.map((p) => ({
          id: `pay-${p.id}`,
          date: p.date,
          ref: p.receiptNo,
          title: `${p.patientName} — ${p.label}`,
          method: PAYMENT_METHOD_LABELS[p.method][lang],
          amount: p.amountDzd,
          kind: 'in' as const,
        })),
        ...filteredExpenses.map((e) => ({
          id: `exp-${e.id}`,
          date: e.date,
          ref: e.refNo,
          title: `${EXPENSE_CATEGORY_LABELS[e.category][lang]} — ${e.title}`,
          method: PAYMENT_METHOD_LABELS[e.method][lang],
          amount: e.amountDzd,
          kind: 'out' as const,
        })),
      ].sort((a, b) => b.date.localeCompare(a.date)),
    [filteredPayments, filteredExpenses, lang]
  );

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createPayment(form);
      setModalOpen(false);
      setForm({ ...form, label: '', notes: '' });
      await onRefresh();
      notify(isAr ? 'تم تسجيل الدفعة وتحديث صافي الأرباح.' : 'Paiement enregistré.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر تسجيل الدفعة' : 'Erreur');
    }
  };

  const handleDeletePayment = async (id: string) => {
    setError(null);
    try {
      await api.deletePayment(id);
      await onRefresh();
      notify(isAr ? 'تم حذف الدفعة.' : 'Paiement supprimé.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر الحذف' : 'Erreur');
    }
  };

  const headings = {
    payments: {
      kicker: isAr ? 'المداخيل المحصّلة والأرصدة المستحقة' : 'Encaissements & soldes patients',
      title: isAr ? 'إدارة المدفوعات' : 'Paiements',
    },
    profits: {
      kicker: isAr
        ? 'صافي الربح = المداخيل المحصّلة فعلياً − إجمالي المصاريف'
        : 'Bénéfice net = Encaissements réels − Dépenses',
      title: isAr ? 'تحليل الأرباح الصافية' : 'Bénéfices nets',
    },
    reports: {
      kicker: isAr
        ? 'تقارير محاسبية يومية، أسبوعية، شهرية وسنوية قابلة للطباعة'
        : 'Rapports financiers complets et imprimables',
      title: isAr ? 'التقارير المالية' : 'Rapports financiers',
    },
  }[mode];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#C9AD7E]/15 pb-5">
        <div>
          <p className="text-xs font-medium text-[#C9AD7E]">{headings.kicker}</p>
          <h1 className="mt-1 font-display text-3xl font-medium text-[#FCF9F4]">
            {headings.title}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 border border-[#C9AD7E]/35 bg-[#1D2019] px-4 py-2.5 text-xs font-medium text-[#E2CB9E] hover:bg-[#C9AD7E]/15 print:hidden"
          >
            <Printer className="h-4 w-4" />
            {isAr ? 'طباعة التقرير' : 'Imprimer'}
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            disabled={data.patients.length === 0}
            className="inline-flex items-center gap-2 bg-gradient-to-l from-[#C9AD7E] to-[#E2CB9E] px-5 py-2.5 text-xs font-semibold text-[#141512] print:hidden"
          >
            <Plus className="h-4 w-4" />
            {isAr ? 'تسجيل دفعة جديدة' : 'Enregistrer un paiement'}
          </button>
        </div>
      </div>

      {error && (
        <div className="border border-[#D67B6E]/60 bg-[#3B1E1B] p-3 text-xs text-[#FBD5D0]">
          {error}
        </div>
      )}

      {/* Timeframe Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#C9AD7E]/20 bg-[#1B1E17] p-3 print:hidden">
        <span className="px-2 text-xs text-[#C9AD7E]">
          {isAr ? 'الفترة الزمنية:' : 'Période :'}
        </span>
        <div className="flex flex-wrap gap-1 bg-[#141512] p-1">
          {(
            [
              ['all', isAr ? 'الكل' : 'Tout'],
              ['daily', isAr ? 'يومي' : 'Jour'],
              ['weekly', isAr ? 'أسبوعي' : 'Semaine'],
              ['monthly', isAr ? 'شهري' : 'Mois'],
              ['yearly', isAr ? 'سنوي' : 'Année'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTimeframe(key)}
              className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                timeframe === key
                  ? 'bg-[#C9AD7E] text-[#141512]'
                  : 'text-[#B9B3A4] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Core Financial KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="border border-[#6DAA82]/35 bg-[#1B1E17] p-5">
          <div className="flex items-center justify-between text-xs text-[#87C49C]">
            <span>{isAr ? 'المداخيل المحصّلة فعلياً' : 'Revenus encaissés'}</span>
            <Wallet className="h-4 w-4" />
          </div>
          <p className="mt-2.5 font-mono-num text-2xl font-semibold text-[#87C49C]">
            {formatDzd(totalCollected, lang)}
          </p>
          <p className="mt-1 text-[10px] text-[#9F998A]">
            {isAr ? 'إجمالي المفوتر:' : 'Facturé :'} {formatDzd(totalInvoiced, lang)}
          </p>
        </div>

        <div className="border border-[#D67B6E]/35 bg-[#1B1E17] p-5">
          <div className="flex items-center justify-between text-xs text-[#E5988E]">
            <span>{isAr ? 'إجمالي المصاريف' : 'Total dépenses'}</span>
            <Receipt className="h-4 w-4" />
          </div>
          <p className="mt-2.5 font-mono-num text-2xl font-semibold text-[#F0B0A7]">
            {formatDzd(totalExpenses, lang)}
          </p>
          <p className="mt-1 text-[10px] text-[#9F998A]">
            {filteredExpenses.length} {isAr ? 'عملية صرف' : 'dépenses'}
          </p>
        </div>

        <div className="border border-[#C9AD7E]/45 bg-gradient-to-br from-[#23261C] to-[#171813] p-5">
          <div className="flex items-center justify-between text-xs text-[#E2CB9E]">
            <span>{isAr ? 'صافي الربح' : 'Bénéfice net'}</span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <p
            className={`mt-2.5 font-mono-num text-2xl font-semibold ${
              netProfit >= 0 ? 'text-[#E2CB9E]' : 'text-[#F0B0A7]'
            }`}
          >
            {formatDzd(netProfit, lang)}
          </p>
          <p className="mt-1 text-[10px] text-[#B9B3A4]">
            {isAr ? 'هامش الربح:' : 'Marge :'} <span className="font-mono-num">{profitMargin}%</span>
          </p>
        </div>

        <div className="border border-[#F6F2EA]/15 bg-[#1B1E17] p-5">
          <div className="flex items-center justify-between text-xs text-[#DFD2C0]">
            <span>{isAr ? 'أرصدة مستحقة غير مدفوعة' : 'Soldes restants dus'}</span>
            <AlertTriangle className="h-4 w-4 text-[#E2CB9E]" />
          </div>
          <p className="mt-2.5 font-mono-num text-2xl font-semibold text-[#FCF9F4]">
            {formatDzd(totalOutstanding, lang)}
          </p>
          <p className="mt-1 text-[10px] text-[#9F998A]">
            {patientBalances.length} {isAr ? 'ملف به رصيد متبقٍ' : 'patients concernés'}
          </p>
        </div>
      </div>

      {/* Profit & Comparison Charts */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-5 xl:col-span-7">
          <h2 className="mb-4 text-sm font-semibold text-[#FCF9F4]">
            {isAr
              ? 'مقارنة المداخيل والمصاريف وصافي الربح شهرياً'
              : 'Analyse mensuelle : Revenus, Dépenses & Bénéfice'}
          </h2>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2D3127" />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#B9B3A4' }} />
                <YAxis tick={{ fontSize: 11, fill: '#B9B3A4' }} />
                <Tooltip
                  formatter={(v: unknown) => formatDzd(Number(v || 0), lang)}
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
                      ? isAr ? 'المداخيل' : 'Revenus'
                      : val === 'expenses'
                        ? isAr ? 'المصاريف' : 'Dépenses'
                        : isAr ? 'صافي الربح' : 'Bénéfice'
                  }
                />
                <Bar dataKey="revenue" fill="#6DAA82" radius={[2, 2, 0, 0]} />
                <Bar dataKey="expenses" fill="#D67B6E" radius={[2, 2, 0, 0]} />
                <Bar dataKey="profit" fill="#C9AD7E" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-5 xl:col-span-5">
          <h2 className="mb-4 text-sm font-semibold text-[#FCF9F4]">
            {mode === 'payments'
              ? isAr ? 'المدفوعات حسب الوسيلة' : 'Paiements par mode'
              : isAr ? 'توزيع فئات المصاريف' : 'Répartition des dépenses'}
          </h2>
          <div className="h-64 w-full" dir="ltr">
            {mode === 'payments' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={methodTotals}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2D3127" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#B9B3A4' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#B9B3A4' }} />
                  <Tooltip
                    formatter={(v: unknown) => formatDzd(Number(v || 0), lang)}
                    contentStyle={{ backgroundColor: '#141512', border: '1px solid #C9AD7E55', color: '#FCF9F4' }}
                  />
                  <Bar dataKey="total" fill="#C9AD7E" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : expensePie.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#B9B3A4]">
                {isAr ? 'لا توجد مصاريف ضمن هذه الفترة.' : 'Aucune dépense sur cette période.'}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expensePie}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={86}
                    paddingAngle={2}
                  >
                    {expensePie.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: unknown) => formatDzd(Number(v || 0), lang)}
                    contentStyle={{ backgroundColor: '#141512', border: '1px solid #C9AD7E55', color: '#FCF9F4' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Mode-Specific Details */}
      {mode === 'reports' ? (
        <div className="overflow-x-auto border border-[#C9AD7E]/20 bg-[#1B1E17]">
          <div className="border-b border-[#F6F2EA]/10 px-5 py-3.5 text-sm font-semibold text-[#FCF9F4]">
            {isAr ? 'السجل المالي الموحّد (مداخيل ومصاريف)' : 'Journal financier consolidé'}
          </div>
          <table className="w-full min-w-[720px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#C9AD7E]/20 bg-[#141512] text-[#C9AD7E]">
                <th className="px-4 py-3 text-start font-medium">{isAr ? 'التاريخ' : 'Date'}</th>
                <th className="px-4 py-3 text-start font-medium">{isAr ? 'المرجع' : 'Réf.'}</th>
                <th className="px-4 py-3 text-start font-medium">{isAr ? 'الوصف' : 'Description'}</th>
                <th className="px-4 py-3 text-start font-medium">{isAr ? 'الوسيلة' : 'Mode'}</th>
                <th className="px-4 py-3 text-end font-medium">{isAr ? 'المبلغ' : 'Montant'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F6F2EA]/8">
              {timeline.map((row) => (
                <tr key={row.id} className="hover:bg-[#22251D]">
                  <td className="px-4 py-3 font-mono-num text-[#DFD2C0]">{row.date}</td>
                  <td className="px-4 py-3 font-mono-num text-[#C9AD7E]">{row.ref}</td>
                  <td className="px-4 py-3 text-[#FCF9F4]">{row.title}</td>
                  <td className="px-4 py-3 text-[#B9B3A4]">{row.method}</td>
                  <td
                    className={`px-4 py-3 text-end font-mono-num font-semibold ${
                      row.kind === 'in' ? 'text-[#87C49C]' : 'text-[#F0B0A7]'
                    }`}
                  >
                    {row.kind === 'in' ? '+' : '−'}
                    {formatDzd(row.amount, lang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Payments Ledger */}
          <div className="overflow-x-auto border border-[#C9AD7E]/20 bg-[#1B1E17] lg:col-span-8">
            <div className="border-b border-[#F6F2EA]/10 px-5 py-3.5 text-sm font-semibold text-[#FCF9F4]">
              {isAr ? 'سجل المدفوعات' : 'Registre des paiements'}
            </div>
            <table className="w-full min-w-[640px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#C9AD7E]/20 bg-[#141512] text-[#C9AD7E]">
                  <th className="px-4 py-3 text-start font-medium">{isAr ? 'رقم الوصل' : 'Reçu'}</th>
                  <th className="px-4 py-3 text-start font-medium">{isAr ? 'المريض' : 'Patient'}</th>
                  <th className="px-4 py-3 text-start font-medium">{isAr ? 'البيان' : 'Libellé'}</th>
                  <th className="px-4 py-3 text-start font-medium">{isAr ? 'التاريخ' : 'Date'}</th>
                  <th className="px-4 py-3 text-end font-medium">{isAr ? 'المبلغ' : 'Montant'}</th>
                  <th className="px-4 py-3 text-end font-medium print:hidden" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F2EA]/8">
                {filteredPayments.map((pay) => (
                  <tr key={pay.id} className="hover:bg-[#22251D]">
                    <td className="px-4 py-3 font-mono-num text-[#E2CB9E]">{pay.receiptNo}</td>
                    <td className="px-4 py-3 text-[#FCF9F4]">{pay.patientName}</td>
                    <td className="px-4 py-3 text-[#B9B3A4]">{pay.label}</td>
                    <td className="px-4 py-3 font-mono-num text-[#DFD2C0]">{pay.date}</td>
                    <td className="px-4 py-3 text-end font-mono-num font-semibold text-[#87C49C]">
                      {formatDzd(pay.amountDzd, lang)}
                    </td>
                    <td className="px-4 py-3 text-end print:hidden">
                      <button
                        type="button"
                        onClick={() => handleDeletePayment(pay.id)}
                        className="p-1 text-[#E5988E] hover:bg-[#3B1E1B]"
                        title={isAr ? 'حذف' : 'Supprimer'}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Outstanding Balances */}
          <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-5 lg:col-span-4">
            <h2 className="mb-3 text-sm font-semibold text-[#FCF9F4]">
              {isAr ? 'الأرصدة المتبقية للمرضى' : 'Soldes restants dus'}
            </h2>
            <div className="divide-y divide-[#F6F2EA]/8">
              {patientBalances.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#B9B3A4]">
                  {isAr ? 'لا توجد أرصدة متبقية حالياً.' : 'Aucun solde en attente.'}
                </p>
              ) : (
                patientBalances.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-3 text-xs">
                    <div>
                      <p className="font-medium text-[#FCF9F4]">{item.name}</p>
                      <p className="font-mono-num text-[10px] text-[#9F998A]">
                        {formatDzd(item.paid, lang)} / {formatDzd(item.billed, lang)}
                      </p>
                    </div>
                    <span className="font-mono-num font-semibold text-[#F0B0A7]">
                      {formatDzd(item.remaining, lang)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleAddPayment}
            className="w-full max-w-md space-y-4 border border-[#C9AD7E]/35 bg-[#1B1E17] p-6 text-[#F6F2EA] shadow-2xl"
          >
            <h3 className="font-display text-2xl font-medium">
              {isAr ? 'تسجيل دفعة مالية جديدة' : 'Enregistrer un paiement'}
            </h3>
            <select
              required
              value={form.patientId}
              onChange={(e) => setForm({ ...form, patientId: e.target.value })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            >
              {data.patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
            <input
              required
              placeholder={isAr ? 'البيان (مثال: دفعة تاج زيركون)' : 'Libellé du règlement'}
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                required
                min={100}
                value={form.amountDzd}
                onChange={(e) => setForm({ ...form, amountDzd: Number(e.target.value) })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm text-[#FCF9F4]"
              />
              <select
                value={form.method}
                onChange={(e) =>
                  setForm({ ...form, method: e.target.value as PaymentRecord['method'] })
                }
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              >
                {(['cash', 'baridimob', 'cib', 'transfer'] as const).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m][lang]}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="date"
              required
              dir="ltr"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="border border-[#F6F2EA]/20 px-4 py-2 text-xs text-[#DFD2C0]"
              >
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button type="submit" className="bg-[#C9AD7E] px-5 py-2 text-xs font-semibold text-[#141512]">
                {isAr ? 'حفظ الدفعة' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
