import { MilestoneBadgeDef } from '../game/types';

interface BadgeEmblemProps {
  badge: MilestoneBadgeDef;
  unlocked: boolean;
  className?: string;
}

export function BadgeEmblem({ badge, unlocked, className = 'w-12 h-12' }: BadgeEmblemProps) {
  const stroke = unlocked ? badge.accent : '#475569';
  const fillBg = unlocked ? `${badge.accent}22` : 'rgba(30,41,59,0.5)';
  const inner = unlocked ? '#F8FAFC' : '#64748B';

  return (
    <svg viewBox="0 0 56 56" className={className} fill="none" aria-hidden="true">
      {/* Outer crest shape by tier */}
      {badge.tier === 'mythic' ? (
        <path
          d="M28 4 L47 14 L50 32 L28 52 L6 32 L9 14 Z"
          fill="#141C28"
          stroke={stroke}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      ) : badge.tier === 'gold' ? (
        <path
          d="M28 5 L46 13 L46 31 C46 41 37 48 28 52 C19 48 10 41 10 31 L10 13 Z"
          fill="#141C28"
          stroke={stroke}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      ) : badge.tier === 'silver' ? (
        <polygon
          points="28,5 48,16 48,40 28,51 8,40 8,16"
          fill="#141C28"
          stroke={stroke}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      ) : (
        <circle cx="28" cy="28" r="22" fill="#141C28" stroke={stroke} strokeWidth="2.4" />
      )}

      {/* Inner tinted core */}
      <circle cx="28" cy="28" r="14.5" fill={fillBg} />

      {/* Specific motif per badge */}
      {(badge.id === 'wave_10' || badge.id === 'wave_20' || badge.id === 'wave_50') && (
        <g>
          <path
            d="M19 34 L28 16 L37 34 Z"
            stroke={inner}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <text
            x="28"
            y="32"
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill={unlocked ? badge.accent : '#64748B'}
            fontFamily="JetBrains Mono, monospace"
          >
            {badge.target}
          </text>
        </g>
      )}
      {badge.id === 'first_rift' && (
        <path
          d="M28 15 L36 28 L28 41 L20 28 Z"
          fill={unlocked ? badge.accent : '#475569'}
        />
      )}
      {(badge.id === 'rx_100' || badge.id === 'rx_500') && (
        <g stroke={inner} strokeWidth="2" strokeLinecap="round">
          <circle cx="28" cy="28" r="9" />
          <path d="M28 15 V20 M28 36 V41 M15 28 H20 M36 28 H41" />
          <circle cx="28" cy="28" r="3" fill={unlocked ? badge.accent : '#64748B'} stroke="none" />
        </g>
      )}
      {badge.id === 'shield_50' && (
        <path
          d="M28 15 L37 19 V29 C37 35 33 39 28 41 C23 39 19 35 19 29 V19 Z"
          stroke={inner}
          strokeWidth="2.2"
          fill={unlocked ? `${badge.accent}35` : 'none'}
        />
      )}
      {badge.id === 'score_25k' && (
        <path
          d="M28 14 L31.6 22.8 L41 23.6 L33.8 29.9 L36 39.2 L28 34.2 L20 39.2 L22.2 29.9 L15 23.6 L24.4 22.8 Z"
          fill={unlocked ? badge.accent : '#475569'}
        />
      )}
    </svg>
  );
}
