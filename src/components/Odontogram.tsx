import { useMemo, useState } from 'react';
import { Plus, Trash2, CheckCircle2, Clock } from 'lucide-react';
import type { Lang, ToothCondition, ToothRecord, TreatmentRecord, TreatmentStatus } from '../types';
import { formatDzd, getToothName, TOOTH_CONDITIONS } from '../i18n';

interface OdontogramProps {
  odontogram: Record<string, ToothRecord>;
  treatments: TreatmentRecord[];
  lang: Lang;
  onUpdateTooth: (toothNumber: number, condition: ToothCondition, notes: string) => Promise<void>;
  onAddTreatment?: (payload: {
    toothNumber: number;
    title: string;
    status: TreatmentStatus;
    progress: number;
    costDzd: number;
    notes: string;
    date: string;
  }) => Promise<void>;
  onUpdateTreatment?: (
    trId: string,
    payload: { status?: TreatmentStatus; progress?: number }
  ) => Promise<void>;
  onDeleteTreatment?: (trId: string) => Promise<void>;
}

const CONDITION_KEYS: ToothCondition[] = [
  'healthy',
  'caries',
  'filled',
  'crown',
  'root_canal',
  'missing',
  'implant',
  'extraction_planned',
];

interface ArchToothSpec {
  number: number;
  cx: number;
  cy: number;
  angle: number; // rotation deg
  rx: number; // occlusal width half
  ry: number; // occlusal depth half
  kind: 'incisor' | 'canine' | 'premolar' | 'molar';
  labelX: number;
  labelY: number;
  isUpper: boolean;
}

/**
 * Generates mathematically smooth anatomical positions along upper & lower parabolic dental arches.
 */
function buildArchLayout(): ArchToothSpec[] {
  const teeth: ArchToothSpec[] = [];

  const upperLeftToRight = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
  const lowerLeftToRight = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

  const getSize = (num: number): { rx: number; ry: number; kind: ArchToothSpec['kind'] } => {
    const u = num % 10;
    if (u === 1) return { rx: 16.5, ry: 12.5, kind: 'incisor' };
    if (u === 2) return { rx: 14, ry: 11.5, kind: 'incisor' };
    if (u === 3) return { rx: 15, ry: 13.5, kind: 'canine' };
    if (u === 4 || u === 5) return { rx: 16.5, ry: 15.5, kind: 'premolar' };
    if (u === 6) return { rx: 22, ry: 19.5, kind: 'molar' };
    if (u === 7) return { rx: 20.5, ry: 18.5, kind: 'molar' };
    return { rx: 18.5, ry: 17, kind: 'molar' };
  };

  // Parameterize an open clinical arch curve: center (320, 260)
  const buildHalf = (list: number[], isUpper: boolean) => {
    const rxArch = isUpper ? 210 : 196;
    const ryArch = isUpper ? 174 : 162;
    const baseY = isUpper ? 248 : 302;
    const count = list.length;

    // Angles span from left posterior to right posterior
    for (let i = 0; i < count; i++) {
      const num = list[i];
      const frac = i / (count - 1); // 0..1
      // Keep gentle gap at midline between central incisors
      const adjusted = frac < 0.5 ? frac * 0.96 : 0.04 + frac * 0.96;
      const theta = isUpper
        ? Math.PI * (0.94 - adjusted * 0.88) // PI -> 0
        : Math.PI * (1.06 + adjusted * 0.88); // PI -> 2PI

      const cx = 320 + Math.cos(theta) * rxArch;
      const cy = baseY - Math.sin(theta) * ryArch;

      // Normal vector pointing outward from arch center
      const nx = Math.cos(theta);
      const ny = -Math.sin(theta);

      const angleDeg = (Math.atan2(ny, nx) * 180) / Math.PI + (isUpper ? 90 : -90);
      const size = getSize(num);
      const labelDist = isUpper ? 37 : 37;

      teeth.push({
        number: num,
        cx,
        cy,
        angle: angleDeg,
        rx: size.rx,
        ry: size.ry,
        kind: size.kind,
        labelX: cx + nx * labelDist,
        labelY: cy + ny * labelDist,
        isUpper,
      });
    }
  };

  buildHalf(upperLeftToRight, true);
  buildHalf(lowerLeftToRight, false);
  return teeth;
}

