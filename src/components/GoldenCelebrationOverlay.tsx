import { useEffect, useState } from 'react';
import { MilestoneTier } from '../game/types';

export type GoldenBurstMode = 'achievement' | 'collection';

export interface GoldenBurstEvent {
  id: string;
  tier?: MilestoneTier;
  mode: GoldenBurstMode;
  accent?: string;
}

interface GoldenCelebrationOverlayProps {
  event: GoldenBurstEvent | null;
  onComplete?: (id: string) => void;
}

const SPARKLES: ReadonlyArray<{
  dx: string;
  dy: string;
  size: number;
  delayMs: number;
  durMs: number;
  rot: number;
}> = [
  { dx: '-34vw', dy: '-26vh', size: 10, delayMs: 40, durMs: 1100, rot: 45 },
  { dx: '-24vw', dy: '-34vh', size: 7, delayMs: 110, durMs: 980, rot: 0 },
  { dx: '-12vw', dy: '-38vh', size: 9, delayMs: 60, durMs: 1200, rot: 45 },
  { dx: '8vw', dy: '-36vh', size: 11, delayMs: 90, durMs: 1150, rot: 45 },
  { dx: '22vw', dy: '-32vh', size: 8, delayMs: 30, durMs: 1040, rot: 0 },
  { dx: '35vw', dy: '-22vh', size: 10, delayMs: 140, durMs: 1120, rot: 45 },
  { dx: '40vw', dy: '-6vh', size: 7, delayMs: 70, durMs: 960, rot: 45 },
  { dx: '36vw', dy: '14vh', size: 9, delayMs: 120, durMs: 1180, rot: 0 },
  { dx: '25vw', dy: '28vh', size: 11, delayMs: 50, durMs: 1140, rot: 45 },
  { dx: '12vw', dy: '36vh', size: 8, delayMs: 150, durMs: 1020, rot: 45 },
  { dx: '-6vw', dy: '38vh', size: 10, delayMs: 80, durMs: 1160, rot: 0 },
  { dx: '-22vw', dy: '30vh', size: 9, delayMs: 130, durMs: 1080, rot: 45 },
  { dx: '-36vw', dy: '16vh', size: 8, delayMs: 55, durMs: 1060, rot: 45 },
  { dx: '-40vw', dy: '-4vh', size: 10, delayMs: 100, durMs: 1150, rot: 0 },
  { dx: '-18vw', dy: '-14vh', size: 6, delayMs: 170, durMs: 920, rot: 45 },
  { dx: '18vw', dy: '-12vh', size: 6, delayMs: 160, durMs: 900, rot: 45 },
  { dx: '16vw', dy: '16vh', size: 7, delayMs: 190, durMs: 940, rot: 0 },
  { dx: '-16vw', dy: '15vh', size: 7, delayMs: 180, durMs: 950, rot: 45 },
];

export function GoldenCelebrationOverlay({
  event,
  onComplete,
}: GoldenCelebrationOverlayProps) {
  const [active, setActive] = useState<GoldenBurstEvent | null>(null);

  useEffect(() => {
    if (!event) {
      setActive(null);
      return;
    }
    setActive(event);
    const totalMs =
      event.mode === 'collection'
        ? 1050
        : event.tier === 'mythic'
        ? 1850
        : event.tier === 'gold'
        ? 1600
        : 1350;

    const timer = window.setTimeout(() => {
      setActive((cur) => (cur?.id === event.id ? null : cur));
      onComplete?.(event.id);
    }, totalMs);
    return () => window.clearTimeout(timer);
  }, [event, onComplete]);

  if (!active) return null;

  const isEpic = active.tier === 'mythic' || active.tier === 'gold';
  const isCollection = active.mode === 'collection';
  const primaryColor = active.accent ?? '#FBBF24';
  const auraOpacity = isCollection ? 0.34 : active.tier === 'mythic' ? 0.62 : isEpic ? 0.52 : 0.4;
  const sparkleCount = isCollection ? 10 : isEpic ? SPARKLES.length : 12;

  return (
    <div
      key={active.id}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[82] overflow-hidden"
    >
      {/* 1. Full-screen warm radial golden aura wash (compositor-only opacity/transform) */}
      <div
        className={`absolute inset-0 ${isCollection ? 'golden-wash-soft' : 'golden-wash-burst'}`}
        style={{
          background: `radial-gradient(circle at 50% 48%, rgba(254, 240, 138, ${auraOpacity}) 0%, rgba(251, 191, 36, ${
            auraOpacity * 0.58
          }) 24%, rgba(245, 158, 11, ${auraOpacity * 0.22}) 52%, transparent 78%)`,
        }}
      />

      {/* 2. Subtle rotating conic sunburst rays */}
      <div
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[150vmax] h-[150vmax] ${
          isCollection ? 'golden-rays-soft' : 'golden-rays-spin'
        }`}
        style={{
          background: `conic-gradient(from 0deg, transparent 0deg 14deg, rgba(254, 240, 138, 0.24) 20deg, transparent 28deg 52deg, rgba(251, 191, 36, 0.22) 58deg, transparent 66deg 92deg, rgba(255, 251, 235, 0.2) 98deg, transparent 106deg 136deg, rgba(251, 191, 36, 0.24) 142deg, transparent 150deg 184deg, rgba(254, 240, 138, 0.22) 190deg, transparent 198deg 226deg, rgba(251, 191, 36, 0.22) 232deg, transparent 240deg 272deg, rgba(255, 251, 235, 0.2) 278deg, transparent 286deg 318deg, rgba(251, 191, 36, 0.24) 324deg, transparent 332deg 360deg)`,
          maskImage: 'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.55) 32%, transparent 62%)',
          WebkitMaskImage:
            'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.55) 32%, transparent 62%)',
        }}
      />

      {/* 3. Expanding concentric golden shockwave rings */}
      <div
        className="golden-ring-primary absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
        style={{
          width: '28vmin',
          height: '28vmin',
          borderColor: '#FEF08A',
        }}
      />
      {!isCollection && (
        <div
          className="golden-ring-secondary absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
          style={{
            width: '20vmin',
            height: '20vmin',
            borderColor: primaryColor,
          }}
        />
      )}

      {/* 4. Top & bottom horizontal golden edge sheen */}
      <div
        className="golden-edge-flash absolute inset-x-0 top-0 h-1"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, #FBBF24 22%, #FEF9C3 50%, #FBBF24 78%, transparent 100%)',
        }}
      />
      <div
        className="golden-edge-flash absolute inset-x-0 bottom-0 h-1"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, #FBBF24 22%, #FEF9C3 50%, #FBBF24 78%, transparent 100%)',
        }}
      />

      {/* 5. Bursting pixel/diamond golden sparkles (zero JS rAF overhead) */}
      <div className="absolute inset-0">
        {SPARKLES.slice(0, sparkleCount).map((sp, i) => (
          <span
            key={i}
            className="golden-sparkle absolute left-1/2 top-1/2"
            style={
              {
                width: `${sp.size}px`,
                height: `${sp.size}px`,
                marginLeft: `${-sp.size / 2}px`,
                marginTop: `${-sp.size / 2}px`,
                backgroundColor: i % 3 === 0 ? '#FEF9C3' : i % 3 === 1 ? '#FBBF24' : primaryColor,
                '--sp-dx': sp.dx,
                '--sp-dy': sp.dy,
                '--sp-rot': `${sp.rot}deg`,
                animationDelay: `${sp.delayMs}ms`,
                animationDuration: `${sp.durMs}ms`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
