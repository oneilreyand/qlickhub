import React from 'react';

/** Colors and props shared by the scenes of `Illustration`. */
export const CARD = 'fill-surface stroke-stone-300 dark:stroke-stone-600';
export const TINT = 'fill-brand-tint';
export const LINE = 'fill-stone-200 dark:fill-stone-700';
export const ACCENT = 'fill-brand-500';
export const INK = 'fill-none stroke-primary-foreground';
export const EMPTY = 'fill-none stroke-stone-400 dark:stroke-stone-600';
export const DESK = 'fill-stone-300 dark:fill-stone-600';

export const Check: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <path d={`M${x - 5} ${y}l3.5 3.5 6.5-7`} strokeWidth="2.5" className={INK} />
);

export const Plus: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <path d={`M${x - 6} ${y}h12M${x} ${y - 6}v12`} strokeWidth="2.5" className={INK} />
);

export const Ground = () => <ellipse cx="160" cy="184" rx="140" ry="8" className={TINT} />;

/** Laptop seen from behind; the origin is the middle of its base. */
export const Laptop: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect
      x="-29"
      y="-38"
      width="58"
      height="38"
      rx="5"
      className="fill-stone-200 stroke-stone-300 dark:fill-stone-500 dark:stroke-stone-400"
    />
    <circle cy="-19" r="4" className="fill-brand-500 dark:fill-brand-tint" />
    <path d="M-36 0h72" strokeWidth="5" className="stroke-stone-400 dark:stroke-stone-400" />
  </g>
);

export const Desk: React.FC<{ x: number; width: number }> = ({ x, width }) => (
  <g className={DESK}>
    <rect x={x} y="150" width={width} height="6" rx="3" />
    <rect x={x + 12} y="154" width="5" height="30" />
    <rect x={x + width - 17} y="154" width="5" height="30" />
  </g>
);

export const Dots: React.FC<{ x: number; y: number; className: string }> = ({
  x,
  y,
  className,
}) => (
  <g className={className}>
    {[0, 1, 2].map((dot) => (
      <circle
        key={dot}
        cx={x + dot * 13}
        cy={y}
        r="4"
        className="ill-dot"
        style={{ animationDelay: `${dot * 0.18}s` }}
      />
    ))}
  </g>
);
