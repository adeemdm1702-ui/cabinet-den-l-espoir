import { useState } from 'react';
import { Download, Plus, Trash2, CheckCheck, Save, Star, Eye, EyeOff } from 'lucide-react';
import type { AdminStateResponse } from '../../api';
import { api } from '../../api';
import type { ClinicContent, Lang, ServiceItem } from '../../types';
import { formatDzd } from '../../i18n';

interface SectionProps {
  data: AdminStateResponse;
  lang: Lang;
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

export function AdminServices({ data, lang, onRefresh, notify }: SectionProps) {
  const isAr = lang === 'ar';
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState({
    titleAr: '',
    titleFr: '',
    descAr: '',
    descFr: '',
    category: 'esthetique',
    durationMin: 45,
    priceDzd: 5000,
    active: true,
  });

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createService({
      title: { ar: draft.titleAr, fr: draft.titleFr || draft.titleAr },
      description: { ar: draft.descAr, fr: draft.descFr || draft.descAr },
      category: draft.category,
      durationMin: Number(draft.durationMin),
      priceDzd: Number(draft.priceDzd),
      priceNote: { ar: 'سعر تقريبي', fr: 'Tarif indicatif' },
      active: draft.active,
      order: data.services.length + 1,
    });
    setCreateOpen(false);
    setDraft({
      titleAr: '',
      titleFr: '',
      descAr: '',
      descFr: '',
      category: 'esthetique',
      durationMin: 45,
      priceDzd: 5000,
      active: true,
    });
    await onRefresh();
    notify(isAr ? 'تمت إضافة الخدمة وتحديث الموقع العام فوراً.' : 'Service ajouté et synchronisé.');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await api.updateService(editing.id, {
      title: editing.title,
      description: editing.description,
      durationMin: Number(editing.durationMin),
      priceDzd: Number(editing.priceDzd),
      active: editing.active,
    });
    setEditing(null);
    await onRefresh();
    notify(isAr ? 'تم تحديث الخدمة والأسعار.' : 'Service et tarif mis à jour.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#C9AD7E]/15 pb-5">
        <div>
          <p className="text-xs font-medium text-[#C9AD7E]">
            {isAr ? 'التعديلات تظهر فوراً على الموقع العام وفي نظام الحجز' : 'Synchronisation directe avec le site public'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-[#FCF9F4]">
            {isAr ? 'الخدمات والأسعار' : 'Services & Tarifs'}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen((v) => !v)}
          className="inline-flex items-center gap-2 bg-gradient-to-l from-[#C9AD7E] to-[#E2CB9E] px-5 py-2.5 text-xs font-semibold text-[#141512]"
        >
          <Plus className="h-4 w-4" />
          {isAr ? 'إضافة خدمة جديدة' : 'Nouveau service'}
        </button>
      </div>

      {createOpen && (
        <form onSubmit={handleSaveNew} className="grid gap-3 border border-[#C9AD7E]/30 bg-[#1B1E17] p-5 sm:grid-cols-2">
          <input
            required
            dir="rtl"
            placeholder="اسم الخدمة (AR)"
            value={draft.titleAr}
            onChange={(e) => setDraft({ ...draft, titleAr: e.target.value })}
            className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
          />
          <input
            dir="ltr"
            placeholder="Nom du service (FR)"
            value={draft.titleFr}
            onChange={(e) => setDraft({ ...draft, titleFr: e.target.value })}
            className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
          />
          <input
            dir="rtl"
            placeholder="الوصف (AR)"
            value={draft.descAr}
            onChange={(e) => setDraft({ ...draft, descAr: e.target.value })}
            className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4]"
          />
          <input
            dir="ltr"
            placeholder="Description (FR)"
            value={draft.descFr}
            onChange={(e) => setDraft({ ...draft, descFr: e.target.value })}
            className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4]"
          />
          <input
            type="number"
            min={10}
            value={draft.durationMin}
            onChange={(e) => setDraft({ ...draft, durationMin: Number(e.target.value) })}
            placeholder={isAr ? 'المدة بالدقيقة' : 'Durée (min)'}
            className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-xs text-[#FCF9F4]"
          />
          <input
            type="number"
            min={0}
            value={draft.priceDzd}
            onChange={(e) => setDraft({ ...draft, priceDzd: Number(e.target.value) })}
            placeholder={isAr ? 'السعر (دج)' : 'Prix (DZD)'}
            className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-xs text-[#FCF9F4]"
          />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="border border-[#F6F2EA]/20 px-4 py-2 text-xs text-[#DFD2C0]"
            >
              {isAr ? 'إلغاء' : 'Annuler'}
            </button>
            <button type="submit" className="bg-[#C9AD7E] px-5 py-2 text-xs font-semibold text-[#141512]">
              {isAr ? 'حفظ الخدمة' : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-[#F6F2EA]/8 border border-[#C9AD7E]/20 bg-[#1B1E17]">
        {data.services.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 p-4 text-xs hover:bg-[#22251D]">
            <div className="max-w-xl">
              <p className="text-sm font-medium text-[#FCF9F4]">
                {s.title[lang]}{' '}
                {!s.active && (
                  <span className="ms-1 text-[11px] text-[#E5988E]">
                    ({isAr ? 'مخفية' : 'Masqué'})
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-[#B9B3A4]">{s.description[lang]}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono-num text-[#E2CB9E]">
                {formatDzd(s.priceDzd, lang)} · {s.durationMin} {isAr ? 'د' : 'min'}
              </span>
              <button
                type="button"
                onClick={() => setEditing({ ...s })}
                className="border border-[#C9AD7E]/30 px-3 py-1.5 text-xs text-[#E2CB9E] hover:bg-[#C9AD7E]/15"
              >
                {isAr ? 'تعديل' : 'Modifier'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await api.deleteService(s.id);
                  await onRefresh();
                  notify(isAr ? 'تم حذف الخدمة.' : 'Service supprimé.');
                }}
                className="p-1.5 text-[#E5988E] hover:bg-[#3B1E1B]"
                title={isAr ? 'حذف' : 'Supprimer'}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form onSubmit={handleSaveEdit} className="w-full max-w-lg space-y-3 border border-[#C9AD7E]/35 bg-[#1B1E17] p-6 text-[#F6F2EA]">
            <h3 className="font-display text-2xl font-medium">
              {isAr ? 'تعديل الخدمة والسعر' : 'Modifier le service'}
            </h3>
            <input
              dir="rtl"
              value={editing.title.ar}
              onChange={(e) => setEditing({ ...editing, title: { ...editing.title, ar: e.target.value } })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm"
            />
            <input
              dir="ltr"
              value={editing.title.fr}
              onChange={(e) => setEditing({ ...editing, title: { ...editing.title, fr: e.target.value } })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                value={editing.priceDzd}
                onChange={(e) => setEditing({ ...editing, priceDzd: Number(e.target.value) })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm"
              />
              <input
                type="number"
                value={editing.durationMin}
                onChange={(e) => setEditing({ ...editing, durationMin: Number(e.target.value) })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#DFD2C0]">
              <input
                type="checkbox"
                checked={editing.active}
                onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                className="accent-[#C9AD7E]"
              />
              {isAr ? 'ظاهرة على الموقع العام' : 'Visible sur le site public'}
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="border border-[#F6F2EA]/20 px-4 py-2 text-xs text-[#DFD2C0]">
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button type="submit" className="bg-[#C9AD7E] px-5 py-2 text-xs font-semibold text-[#141512]">
                {isAr ? 'حفظ' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function AdminContentCms({ data, lang, onRefresh, notify }: SectionProps) {
  const isAr = lang === 'ar';
  const [content, setContent] = useState<ClinicContent>(data.content);
  const [saving, setSaving] = useState(false);
  const [testForm, setTestForm] = useState({
    authorName: '',
    treatmentAr: '',
    treatmentFr: '',
    quoteAr: '',
    quoteFr: '',
    rating: 5,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateContent(content);
      await onRefresh();
      notify(isAr ? 'تم تحديث محتوى الموقع العام بنجاح.' : 'Contenu du site mis à jour.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testForm.authorName.trim() || !testForm.quoteAr.trim()) return;
    await api.createTestimonial({
      authorName: testForm.authorName.trim(),
      treatment: { ar: testForm.treatmentAr || 'استشارة', fr: testForm.treatmentFr || testForm.treatmentAr || 'Consultation' },
      quote: { ar: testForm.quoteAr.trim(), fr: testForm.quoteFr.trim() || testForm.quoteAr.trim() },
      rating: testForm.rating,
      published: true,
    });
    setTestForm({ authorName: '', treatmentAr: '', treatmentFr: '', quoteAr: '', quoteFr: '', rating: 5 });
    await onRefresh();
    notify(isAr ? 'تمت إضافة الشهادة التجريبية.' : 'Témoignage ajouté.');
  };

  return (
    <div className="space-y-8">
      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#C9AD7E]/15 pb-5">
          <div>
            <p className="text-xs font-medium text-[#C9AD7E]">
              {isAr ? 'تحرير نصوص الواجهة، بيانات العيادة، وأوقات الحجز' : 'CMS — Mise à jour en direct du site public'}
            </p>
            <h1 className="mt-1 font-display text-3xl font-medium text-[#FCF9F4]">
              {isAr ? 'إدارة محتوى الموقع' : 'Gestion du site'}
            </h1>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-gradient-to-l from-[#C9AD7E] to-[#E2CB9E] px-5 py-2.5 text-xs font-semibold text-[#141512]"
          >
            <Save className="h-4 w-4" />
            {saving ? '...' : isAr ? 'حفظ ونشر التغييرات' : 'Publier les changements'}
          </button>
        </div>

        <div className="grid gap-5 border border-[#C9AD7E]/20 bg-[#1B1E17] p-6 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs text-[#C9AD7E]">اسم الطبيبة (بالعربية)</label>
            <input
              dir="rtl"
              value={content.doctorNameAr || 'الدكتورة بن عربية'}
              onChange={(e) => setContent({ ...content, doctorNameAr: e.target.value })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#C9AD7E]">Nom du médecin (FR)</label>
            <input
              dir="ltr"
              value={content.doctorName}
              onChange={(e) => setContent({ ...content, doctorName: e.target.value })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#C9AD7E]">العنوان الرئيسي (AR)</label>
            <input
              dir="rtl"
              value={content.heroHeadline.ar}
              onChange={(e) =>
                setContent({ ...content, heroHeadline: { ...content.heroHeadline, ar: e.target.value } })
              }
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#C9AD7E]">Titre principal (FR)</label>
            <input
              dir="ltr"
              value={content.heroHeadline.fr}
              onChange={(e) =>
                setContent({ ...content, heroHeadline: { ...content.heroHeadline, fr: e.target.value } })
              }
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#C9AD7E]">النص الفرعي (AR)</label>
            <textarea
              rows={3}
              dir="rtl"
              value={content.heroSubheadline.ar}
              onChange={(e) =>
                setContent({ ...content, heroSubheadline: { ...content.heroSubheadline, ar: e.target.value } })
              }
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#C9AD7E]">Sous-titre Hero (FR)</label>
            <textarea
              rows={3}
              dir="ltr"
              value={content.heroSubheadline.fr}
              onChange={(e) =>
                setContent({ ...content, heroSubheadline: { ...content.heroSubheadline, fr: e.target.value } })
              }
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#C9AD7E]">{isAr ? 'الهاتف' : 'Téléphone'}</label>
            <input
              dir="ltr"
              value={content.phone}
              onChange={(e) => setContent({ ...content, phone: e.target.value })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm text-[#FCF9F4]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#C9AD7E]">{isAr ? 'ساعات العمل' : 'Horaires'}</label>
            <input
              dir="ltr"
              value={content.workingHours.fr}
              onChange={(e) =>
                setContent({
                  ...content,
                  workingHours: { fr: e.target.value, ar: e.target.value },
                })
              }
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm text-[#FCF9F4]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#C9AD7E]">العنوان (AR)</label>
            <input
              dir="rtl"
              value={content.address.ar}
              onChange={(e) => setContent({ ...content, address: { ...content.address, ar: e.target.value } })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#C9AD7E]">Adresse (FR)</label>
            <input
              dir="ltr"
              value={content.address.fr}
              onChange={(e) => setContent({ ...content, address: { ...content.address, fr: e.target.value } })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs text-[#C9AD7E]">
              {isAr ? 'أوقات الحجز المتاحة (مفصولة بفاصلة)' : 'Créneaux de réservation (séparés par virgule)'}
            </label>
            <input
              dir="ltr"
              value={content.workingSlots.join(', ')}
              onChange={(e) =>
                setContent({
                  ...content,
                  workingSlots: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter((s) => /^\d{2}:\d{2}$/.test(s)),
                })
              }
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-xs text-[#FCF9F4]"
            />
          </div>
        </div>
      </form>

      {/* Testimonials Management (DEMO) */}
      <div className="space-y-4 border border-[#C9AD7E]/20 bg-[#1B1E17] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-medium text-[#FCF9F4]">
              {isAr ? 'شهادات المرضى (تجريبي)' : 'Témoignages (DÉMO)'}
            </h2>
            <p className="text-xs text-[#B9B3A4]">
              {isAr ? 'جميع الشهادات المعروضة تحمل شارة تجريبي بوضوح.' : 'Tous les avis sont signalés DÉMO.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleAddTestimonial} className="grid gap-3 border border-[#F6F2EA]/10 bg-[#141512] p-4 sm:grid-cols-2">
          <input
            required
            placeholder={isAr ? 'اسم المريض' : 'Nom'}
            value={testForm.authorName}
            onChange={(e) => setTestForm({ ...testForm, authorName: e.target.value })}
            className="border border-[#F6F2EA]/15 bg-[#1B1E17] px-3 py-2 text-xs text-[#FCF9F4]"
          />
          <input
            dir="rtl"
            placeholder={isAr ? 'نوع العلاج (AR)' : 'Soin (AR)'}
            value={testForm.treatmentAr}
            onChange={(e) => setTestForm({ ...testForm, treatmentAr: e.target.value })}
            className="border border-[#F6F2EA]/15 bg-[#1B1E17] px-3 py-2 text-xs text-[#FCF9F4]"
          />
          <textarea
            required
            rows={2}
            dir="rtl"
            placeholder={isAr ? 'نص الشهادة (AR)' : 'Texte (AR)'}
            value={testForm.quoteAr}
            onChange={(e) => setTestForm({ ...testForm, quoteAr: e.target.value })}
            className="border border-[#F6F2EA]/15 bg-[#1B1E17] px-3 py-2 text-xs text-[#FCF9F4]"
          />
          <textarea
            rows={2}
            dir="ltr"
            placeholder="Texte (FR — optionnel)"
            value={testForm.quoteFr}
            onChange={(e) => setTestForm({ ...testForm, quoteFr: e.target.value })}
            className="border border-[#F6F2EA]/15 bg-[#1B1E17] px-3 py-2 text-xs text-[#FCF9F4]"
          />
          <div className="flex items-center justify-between sm:col-span-2">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setTestForm({ ...testForm, rating: r })}
                  className={r <= testForm.rating ? 'text-[#E2CB9E]' : 'text-[#5E5D55]'}
                >
                  <Star className="h-4 w-4 fill-current" />
                </button>
              ))}
            </div>
            <button type="submit" className="bg-[#C9AD7E] px-4 py-2 text-xs font-semibold text-[#141512]">
              {isAr ? 'إضافة شهادة' : 'Ajouter'}
            </button>
          </div>
        </form>

        <div className="divide-y divide-[#F6F2EA]/8">
          {data.testimonials.map((t) => (
            <div key={t.id} className="flex items-start justify-between gap-4 py-3 text-xs">
              <div>
                <p className="font-semibold text-[#FCF9F4]">
                  {t.authorName} · <span className="text-[#C9AD7E]">{t.treatment[lang]}</span>
                </p>
                <p className="mt-1 text-[#B9B3A4]">{t.quote[lang]}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    await api.updateTestimonial(t.id, { published: !t.published });
                    await onRefresh();
                  }}
                  className="border border-[#F6F2EA]/15 p-1.5 text-[#DFD2C0]"
                >
                  {t.published ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.deleteTestimonial(t.id);
                    await onRefresh();
                    notify(isAr ? 'تم حذف الشهادة.' : 'Témoignage supprimé.');
                  }}
                  className="p-1.5 text-[#E5988E] hover:bg-[#3B1E1B]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminNotifications({ data, lang, onRefresh, notify }: SectionProps) {
  const isAr = lang === 'ar';
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#C9AD7E]/15 pb-5">
        <div>
          <p className="text-xs font-medium text-[#C9AD7E]">
            {isAr ? 'متابعة الحجوزات والمدفوعات والمصاريف' : 'Alertes réservations & finances'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-[#FCF9F4]">
            {isAr ? 'الإشعارات' : 'Notifications'}
          </h1>
        </div>
        <button
          type="button"
          onClick={async () => {
            await api.markAllNotificationsRead();
            await onRefresh();
            notify(isAr ? 'تم تحديد جميع الإشعارات كمقروءة.' : 'Toutes les notifications lues.');
          }}
          className="inline-flex items-center gap-2 border border-[#C9AD7E]/40 bg-[#1D2019] px-4 py-2 text-xs font-medium text-[#E2CB9E] hover:bg-[#C9AD7E]/15"
        >
          <CheckCheck className="h-4 w-4" />
          {isAr ? 'تحديد الكل كمقروء' : 'Tout marquer lu'}
        </button>
      </div>
      <div className="divide-y divide-[#F6F2EA]/8 border border-[#C9AD7E]/20 bg-[#1B1E17]">
        {data.notifications.length === 0 ? (
          <p className="p-10 text-center text-xs text-[#B9B3A4]">
            {isAr ? 'لا توجد إشعارات حالياً.' : 'Aucune notification.'}
          </p>
        ) : (
          data.notifications.map((n) => (
            <div
              key={n.id}
              className={`flex items-start justify-between gap-4 p-4 ${
                n.read ? 'opacity-65' : 'bg-[#22251D] border-s-2 border-[#E2CB9E]'
              }`}
            >
              <div>
                <p className="text-sm font-medium text-[#FCF9F4]">{n.title[lang]}</p>
                <p className="mt-1 text-xs text-[#B9B3A4]">{n.message[lang]}</p>
                <p className="mt-1 font-mono-num text-[11px] text-[#C9AD7E]">
                  {n.createdAt.slice(0, 16).replace('T', ' ')}
                </p>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={async () => {
                    await api.markNotificationRead(n.id);
                    await onRefresh();
                  }}
                  className="shrink-0 text-xs text-[#E2CB9E] underline"
                >
                  {isAr ? 'تمت القراءة' : 'Marquer lu'}
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminSettings({ lang, notify }: { lang: Lang; notify: (msg: string) => void }) {
  const isAr = lang === 'ar';
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      notify(isAr ? 'تم تحديث كلمة مرور الإدارة بنجاح.' : 'Mot de passe mis à jour.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر التحديث' : 'Erreur');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#C9AD7E]/15 pb-5">
        <p className="text-xs font-medium text-[#C9AD7E]">
          {isAr ? 'الأمان، حماية الحساب، والنسخ الاحتياطي' : 'Sécurité & sauvegarde'}
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium text-[#FCF9F4]">
          {isAr ? 'الإعدادات' : 'Paramètres'}
        </h1>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={handlePasswordChange} className="space-y-4 border border-[#C9AD7E]/20 bg-[#1B1E17] p-6">
          <h2 className="text-sm font-semibold text-[#FCF9F4]">
            {isAr ? 'تغيير كلمة مرور الطبيبة' : 'Modifier le mot de passe administrateur'}
          </h2>
          {error && (
            <p className="border border-[#D67B6E]/50 bg-[#3B1E1B] p-2.5 text-xs text-[#FBD5D0]">
              {error}
            </p>
          )}
          <input
            type="password"
            required
            placeholder={isAr ? 'كلمة المرور الحالية' : 'Mot de passe actuel'}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2.5 text-sm text-[#FCF9F4]"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder={isAr ? 'كلمة المرور الجديدة (6 أحرف على الأقل)' : 'Nouveau mot de passe (6+ car.)'}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2.5 text-sm text-[#FCF9F4]"
          />
          <button type="submit" className="bg-[#C9AD7E] px-5 py-2.5 text-xs font-semibold text-[#141512]">
            {isAr ? 'تحديث كلمة المرور' : 'Mettre à jour'}
          </button>
        </form>

        <div className="flex flex-col justify-between border border-[#C9AD7E]/20 bg-[#1B1E17] p-6">
          <div>
            <h2 className="text-sm font-semibold text-[#FCF9F4]">
              {isAr ? 'النسخ الاحتياطي لبيانات العيادة' : 'Exportation & sauvegarde JSON'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#B9B3A4]">
              {isAr
                ? 'حمّلي نسخة كاملة من المواعيد، ملفات المرضى، المدفوعات، المصاريف، المعرض وإعدادات الموقع (بدون كلمات المرور).'
                : 'Téléchargez une archive complète des rendez-vous, dossiers patients, paiements, dépenses, services et galerie (sans identifiants).'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              api
                .exportBackup()
                .then(() =>
                  notify(isAr ? 'تم تحميل النسخة الاحتياطية بنجاح.' : 'Sauvegarde téléchargée.')
                )
            }
            className="mt-6 inline-flex w-fit items-center gap-2 border border-[#C9AD7E]/40 px-5 py-2.5 text-xs font-medium text-[#E2CB9E] hover:bg-[#C9AD7E]/15"
          >
            <Download className="h-4 w-4" />
            {isAr ? 'تحميل النسخة الاحتياطية (JSON)' : 'Télécharger le backup JSON'}
          </button>
        </div>
      </div>
    </div>
  );
}