function getToothPath(kind: ArchToothSpec['kind'], rx: number, ry: number): string {
  if (kind === 'incisor') {
    return `M ${-rx} ${-ry * 0.3}
            C ${-rx} ${-ry}, ${rx} ${-ry}, ${rx} ${-ry * 0.3}
            C ${rx * 0.92} ${ry * 0.85}, ${rx * 0.45} ${ry}, 0 ${ry * 0.96}
            C ${-rx * 0.45} ${ry}, ${-rx * 0.92} ${ry * 0.85}, ${-rx} ${-ry * 0.3} Z`;
  }
  if (kind === 'canine') {
    return `M ${-rx} ${-ry * 0.1}
            C ${-rx * 0.95} ${-ry * 0.95}, ${rx * 0.95} ${-ry * 0.95}, ${rx} ${-ry * 0.1}
            C ${rx * 0.85} ${ry * 0.72}, ${rx * 0.35} ${ry * 1.15}, 0 ${ry * 1.12}
            C ${-rx * 0.35} ${ry * 1.15}, ${-rx * 0.85} ${ry * 0.72}, ${-rx} ${-ry * 0.1} Z`;
  }
  if (kind === 'premolar') {
    return `M ${-rx} ${-ry * 0.35}
            C ${-rx * 0.85} ${-ry * 1.05}, ${rx * 0.85} ${-ry * 1.05}, ${rx} ${-ry * 0.35}
            C ${rx * 1.04} ${ry * 0.65}, ${rx * 0.55} ${ry * 1.02}, 0 ${ry * 0.92}
            C ${-rx * 0.55} ${ry * 1.02}, ${-rx * 1.04} ${ry * 0.65}, ${-rx} ${-ry * 0.35} Z`;
  }
  // Molar: broad rounded 4-cusp silhouette
  return `M ${-rx} ${-ry * 0.42}
          C ${-rx * 0.95} ${-ry * 1.05}, ${-rx * 0.18} ${-ry * 1.08}, 0 ${-ry * 0.92}
          C ${rx * 0.18} ${-ry * 1.08}, ${rx * 0.95} ${-ry * 1.05}, ${rx} ${-ry * 0.42}
          C ${rx * 1.06} ${ry * 0.48}, ${rx * 0.9} ${ry * 1.05}, ${rx * 0.15} ${ry * 0.95}
          C 0 ${ry * 0.86}, 0 ${ry * 0.86}, ${-rx * 0.15} ${ry * 0.95}
          C ${-rx * 0.9} ${ry * 1.05}, ${-rx * 1.06} ${ry * 0.48}, ${-rx} ${-ry * 0.42} Z`;
}

