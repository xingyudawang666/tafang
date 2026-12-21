import { ElementType } from '../game/types';
import { ELEMENT_META } from '../game/data';
import { PixelSprite } from './PixelSprite';

interface ElementBadgeProps {
  element: ElementType;
  size?: 'sm' | 'md';
}

export function ElementGlyph({ element, size = 'sm' }: ElementBadgeProps) {
  const meta = ELEMENT_META[element];
  const dim = size === 'sm' ? 'w-4 h-4 text-[10px]' : 'w-5 h-5 text-xs';
  return (
    <span
      className={`inline-flex items-center justify-center rounded-sm font-bold shrink-0 ${dim}`}
      style={{
        backgroundColor: meta.bg,
        color: meta.text,
        border: `1px solid ${meta.border}`,
      }}
      title={meta.label}
    >
      {meta.short}
    </span>
  );
}

interface OperatorEmblemProps {
  defId: string;
  accent: string;
  className?: string;
}

export function OperatorEmblem({ defId, accent, className = 'w-10 h-10' }: OperatorEmblemProps) {
  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-lg overflow-hidden shrink-0 ${className}`}
      style={{
        background: `radial-gradient(circle at 50% 35%, #243247 0%, #0f172a 78%)`,
        border: `2px solid ${accent}`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.22), 0 2px 6px rgba(0,0,0,0.45)`,
      }}
      aria-hidden="true"
    >
      <PixelSprite
        kind="operator"
        id={defId}
        size={48}
        className="!w-[86%] !h-[86%]"
        altText={defId}
      />
    </div>
  );
}

