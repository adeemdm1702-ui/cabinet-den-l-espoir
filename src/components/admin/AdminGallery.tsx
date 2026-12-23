import { useState } from 'react';
import { Eye, EyeOff, Trash2, Upload, Plus, Edit3 } from 'lucide-react';
import type { AdminStateResponse } from '../../api';
import { api } from '../../api';
import type { GalleryCase, GalleryCategory, Lang } from '../../types';
import { GALLERY_CATEGORIES } from '../../i18n';
import { BeforeAfterSlider } from '../BeforeAfterSlider';

interface AdminGalleryProps {
  data: AdminStateResponse;
  lang: Lang;
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

export function AdminGallery({ data, lang, onRefresh, notify }: AdminGalleryProps) {
  const isAr = lang === 'ar';
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GalleryCase | null>(null);
  const [uploadingBefore, setUploadingBefore] = useState(false);
  const [uploadingAfter, setUploadingAfter] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    titleAr: '',
    titleFr: '',
    descAr: '',
    descFr: '',
    category: 'esthetique' as GalleryCategory,
    isPair: true,
    beforeImage: '',
    afterImage: '',
    published: true,
  });

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: 'before' | 'after'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (slot === 'before') setUploadingBefore(true);
    else setUploadingAfter(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Lecture impossible'));
        reader.readAsDataURL(file);
      });
      const res = await api.uploadImage(dataUrl);
      if (slot === 'before') {
        setForm((prev) => ({
          ...prev,
          beforeImage: res.url,
          afterImage: prev.isPair ? prev.afterImage : res.url,
        }));
      } else {
        setForm((prev) => ({ ...prev, afterImage: res.url }));
      }
      notify(isAr ? 'تم رفع الصورة الحقيقية بنجاح.' : 'Image téléversée avec succès.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر رفع الصورة' : 'Erreur upload');
    } finally {
      if (slot === 'before') setUploadingBefore(false);
      else setUploadingAfter(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.beforeImage || (form.isPair && !form.afterImage)) {
      setError(
        isAr
          ? 'يرجى رفع صورة قبل وصورة بعد الحقيقيتين أولاً.'
          : 'Veuillez téléverser les photographies Avant et Après.'
      );
      return;
    }
    try {
      await api.createGalleryCase({
        title: {
          ar: form.titleAr || form.titleFr,
          fr: form.titleFr || form.titleAr,
        },
        description: {
          ar: form.descAr || form.descFr,
          fr: form.descFr || form.descAr,
        },
        category: form.category,
        beforeImage: form.beforeImage,
        afterImage: form.isPair ? form.afterImage : form.beforeImage,
        isPair: form.isPair,
        published: form.published,
        privacyNote: {
          ar: 'صورة سريرية حقيقية مقصوصة لحماية خصوصية المريض.',
          fr: 'Photographie clinique réelle recadrée pour préserver l’anonymat du patient.',
        },
      });
      setFormOpen(false);
      setForm({
        titleAr: '',
        titleFr: '',
        descAr: '',
        descFr: '',
        category: 'esthetique',
        isPair: true,
        beforeImage: '',
        afterImage: '',
        published: true,
      });
      await onRefresh();
      notify(isAr ? 'تمت إضافة الحالة إلى المعرض العام.' : 'Cas clinique ajouté à la galerie.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذرت الإضافة' : 'Erreur');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await api.updateGalleryCase(editing.id, {
      title: editing.title,
      description: editing.description,
      category: editing.category,
      published: editing.published,
    });
    setEditing(null);
    await onRefresh();
    notify(isAr ? 'تم تحديث بيانات الحالة.' : 'Cas mis à jour.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#C9AD7E]/15 pb-5">
        <div>
          <p className="text-xs font-medium text-[#C9AD7E]">
            {isAr
              ? 'إدارة الحالات السريرية الحقيقية فقط (قبل وبعد)'
              : 'Gestion des photographies cliniques réelles Avant / Après'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-[#FCF9F4]">
            {isAr ? 'معرض قبل وبعد' : 'Galerie Avant & Après'}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen((v) => !v)}
          className="inline-flex items-center gap-2 bg-gradient-to-l from-[#C9AD7E] to-[#E2CB9E] px-5 py-2.5 text-xs font-semibold text-[#141512] hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          {isAr ? 'إضافة حالة سريرية' : 'Ajouter un cas'}
        </button>
      </div>

      {error && (
        <div className="border border-[#D67B6E]/60 bg-[#3B1E1B] p-3 text-xs text-[#FBD5D0]">
          {error}
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 border border-[#C9AD7E]/30 bg-[#1B1E17] p-6"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              dir="rtl"
              placeholder="العنوان (بالعربية)"
              value={form.titleAr}
              onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
              className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            />
            <input
              dir="ltr"
              placeholder="Titre (Français)"
              value={form.titleFr}
              onChange={(e) => setForm({ ...form, titleFr: e.target.value })}
              className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            />
            <textarea
              rows={2}
              dir="rtl"
              placeholder="الوصف السريري (بالعربية)"
              value={form.descAr}
              onChange={(e) => setForm({ ...form, descAr: e.target.value })}
              className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4]"
            />
            <textarea
              rows={2}
              dir="ltr"
              placeholder="Description clinique (Français)"
              value={form.descFr}
              onChange={(e) => setForm({ ...form, descFr: e.target.value })}
              className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4]"
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as GalleryCategory })}
              className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4]"
            >
              {(['esthetique', 'prothese', 'blanchiment', 'chirurgie'] as const).map((cat) => (
                <option key={cat} value={cat}>
                  {GALLERY_CATEGORIES[cat][lang]}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-xs text-[#DFD2C0]">
              <input
                type="checkbox"
                checked={form.isPair}
                onChange={(e) => setForm({ ...form, isPair: e.target.checked })}
                className="accent-[#C9AD7E]"
              />
              {isAr ? 'حالة مقارنة مزدوجة (قبل / بعد)' : 'Paire interactive Avant / Après'}
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex cursor-pointer flex-col items-center justify-center border border-dashed border-[#C9AD7E]/50 bg-[#141512] p-5 text-xs text-[#DFD2C0] hover:bg-[#22251D]">
              <Upload className="mb-2 h-5 w-5 text-[#E2CB9E]" />
              <span>
                {uploadingBefore
                  ? '...'
                  : form.beforeImage
                    ? isAr ? 'تم رفع صورة قبل ✓' : 'Image Avant prête ✓'
                    : isAr ? 'رفع صورة قبل (JPEG/PNG/WebP)' : 'Téléverser image AVANT'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleFileUpload(e, 'before')}
              />
            </label>

            {form.isPair && (
              <label className="flex cursor-pointer flex-col items-center justify-center border border-dashed border-[#C9AD7E]/50 bg-[#141512] p-5 text-xs text-[#DFD2C0] hover:bg-[#22251D]">
                <Upload className="mb-2 h-5 w-5 text-[#E2CB9E]" />
                <span>
                  {uploadingAfter
                    ? '...'
                    : form.afterImage
                      ? isAr ? 'تم رفع صورة بعد ✓' : 'Image Après prête ✓'
                      : isAr ? 'رفع صورة بعد (JPEG/PNG/WebP)' : 'Téléverser image APRÈS'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e, 'after')}
                />
              </label>
            )}
          </div>

          {form.beforeImage && (form.afterImage || !form.isPair) && (
            <div className="max-w-lg border border-[#C9AD7E]/30">
              <BeforeAfterSlider
                beforeImage={form.beforeImage}
                afterImage={form.isPair ? form.afterImage : form.beforeImage}
                title={form.titleAr || form.titleFr || 'Aperçu'}
                isPair={form.isPair}
                lang={lang}
                compact
              />
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="border border-[#F6F2EA]/20 px-4 py-2 text-xs text-[#DFD2C0]"
            >
              {isAr ? 'إلغاء' : 'Annuler'}
            </button>
            <button type="submit" className="bg-[#C9AD7E] px-5 py-2 text-xs font-semibold text-[#141512]">
              {isAr ? 'نشر في المعرض' : 'Enregistrer le cas'}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {data.gallery.map((item) => (
          <div key={item.id} className="overflow-hidden border border-[#C9AD7E]/25 bg-[#1B1E17]">
            <BeforeAfterSlider
              beforeImage={item.beforeImage}
              afterImage={item.afterImage}
              title={item.title[lang]}
              isPair={item.isPair}
              lang={lang}
              compact
            />
            <div className="flex items-start justify-between gap-3 p-4">
              <div>
                <p className="text-[11px] text-[#C9AD7E]">
                  {GALLERY_CATEGORIES[item.category][lang]} ·{' '}
                  <span className={item.published ? 'text-[#87C49C]' : 'text-[#E5988E]'}>
                    {item.published ? (isAr ? 'منشور' : 'Publié') : (isAr ? 'مخفي' : 'Masqué')}
                  </span>
                </p>
                <h3 className="mt-1 font-display text-xl font-medium text-[#FCF9F4]">
                  {item.title[lang]}
                </h3>
                <p className="mt-1 text-xs text-[#B9B3A4]">{item.description[lang]}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  title={isAr ? 'تعديل' : 'Modifier'}
                  onClick={() => setEditing({ ...item })}
                  className="border border-[#C9AD7E]/30 p-2 text-[#E2CB9E] hover:bg-[#C9AD7E]/15"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title={item.published ? (isAr ? 'إخفاء' : 'Masquer') : (isAr ? 'نشر' : 'Publier')}
                  onClick={async () => {
                    await api.updateGalleryCase(item.id, { published: !item.published });
                    await onRefresh();
                    notify(isAr ? 'تم تحديث حالة النشر.' : 'Visibilité mise à jour.');
                  }}
                  className="border border-[#F6F2EA]/15 p-2 text-[#DFD2C0] hover:bg-[#252820]"
                >
                  {item.published ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  title={isAr ? 'حذف' : 'Supprimer'}
                  onClick={async () => {
                    await api.deleteGalleryCase(item.id);
                    await onRefresh();
                    notify(isAr ? 'تم حذف الحالة.' : 'Cas supprimé.');
                  }}
                  className="border border-[#D67B6E]/30 p-2 text-[#E5988E] hover:bg-[#3B1E1B]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Edit Gallery Case Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg space-y-3 border border-[#C9AD7E]/35 bg-[#1B1E17] p-6 text-[#F6F2EA]"
          >
            <h3 className="font-display text-2xl font-medium">
              {isAr ? 'تعديل بيانات الحالة' : 'Modifier le cas clinique'}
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
            <textarea
              rows={2}
              dir="rtl"
              value={editing.description.ar}
              onChange={(e) =>
                setEditing({ ...editing, description: { ...editing.description, ar: e.target.value } })
              }
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              dir="ltr"
              value={editing.description.fr}
              onChange={(e) =>
                setEditing({ ...editing, description: { ...editing.description, fr: e.target.value } })
              }
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="border border-[#F6F2EA]/20 px-4 py-2 text-xs text-[#DFD2C0]"
              >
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
