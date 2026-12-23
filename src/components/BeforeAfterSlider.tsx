import { useRef, useState } from 'react';
import { MoveHorizontal, Maximize2 } from 'lucide-react';
import type { Lang } from '../types';
import { UI_TEXT } from '../i18n';

interface BeforeAfterSliderProps {
  beforeImage: string;
  afterImage: string;
  title: string;
  isPair?: boolean;
  lang: Lang;
  onExpand?: () => void;
  compact?: boolean;
}

export function BeforeAfterSlider({
  beforeImage,
  afterImage,
  title,
  isPair = true,
  lang,
  onExpand,
  compact = false,
}: BeforeAfterSliderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);
  const t = UI_TEXT[lang];

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.min(100, Math.max(0, raw)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPair) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !isPair) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPair) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!isPair) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPosition((p) => Math.max(0, p - 4));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPosition((p) => Math.min(100, p + 4));
    }
  };

  return (
    <div
      ref={containerRef}
      role={isPair ? 'slider' : undefined}
      aria-label={isPair ? `${title} — ${t.beforeLabel} / ${t.afterLabel}` : title}
      aria-valuemin={isPair ? 0 : undefined}
      aria-valuemax={isPair ? 100 : undefined}
      aria-valuenow={isPair ? Math.round(position) : undefined}
      tabIndex={isPair ? 0 : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={`group relative w-full select-none overflow-hidden bg-[#232420] touch-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8965E] ${
        compact ? 'aspect-[2/1]' : 'aspect-[2/1]'
      } ${isPair ? 'cursor-ew-resize' : 'cursor-pointer'}`}
      onClick={() => {
        if (!isPair && onExpand) onExpand();
      }}
    >
      {/* After (full base image) */}
      <img
        src={afterImage}
        alt={`${title} — ${t.afterLabel}`}
        referrerPolicy="no-referrer"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Before (clipped overlay) */}
      {isPair && (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <img
            src={beforeImage}
            alt={`${title} — ${t.beforeLabel}`}
            referrerPolicy="no-referrer"
            draggable={false}
            className="h-full w-full object-cover object-center"
          />
        </div>
      )}

      {/* Subtle corner contrast scrim for legible labels */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />

      {/* Quiet labels */}
      {isPair ? (
        <>
          <span
            dir="ltr"
            className="pointer-events-none absolute start-3 bottom-3 text-xs font-medium tracking-wide text-[#FCF9F4] drop-shadow"
          >
            {t.beforeLabel}
          </span>
          <span
            dir="ltr"
            className="pointer-events-none absolute end-3 bottom-3 text-xs font-medium tracking-wide text-[#FCF9F4] drop-shadow"
          >
            {t.afterLabel}
          </span>
        </>
      ) : (
        <span className="pointer-events-none absolute start-3 bottom-3 text-xs font-medium tracking-wide text-[#FCF9F4] drop-shadow">
          {t.singleXrayLabel}
        </span>
      )}

      {/* Handle & Divider */}
      {isPair && (
        <div
          className="pointer-events-none absolute inset-y-0 w-px bg-[#F6F2EA]/90 shadow-[0_0_8px_rgba(0,0,0,0.45)]"
          style={{ left: `${position}%` }}
        >
          <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#F6F2EA]/80 bg-[#1D1E1B]/85 text-[#D4B988] shadow-lg backdrop-blur-sm transition-transform duration-150 group-hover:scale-105">
            <MoveHorizontal className="h-4 w-4" />
          </div>
        </div>
      )}

      {/* Fullscreen trigger */}
      {onExpand && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onExpand();
          }}
          aria-label={t.fullscreen}
          className="absolute end-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#1D1E1B]/75 text-[#F6F2EA] backdrop-blur-sm transition-colors hover:bg-[#1D1E1B] hover:text-[#D4B988]"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
