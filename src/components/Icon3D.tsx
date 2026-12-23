import React from 'react';

export type Icon3DTone =
  | 'gold'
  | 'navy'
  | 'emerald'
  | 'teal'
  | 'amber'
  | 'rose'
  | 'indigo'
  | 'crimson'
  | 'olive'
  | 'sky'
  | 'plum'
  | 'slate';

const TONE_MAP: Record<Icon3DTone, { bg: string; edge: string; glow: string }> = {
  gold: {
    bg: 'linear-gradient(145deg, #ecc56f 0%, #c89535 55%, #95681a 100%)',
    edge: '#6d490d',
    glow: 'rgba(184, 137, 58, 0.34)',
  },
  navy: {
    bg: 'linear-gradient(145deg, #324a84 0%, #162447 58%, #0b1327 100%)',
    edge: '#060a16',
    glow: 'rgba(16, 26, 54, 0.36)',
  },
  emerald: {
    bg: 'linear-gradient(145deg, #34d399 0%, #059669 58%, #046c4e 100%)',
    edge: '#034c36',
    glow: 'rgba(5, 150, 105, 0.32)',
  },
  teal: {
    bg: 'linear-gradient(145deg, #2dd4bf 0%, #0f766e 58%, #115e59 100%)',
    edge: '#0b3e3b',
    glow: 'rgba(15, 118, 110, 0.32)',
  },
  amber: {
    bg: 'linear-gradient(145deg, #fbbf24 0%, #d97706 58%, #b45309 100%)',
    edge: '#78350f',
    glow: 'rgba(217, 119, 6, 0.34)',
  },
  rose: {
    bg: 'linear-gradient(145deg, #fb7185 0%, #e11d48 58%, #9f1239 100%)',
    edge: '#6e0d28',
    glow: 'rgba(225, 29, 72, 0.30)',
  },
  indigo: {
    bg: 'linear-gradient(145deg, #818cf8 0%, #4f46e5 58%, #3730a3 100%)',
    edge: '#272275',
    glow: 'rgba(79, 70, 229, 0.30)',
  },
  crimson: {
    bg: 'linear-gradient(145deg, #f87171 0%, #dc2626 58%, #991b1b 100%)',
    edge: '#6b1212',
    glow: 'rgba(220, 38, 38, 0.30)',
  },
  olive: {
    bg: 'linear-gradient(145deg, #8c9e64 0%, #59673f 58%, #3f492c 100%)',
    edge: '#2b321d',
    glow: 'rgba(89, 103, 63, 0.34)',
  },
  sky: {
    bg: 'linear-gradient(145deg, #38bdf8 0%, #0284c7 58%, #0369a1 100%)',
    edge: '#07486d',
    glow: 'rgba(2, 132, 199, 0.32)',
  },
  plum: {
    bg: 'linear-gradient(145deg, #c084fc 0%, #7e22ce 58%, #581c87 100%)',
    edge: '#3d125f',
    glow: 'rgba(126, 34, 206, 0.28)',
  },
  slate: {
    bg: 'linear-gradient(145deg, #94a3b8 0%, #475569 58%, #334155 100%)',
    edge: '#1e293b',
    glow: 'rgba(51, 65, 85, 0.30)',
  },
};

const SIZE_MAP = {
  sm: { box: 'w-8 h-8 rounded-[10px]', icon: 'w-4 h-4' },
  md: { box: 'w-11 h-11 rounded-[14px]', icon: 'w-5 h-5' },
  lg: { box: 'w-14 h-14 rounded-[18px]', icon: 'w-7 h-7' },
};

interface Icon3DProps {
  icon: React.ComponentType<{ className?: string }>;
  tone?: Icon3DTone;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Tactile 3D ceramic/beveled icon badge tailored to MAMAR BOI's warm studio lighting.
 */
export const Icon3D: React.FC<Icon3DProps> = ({
  icon: Icon,
  tone = 'gold',
  size = 'md',
  className = '',
}) => {
  const palette = TONE_MAP[tone];
  const dim = SIZE_MAP[size];

  return (
    <span
      className={`icon-3d relative inline-flex items-center justify-center shrink-0 text-white select-none ${dim.box} ${className}`}
      style={{
        background: palette.bg,
        boxShadow: `0 4px 0 ${palette.edge}, 0 9px 18px -4px ${palette.glow}, inset 0 1.5px 1px rgba(255,255,255,0.48), inset 0 -2px 4px rgba(0,0,0,0.22)`,
      }}
      aria-hidden="true"
    >
      <span
        className="pointer-events-none absolute inset-x-1 top-0.5 h-[42%] rounded-t-[inherit]"
        style={{
          background: 'linear-gradient(180deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0) 100%)',
        }}
      />
      <Icon className={`relative z-10 drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)] ${dim.icon}`} />
    </span>
  );
};

interface VerifiedTickProps {
  className?: string;
  size?: number;
  label?: string;
}

/**
 * Crisp blue verified badge tick shown beside every author name.
 */
export const VerifiedTick: React.FC<VerifiedTickProps> = ({
  className = '',
  size = 15,
  label = 'ভেরিফাইড লেখক',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    role="img"
    aria-label={label}
    className={`inline-block align-middle shrink-0 drop-shadow-[0_1px_1px_rgba(29,155,240,0.35)] ${className}`}
  >
    <path
      d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.71-3.998-3.818-3.998-.47 0-.92.084-1.336.25C14.818 2.415 13.51 1.5 12 1.5s-2.816.917-3.437 2.25c-.415-.165-.866-.25-1.336-.25-2.11 0-3.818 1.79-3.818 4 0 .494.083.964.237 1.4-1.272.65-2.147 2.018-2.147 3.6 0 1.495.782 2.798 1.942 3.486-.02.17-.032.34-.032.514 0 2.21 1.708 4 3.818 4 .47 0 .92-.086 1.335-.25.62 1.334 1.926 2.25 3.437 2.25 1.512 0 2.818-.916 3.437-2.25.415.163.865.248 1.336.248 2.11 0 3.818-1.79 3.818-4 0-.174-.012-.344-.033-.513 1.158-.687 1.943-1.99 1.943-3.484z"
      fill="#1d9bf0"
    />
    <path
      d="M10.52 16.56l-3.71-3.71 1.41-1.42 2.3 2.3 5.29-5.3 1.41 1.42-6.7 6.71z"
      fill="#ffffff"
    />
  </svg>
);

interface VerifiedAuthorProps {
  name?: string;
  className?: string;
  tickSize?: number;
}

/**
 * Renders an author name inline with the verified blue tick badge.
 */
export const VerifiedAuthor: React.FC<VerifiedAuthorProps> = ({
  name,
  className = '',
  tickSize = 14,
}) => {
  const display = name?.trim() || 'শাহ সাব্বির';
  return (
    <span className={`inline-flex items-center gap-1 min-w-0 max-w-full ${className}`}>
      <span className="truncate">{display}</span>
      <VerifiedTick size={tickSize} />
    </span>
  );
};