export function Odontogram({
  odontogram,
  treatments,
  lang,
  onUpdateTooth,
  onAddTreatment,
  onUpdateTreatment,
  onDeleteTreatment,
}: OdontogramProps) {
  const isAr = lang === 'ar';
  const archTeeth = useMemo(() => buildArchLayout(), []);
  const [selected, setSelected] = useState<number>(11);
  const [hovered, setHovered] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedRecord = odontogram[String(selected)];
  const [condition, setCondition] = useState<ToothCondition>(selectedRecord?.condition || 'healthy');
  const [notes, setNotes] = useState<string>(selectedRecord?.notes || '');

  const [showAddTr, setShowAddTr] = useState(false);
  const [trTitle, setTrTitle] = useState('');
  const [trCost, setTrCost] = useState(4500);
  const [trStatus, setTrStatus] = useState<TreatmentStatus>('planned');
  const [trDate, setTrDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [trNotes, setTrNotes] = useState('');

  const handleSelect = (num: number) => {
    setSelected(num);
    const rec = odontogram[String(num)];
    setCondition(rec?.condition || 'healthy');
    setNotes(rec?.notes || '');
    setShowAddTr(false);
  };

  const handleSaveCondition = async () => {
    setSaving(true);
    try {
      await onUpdateTooth(selected, condition, notes);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTreatment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddTreatment || !trTitle.trim()) return;
    await onAddTreatment({
      toothNumber: selected,
      title: trTitle.trim(),
      status: trStatus,
      progress: trStatus === 'completed' ? 100 : trStatus === 'in_progress' ? 50 : 0,
      costDzd: Number(trCost) || 0,
      notes: trNotes.trim(),
      date: trDate,
    });
    setTrTitle('');
    setTrNotes('');
    setShowAddTr(false);
  };

  const toothHistory = treatments.filter((t) => t.toothNumber === selected);

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      {/* Realistic Open-Jaw Anatomical Human Mouth */}
      <div className="border border-[#C9AD7E]/25 bg-[#191B16] p-4 sm:p-6 xl:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#DFD2C0]">
          <span className="font-medium text-[#E2CB9E]">
            {isAr ? 'مخطط الفم البشري الكامل (نظام FDI)' : 'Arcade dentaire anatomique complète (FDI)'}
          </span>
          <span className="font-mono-num text-[11px] text-[#B9B3A4]">
            {hovered ? `#${hovered} · ${getToothName(hovered, lang)}` : isAr ? 'انقر على أي سن للتفاصيل' : 'Cliquez sur une dent'}
          </span>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-[#C9AD7E]/20 bg-[#121310]" dir="ltr">
          <svg
            viewBox="0 0 640 550"
            className="mx-auto h-auto w-full max-w-[660px] select-none touch-manipulation"
            role="img"
            aria-label={isAr ? 'المخطط السني الكامل للفك العلوي والسفلي' : 'Odontogramme anatomique complet'}
          >
            <defs>
              {/* Soft Oral Cavity Depth Backdrop */}
              <radialGradient id="oralCavity" cx="50%" cy="50%" r="52%">
                <stop offset="0%" stopColor="#1B1012" />
                <stop offset="60%" stopColor="#35191F" />
                <stop offset="100%" stopColor="#1D1215" />
              </radialGradient>

              {/* Realistic Layered Gingiva (Gum Tissue) Gradients */}
              <radialGradient id="gumUpper" cx="50%" cy="80%" r="65%">
                <stop offset="0%" stopColor="#B86B74" />
                <stop offset="55%" stopColor="#CE828A" />
                <stop offset="100%" stopColor="#8E4750" />
              </radialGradient>
              <radialGradient id="gumLower" cx="50%" cy="20%" r="65%">
                <stop offset="0%" stopColor="#B4656E" />
                <stop offset="55%" stopColor="#C97B83" />
                <stop offset="100%" stopColor="#87424B" />
              </radialGradient>

              {/* Soft Palate Rugae */}
              <radialGradient id="palateGrad" cx="50%" cy="40%" r="55%">
                <stop offset="0%" stopColor="#6D3139" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#3E1920" stopOpacity="0.95" />
              </radialGradient>

              {/* Per-condition 3D Enamel Shading Gradients */}
              {CONDITION_KEYS.map((key) => {
                const c = TOOTH_CONDITIONS[key];
                return (
                  <radialGradient key={key} id={`toothGrad-${key}`} cx="38%" cy="32%" r="72%">
                    <stop offset="0%" stopColor={c.fill} />
                    <stop offset="100%" stopColor={c.fillEnd} />
                  </radialGradient>
                );
              })}

              <filter id="goldHalo" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Inner mouth dark frame */}
            <rect x="0" y="0" width="640" height="550" fill="url(#oralCavity)" />

            {/* Subtle upper & lower lip border shadows */}
            <ellipse cx="320" cy="275" rx="285" ry="255" fill="none" stroke="#4D232A" strokeWidth="10" opacity="0.55" />

            {/* Upper Horseshoe Gingiva / Maxilla */}
            <path
              d="M 86 248 C 86 68, 554 68, 554 248 L 496 248 C 496 130, 144 130, 144 248 Z"
              fill="url(#gumUpper)"
              stroke="#6F343C"
              strokeWidth="2"
            />
            {/* Palate inside upper arch */}
            <path
              d="M 144 248 C 144 130, 496 130, 496 248 Z"
              fill="url(#palateGrad)"
              opacity="0.72"
            />
            {/* Palatal subtle rugae lines */}
            <path d="M 275 170 Q 320 156 365 170" fill="none" stroke="#9B555E" strokeWidth="2" opacity="0.35" strokeLinecap="round" />
            <path d="M 262 192 Q 320 176 378 192" fill="none" stroke="#9B555E" strokeWidth="2" opacity="0.3" strokeLinecap="round" />
            <path d="M 274 214 Q 320 202 366 214" fill="none" stroke="#9B555E" strokeWidth="1.6" opacity="0.25" strokeLinecap="round" />

            {/* Lower Horseshoe Gingiva / Mandible */}
            <path
              d="M 98 302 C 98 478, 542 478, 542 302 L 486 302 C 486 418, 154 418, 154 302 Z"
              fill="url(#gumLower)"
              stroke="#6B3139"
              strokeWidth="2"
            />
            {/* Tongue silhouette inside lower arch */}
            <path
              d="M 205 305 Q 320 282 435 305 C 440 385, 200 385, 205 305 Z"
              fill="#9B4D57"
              opacity="0.48"
            />
            <line x1="320" y1="305" x2="320" y2="365" stroke="#6E3039" strokeWidth="1.8" opacity="0.4" />

            {/* Midline dashed reference */}
            <line x1="320" y1="42" x2="320" y2="508" stroke="#E2CB9E" strokeWidth="1" strokeDasharray="3 5" opacity="0.28" />

            {/* Arch labels */}
            <text x="320" y="25" textAnchor="middle" fill="#E2CB9E" fontSize="11" fontWeight="600" opacity="0.85">
              {isAr ? 'الفك العلوي · MAXILLA' : 'ARCADE SUPÉRIEURE · MAXILLAIRE'}
            </text>
            <text x="320" y="534" textAnchor="middle" fill="#E2CB9E" fontSize="11" fontWeight="600" opacity="0.85">
              {isAr ? 'الفك السفلي · MANDIBLE' : 'ARCADE INFÉRIEURE · MANDIBULE'}
            </text>
            <text x="34" y="279" textAnchor="middle" fill="#C9AD7E" fontSize="11" opacity="0.7">
              {isAr ? 'يمين' : 'D'}
            </text>
            <text x="606" y="279" textAnchor="middle" fill="#C9AD7E" fontSize="11" opacity="0.7">
              {isAr ? 'يسار' : 'G'}
            </text>

            {/* 32 Anatomically Sculpted Teeth */}
            {archTeeth.map((tooth) => {
              const rec = odontogram[String(tooth.number)];
              const cond: ToothCondition = rec?.condition || 'healthy';
              const meta = TOOTH_CONDITIONS[cond];
              const isSelected = selected === tooth.number;
              const isHover = hovered === tooth.number;
              const pathD = getToothPath(tooth.kind, tooth.rx, tooth.ry);

              return (
                <g
                  key={tooth.number}
                  className="cursor-pointer"
                  onClick={() => handleSelect(tooth.number)}
                  onMouseEnter={() => setHovered(tooth.number)}
                  onMouseLeave={() => setHovered(null)}
                  role="button"
                  tabIndex={0}
                  aria-label={`#${tooth.number} ${getToothName(tooth.number, lang)} — ${meta[lang]}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelect(tooth.number);
                    }
                  }}
                >
                  <g
                    transform={`translate(${tooth.cx}, ${tooth.cy}) rotate(${tooth.angle}) scale(${
                      isSelected ? 1.13 : isHover ? 1.07 : 1
                    })`}
                  >
                    {/* Soft enamel contact shadow */}
                    <path
                      d={pathD}
                      fill="#230E12"
                      opacity="0.45"
                      transform="translate(0, 2.2)"
                    />

                    {/* Main sculpted tooth crown */}
                    <path
                      d={pathD}
                      fill={`url(#toothGrad-${cond})`}
                      stroke={isSelected ? '#F1DFB6' : meta.stroke}
                      strokeWidth={isSelected ? 2.6 : 1.5}
                      strokeDasharray={cond === 'missing' ? '3 2.5' : undefined}
                      opacity={cond === 'missing' ? 0.45 : 1}
                      filter={isSelected ? 'url(#goldHalo)' : undefined}
                    />

                    {/* Anatomical occlusal grooves for molars & premolars */}
                    {cond !== 'missing' && tooth.kind === 'molar' && (
                      <g stroke={meta.stroke} strokeWidth="0.9" opacity="0.4" fill="none">
                        <path d={`M ${-tooth.rx * 0.52} 0 Q 0 ${tooth.ry * 0.14} ${tooth.rx * 0.52} 0`} />
                        <path d={`M 0 ${-tooth.ry * 0.48} L 0 ${tooth.ry * 0.48}`} />
                      </g>
                    )}
                    {cond !== 'missing' && tooth.kind === 'premolar' && (
                      <line
                        x1={-tooth.rx * 0.45}
                        y1={0}
                        x2={tooth.rx * 0.45}
                        y2={0}
                        stroke={meta.stroke}
                        strokeWidth="0.9"
                        opacity="0.4"
                      />
                    )}
                    {cond !== 'missing' && (tooth.kind === 'incisor' || tooth.kind === 'canine') && (
                      <ellipse
                        cx="0"
                        cy={-tooth.ry * 0.28}
                        rx={tooth.rx * 0.45}
                        ry={tooth.ry * 0.18}
                        fill="#FFFFFF"
                        opacity="0.38"
                      />
                    )}

                    {/* Clinical status markers */}
                    {cond === 'caries' && (
                      <circle cx="0" cy="0" r={tooth.rx * 0.34} fill="#8C1E14" opacity="0.9" />
                    )}
                    {cond === 'filled' && (
                      <rect
                        x={-tooth.rx * 0.38}
                        y={-tooth.ry * 0.28}
                        width={tooth.rx * 0.76}
                        height={tooth.ry * 0.56}
                        rx="3"
                        fill="#1E4B80"
                        opacity="0.72"
                      />
                    )}
                    {cond === 'root_canal' && (
                      <g>
                        <circle cx="0" cy="0" r={tooth.rx * 0.28} fill="#64327A" />
                        <circle cx="0" cy="0" r={tooth.rx * 0.12} fill="#F1DDF8" />
                      </g>
                    )}
                    {cond === 'implant' && (
                      <g stroke="#1C4F32" strokeWidth="1.6" fill="none">
                        <circle cx="0" cy="0" r={tooth.rx * 0.36} />
                        <circle cx="0" cy="0" r={tooth.rx * 0.16} fill="#1C4F32" />
                      </g>
                    )}
                    {cond === 'extraction_planned' && (
                      <g stroke="#8C4107" strokeWidth="2.5" strokeLinecap="round">
                        <line x1={-7} y1={-7} x2={7} y2={7} />
                        <line x1={7} y1={-7} x2={-7} y2={7} />
                      </g>
                    )}
                  </g>

                  {/* FDI Tooth Number Badge */}
                  <text
                    x={tooth.labelX}
                    y={tooth.labelY + 3.5}
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight={isSelected ? '700' : '500'}
                    fill={isSelected ? '#F1DFB6' : '#C9C2B2'}
                  >
                    {tooth.number}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Interactive Condition Legend */}
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-[#DFD2C0]">
          {CONDITION_KEYS.map((key) => {
            const item = TOOTH_CONDITIONS[key];
            return (
              <span key={key} className="flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full border"
                  style={{ backgroundColor: item.badge, borderColor: item.stroke }}
                />
                <span>{item[lang]}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Rich Tooth Treatment & History Panel */}
      <div className="space-y-4 xl:col-span-5">
        <div className="border border-[#C9AD7E]/25 bg-[#1D2019] p-5 text-[#F6F2EA]">
          <div className="flex items-start justify-between gap-3 border-b border-[#F6F2EA]/10 pb-4">
            <div>
              <p className="font-mono-num text-xs text-[#C9AD7E]">
                {isAr ? `السن رقم #${selected}` : `Dent FDI #${selected}`}
              </p>
              <h3 className="mt-1 font-display text-2xl font-medium text-[#FCF9F4]">
                {getToothName(selected, lang)}
              </h3>
              <p className="mt-1 text-xs text-[#DFD2C0]/80">
                {isAr ? 'الحالة الحالية:' : 'État actuel :'}{' '}
                <strong className="text-[#E2CB9E]">
                  {TOOTH_CONDITIONS[odontogram[String(selected)]?.condition || 'healthy'][lang]}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveCondition}
              disabled={saving}
              className="bg-[#C9AD7E] px-4 py-2 text-xs font-semibold text-[#141512] transition-colors hover:bg-[#E2CB9E] disabled:opacity-50 whitespace-nowrap"
            >
              {saving ? '...' : isAr ? 'حفظ الحالة' : 'Enregistrer'}
            </button>
          </div>

          {/* Condition picker */}
          <div className="mt-4">
            <label className="mb-2 block text-xs text-[#DFD2C0]/80">
              {isAr ? 'تحديث الحالة السريرية للسن' : 'Mettre à jour la condition'}
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {CONDITION_KEYS.map((key) => {
                const active = condition === key;
                const meta = TOOTH_CONDITIONS[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCondition(key)}
                    className={`flex items-center gap-2 border px-3 py-2 text-start text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#C9AD7E] bg-[#33372C] text-[#FCF9F4]'
                        : 'border-[#F6F2EA]/12 bg-[#161813] text-[#DFD2C0] hover:border-[#C9AD7E]/45'
                    }`}
                  >
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: meta.badge }}
                    />
                    <span className="truncate">{meta[lang]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clinical notes */}
          <div className="mt-4">
            <label className="mb-1.5 block text-xs text-[#DFD2C0]/80">
              {isAr ? 'ملاحظات الطبيبة على هذا السن' : 'Notes cliniques'}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                isAr
                  ? 'درجة اللون، التشخيص، توصيات الجلسة القادمة...'
                  : 'Teinte, diagnostic, recommandations...'
              }
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
            />
          </div>
        </div>

        {/* Linked Treatment History for Selected Tooth */}
        <div className="border border-[#C9AD7E]/25 bg-[#1D2019] p-5 text-[#F6F2EA]">
          <div className="flex items-center justify-between border-b border-[#F6F2EA]/10 pb-3">
            <h4 className="text-sm font-semibold text-[#FCF9F4]">
              {isAr ? `سجل علاجات السن #${selected}` : `Historique dent #${selected}`}
            </h4>
            {onAddTreatment && (
              <button
                type="button"
                onClick={() => setShowAddTr((v) => !v)}
                className="inline-flex items-center gap-1 border border-[#C9AD7E]/40 px-2.5 py-1 text-[11px] font-medium text-[#E2CB9E] hover:bg-[#C9AD7E]/15"
              >
                <Plus className="h-3 w-3" />
                {isAr ? 'إضافة علاج' : 'Ajouter'}
              </button>
            )}
          </div>

          {showAddTr && onAddTreatment && (
            <form onSubmit={handleCreateTreatment} className="mt-3 space-y-2.5 border border-[#C9AD7E]/20 bg-[#141512] p-3.5">
              <input
                required
                placeholder={isAr ? 'اسم العلاج (مثال: حشوة تجميلية)' : 'Intitulé du soin'}
                value={trTitle}
                onChange={(e) => setTrTitle(e.target.value)}
                className="w-full border border-[#F6F2EA]/15 bg-[#1B1D18] px-3 py-2 text-xs text-[#FCF9F4]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  value={trCost}
                  onChange={(e) => setTrCost(Number(e.target.value))}
                  placeholder="DZD"
                  className="border border-[#F6F2EA]/15 bg-[#1B1D18] px-3 py-2 font-mono-num text-xs text-[#FCF9F4]"
                />
                <input
                  type="date"
                  dir="ltr"
                  value={trDate}
                  onChange={(e) => setTrDate(e.target.value)}
                  className="border border-[#F6F2EA]/15 bg-[#1B1D18] px-3 py-2 text-xs text-[#FCF9F4]"
                />
              </div>
              <select
                value={trStatus}
                onChange={(e) => setTrStatus(e.target.value as TreatmentStatus)}
                className="w-full border border-[#F6F2EA]/15 bg-[#1B1D18] px-3 py-2 text-xs text-[#FCF9F4]"
              >
                <option value="planned">{isAr ? 'علاج مبرمج' : 'Planifié'}</option>
                <option value="in_progress">{isAr ? 'قيد التنفيذ' : 'En cours'}</option>
                <option value="completed">{isAr ? 'مكتمل' : 'Terminé'}</option>
              </select>
              <button
                type="submit"
                className="w-full bg-[#C9AD7E] py-2 text-xs font-semibold text-[#141512]"
              >
                {isAr ? 'حفظ العلاج في الملف' : 'Ajouter au dossier'}
              </button>
            </form>
          )}

          <div className="mt-3 space-y-2">
            {toothHistory.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#B9B3A4]">
                {isAr
                  ? 'لا توجد علاجات مسجلة لهذا السن بعد.'
                  : 'Aucun traitement enregistré sur cette dent.'}
              </p>
            ) : (
              toothHistory.map((tr) => (
                <div
                  key={tr.id}
                  className="flex flex-wrap items-center justify-between gap-2 border border-[#F6F2EA]/10 bg-[#141512] p-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-[#FCF9F4]">{tr.title}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-mono-num text-[11px] text-[#B9B3A4]">
                      {tr.status === 'completed' ? (
                        <CheckCircle2 className="h-3 w-3 text-[#6DAA82]" />
                      ) : (
                        <Clock className="h-3 w-3 text-[#E2CB9E]" />
                      )}
                      {tr.date} · {formatDzd(tr.costDzd, lang)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {onUpdateTreatment && (
                      <select
                        value={tr.status}
                        onChange={(e) => {
                          const next = e.target.value as TreatmentStatus;
                          onUpdateTreatment(tr.id, {
                            status: next,
                            progress: next === 'completed' ? 100 : next === 'in_progress' ? 50 : 0,
                          });
                        }}
                        className="border border-[#F6F2EA]/15 bg-[#1B1D18] px-2 py-1 text-[11px] text-[#FCF9F4]"
                      >
                        <option value="planned">{isAr ? 'مبرمج' : 'Planifié'}</option>
                        <option value="in_progress">{isAr ? 'جاري' : 'En cours'}</option>
                        <option value="completed">{isAr ? 'مكتمل' : 'Terminé'}</option>
                      </select>
                    )}
                    {onDeleteTreatment && (
                      <button
                        type="button"
                        onClick={() => onDeleteTreatment(tr.id)}
                        className="p-1 text-[#E5988E] hover:bg-[#3B1E1B]"
                        aria-label="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
