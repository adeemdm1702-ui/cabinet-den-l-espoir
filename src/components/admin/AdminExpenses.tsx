import { useMemo, useState } from 'react';
import { Plus, Search, Trash2, Edit3, Receipt } from 'lucide-react';
import type { AdminStateResponse } from '../../api';
import { api } from '../../api';
import type { ExpenseCategory, ExpenseRecord, Lang } from '../../types';
import { EXPENSE_CATEGORY_LABELS, formatDzd, PAYMENT_METHOD_LABELS } from '../../i18n';

interface AdminExpensesProps {
  data: AdminStateResponse;
  lang: Lang;
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'rent',
  'electricity',
  'water',
  'materials',
  'laboratory',
  'equipment',
  'salaries',
  'maintenance',
  'marketing',
  'other',
];

export function AdminExpenses({ data, lang, onRefresh, notify }: AdminExpensesProps) {
  const isAr = lang === 'ar';
  const today = new Date().toISOString().slice(0, 10);
  const expenses = data.expenses || [];

  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    category: 'materials' as ExpenseCategory,
    title: '',
    vendor: '',
    amountDzd: 10000,
    date: today,
    method: 'cash' as ExpenseRecord['method'],
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => (categoryFilter === 'all' ? true : e.category === categoryFilter))
      .filter((e) => {
        if (!q) return true;
        return (
          e.title.toLowerCase().includes(q) ||
          e.vendor.toLowerCase().includes(q) ||
          e.refNo.toLowerCase().includes(q) ||
          EXPENSE_CATEGORY_LABELS[e.category][lang].toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses, categoryFilter, search, lang]);

  const totalFiltered = filtered.reduce((s, e) => s + e.amountDzd, 0);
  const totalAll = expenses.reduce((s, e) => s + e.amountDzd, 0);

  const categorySummary = useMemo(() => {
    return EXPENSE_CATEGORIES.map((cat) => ({
      category: cat,
      meta: EXPENSE_CATEGORY_LABELS[cat],
      total: expenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amountDzd, 0),
    }))
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [expenses]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      category: 'materials',
      title: '',
      vendor: '',
      amountDzd: 10000,
      date: today,
      method: 'cash',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item: ExpenseRecord) => {
    setEditing(item);
    setForm({
      category: item.category,
      title: item.title,
      vendor: item.vendor,
      amountDzd: item.amountDzd,
      date: item.date,
      method: item.method,
      notes: item.notes,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editing) {
        await api.updateExpense(editing.id, {
          ...form,
          amountDzd: Number(form.amountDzd) || 0,
        });
        notify(isAr ? 'تم تحديث المصروف بنجاح.' : 'Dépense mise à jour.');
      } else {
        await api.createExpense({
          ...form,
          amountDzd: Number(form.amountDzd) || 0,
        });
        notify(isAr ? 'تم تسجيل المصروف بنجاح.' : 'Dépense enregistrée.');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر حفظ المصروف' : 'Erreur');
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await api.deleteExpense(id);
      await onRefresh();
      notify(isAr ? 'تم حذف المصروف.' : 'Dépense supprimée.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر الحذف' : 'Erreur');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#C9AD7E]/15 pb-5">
        <div>
          <p className="text-xs font-medium text-[#C9AD7E]">
            {isAr
              ? 'تتبع دقيق لكافة مصاريف تشغيل العيادة عبر 10 فئات محاسبية'
              : 'Suivi complet des charges d’exploitation (10 catégories)'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-[#FCF9F4]">
            {isAr ? 'إدارة المصاريف' : 'Dépenses du cabinet'}
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-gradient-to-l from-[#C9AD7E] to-[#E2CB9E] px-5 py-2.5 text-xs font-semibold text-[#141512] hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          {isAr ? 'تسجيل مصروف جديد' : 'Nouvelle dépense'}
        </button>
      </div>

      {error && (
        <div className="border border-[#D67B6E]/60 bg-[#3B1E1B] p-3 text-xs text-[#FBD5D0]">
          {error}
        </div>
      )}

      {/* Totals + Category Pills */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="border border-[#D67B6E]/35 bg-gradient-to-br from-[#281A18] to-[#171814] p-6 lg:col-span-4">
          <div className="flex items-center justify-between text-xs text-[#E5988E]">
            <span>{isAr ? 'إجمالي المصاريف المسجلة' : 'Total des dépenses'}</span>
            <Receipt className="h-4 w-4" />
          </div>
          <p className="mt-3 font-mono-num text-3xl font-semibold text-[#F0B0A7]">
            {formatDzd(totalAll, lang)}
          </p>
          <p className="mt-1 text-[11px] text-[#B9B3A4]">
            {expenses.length} {isAr ? 'عملية مصروف مسجلة' : 'dépenses enregistrées'}
            {categoryFilter !== 'all' && ` · ${isAr ? 'المصفى:' : 'Filtré :'} ${formatDzd(totalFiltered, lang)}`}
          </p>
        </div>

        <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-5 lg:col-span-8">
          <p className="mb-3 text-xs font-medium text-[#C9AD7E]">
            {isAr ? 'توزيع المصاريف حسب الفئة' : 'Répartition par catégorie'}
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
            {categorySummary.map((item) => (
              <button
                key={item.category}
                type="button"
                onClick={() =>
                  setCategoryFilter((prev) => (prev === item.category ? 'all' : item.category))
                }
                className={`border p-2.5 text-start transition-colors ${
                  categoryFilter === item.category
                    ? 'border-[#E2CB9E] bg-[#262A20]'
                    : 'border-[#F6F2EA]/10 bg-[#141512] hover:border-[#C9AD7E]/40'
                }`}
              >
                <span className="flex items-center gap-1.5 text-[10px] text-[#B9B3A4]">
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.meta.color }}
                  />
                  <span className="truncate">{item.meta[lang]}</span>
                </span>
                <p className="mt-1 font-mono-num text-xs font-semibold text-[#FCF9F4]">
                  {formatDzd(item.total, lang)}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#C9AD7E]/20 bg-[#1B1E17] p-4">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExpenseCategory)}
          className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
        >
          <option value="all">{isAr ? 'جميع الفئات (10)' : 'Toutes les catégories (10)'}</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {EXPENSE_CATEGORY_LABELS[c][lang]}
            </option>
          ))}
        </select>

        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9F998A]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'بحث بالعنوان أو المورد أو المرجع...' : 'Rechercher une dépense...'}
            className="w-60 border border-[#F6F2EA]/15 bg-[#141512] py-1.5 pe-3 ps-8 text-xs text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
          />
        </div>
      </div>

      {/* Ledger Table */}
      <div className="overflow-x-auto border border-[#C9AD7E]/20 bg-[#1B1E17]">
        <table className="w-full min-w-[820px] border-collapse text-start text-xs">
          <thead>
            <tr className="border-b border-[#C9AD7E]/20 bg-[#141512] text-[#C9AD7E]">
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'المرجع' : 'Réf.'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'الفئة' : 'Catégorie'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'البيان' : 'Libellé'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'المورد' : 'Fournisseur'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'الطريقة' : 'Mode'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'التاريخ' : 'Date'}</th>
              <th className="px-4 py-3 text-end font-medium">{isAr ? 'المبلغ' : 'Montant'}</th>
              <th className="px-4 py-3 text-end font-medium">{isAr ? 'إجراءات' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F6F2EA]/8">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-sm text-[#B9B3A4]">
                  {isAr ? 'لا توجد مصاريف مطابقة.' : 'Aucune dépense trouvée.'}
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const cat = EXPENSE_CATEGORY_LABELS[item.category];
                return (
                  <tr key={item.id} className="hover:bg-[#22251D]">
                    <td className="px-4 py-3.5 font-mono-num text-[#E2CB9E]">{item.refNo}</td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-[#DFD2C0]">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        {cat[lang]}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#FCF9F4]">{item.title}</td>
                    <td className="px-4 py-3.5 text-[#B9B3A4]">{item.vendor || '—'}</td>
                    <td className="px-4 py-3.5 text-[#B9B3A4]">
                      {PAYMENT_METHOD_LABELS[item.method][lang]}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num text-[#DFD2C0]">{item.date}</td>
                    <td className="px-4 py-3.5 text-end font-mono-num font-semibold text-[#F0B0A7]">
                      −{formatDzd(item.amountDzd, lang)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="border border-[#C9AD7E]/25 p-1.5 text-[#E2CB9E] hover:bg-[#C9AD7E]/15"
                          title={isAr ? 'تعديل' : 'Modifier'}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="p-1.5 text-[#E5988E] hover:bg-[#3B1E1B]"
                          title={isAr ? 'حذف' : 'Supprimer'}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Expense Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg space-y-4 border border-[#C9AD7E]/35 bg-[#1B1E17] p-6 text-[#F6F2EA] shadow-2xl"
          >
            <h3 className="font-display text-2xl font-medium">
              {editing
                ? isAr ? 'تعديل المصروف' : 'Modifier la dépense'
                : isAr ? 'تسجيل مصروف جديد' : 'Nouvelle dépense'}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4] sm:col-span-2"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {EXPENSE_CATEGORY_LABELS[c][lang]}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder={isAr ? 'بيان المصروف (مثال: فاتورة الكهرباء)' : 'Libellé de la dépense'}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4] sm:col-span-2"
              />
              <input
                placeholder={isAr ? 'المورد / الجهة' : 'Fournisseur'}
                value={form.vendor}
                onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              />
              <input
                type="number"
                required
                min={1}
                placeholder={isAr ? 'المبلغ (دج)' : 'Montant (DZD)'}
                value={form.amountDzd}
                onChange={(e) => setForm({ ...form, amountDzd: Number(e.target.value) })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm text-[#FCF9F4]"
              />
              <select
                value={form.method}
                onChange={(e) =>
                  setForm({ ...form, method: e.target.value as ExpenseRecord['method'] })
                }
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              >
                {(['cash', 'baridimob', 'cib', 'transfer'] as const).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m][lang]}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                dir="ltr"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              />
            </div>
            <textarea
              rows={2}
              placeholder={isAr ? 'ملاحظات إضافية...' : 'Notes...'}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
                {editing ? (isAr ? 'حفظ التعديل' : 'Mettre à jour') : (isAr ? 'تسجيل المصروف' : 'Enregistrer')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
