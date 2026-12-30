import React from 'react';
import { twMerge } from 'tailwind-merge';
import { Arm, Character } from './Character';

export type IllustrationName =
  | 'workspace'
  | 'error'
  | 'access'
  | 'tasks'
  | 'subtasks'
  | 'activity'
  | 'discussion'
  | 'invitation'
  | 'delivery'
  | 'delivery-wide';

export interface IllustrationProps {
  name: IllustrationName;
  /** Accessible name. Leave out when the text next to the drawing already says the same. */
  title?: string;
  className?: string;
}

const CARD = 'fill-surface stroke-stone-300 dark:stroke-stone-600';
const TINT = 'fill-brand-tint';
const LINE = 'fill-stone-200 dark:fill-stone-700';
const ACCENT = 'fill-brand-500';
const INK = 'fill-none stroke-primary-foreground';
const EMPTY = 'fill-none stroke-stone-400 dark:stroke-stone-600';
const DESK = 'fill-stone-300 dark:fill-stone-600';

const Check: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <path d={`M${x - 5} ${y}l3.5 3.5 6.5-7`} strokeWidth="2.5" className={INK} />
);

const Plus: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <path d={`M${x - 6} ${y}h12M${x} ${y - 6}v12`} strokeWidth="2.5" className={INK} />
);

const Ground = () => <ellipse cx="160" cy="184" rx="140" ry="8" className={TINT} />;

/** Laptop seen from behind; the origin is the middle of its base. */
const Laptop: React.FC<{ x: number; y: number }> = ({ x, y }) => (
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

const Desk: React.FC<{ x: number; width: number }> = ({ x, width }) => (
  <g className={DESK}>
    <rect x={x} y="150" width={width} height="6" rx="3" />
    <rect x={x + 12} y="154" width="5" height="30" />
    <rect x={x + width - 17} y="154" width="5" height="30" />
  </g>
);

const Dots: React.FC<{ x: number; y: number; className: string }> = ({ x, y, className }) => (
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

const scenes: Record<Exclude<IllustrationName, 'delivery' | 'delivery-wide'>, React.ReactNode> = {
  // Two teammates putting the first Workspace together.
  workspace: (
    <>
      <circle cx="160" cy="92" r="82" className={TINT} />
      <Ground />
      <g className="ill-float">
        <rect x="104" y="26" width="112" height="86" rx="12" className={CARD} />
        <path d="M104 46v-8a12 12 0 0 1 12-12h88a12 12 0 0 1 12 12v8z" className={ACCENT} />
        <g className="fill-primary-foreground">
          <circle cx="117" cy="36" r="2.5" />
          <circle cx="126" cy="36" r="2.5" />
          <circle cx="135" cy="36" r="2.5" />
        </g>
        <rect x="118" y="90" width="84" height="6" rx="3" className={LINE} />
        <g transform="translate(160 68)">
          <g className="ill-pulse">
            <circle r="14" className={ACCENT} />
            <Plus x={0} y={0} />
          </g>
        </g>
      </g>
      <Character x={66} y={92} hair="short" shirt="accent" look={2} standing>
        <g transform="translate(-15 12)">
          <Arm elbow={[-9, 18]} hand={[-6, 38]} shirt="accent" skin="light" />
        </g>
        <g transform="translate(15 12)">
          <g className="ill-wave">
            <Arm elbow={[17, 2]} hand={[28, -20]} shirt="accent" skin="light" />
          </g>
        </g>
      </Character>
      <Character x={254} y={92} hair="long" shirt="deep" skin="deep" look={-2} standing>
        <g transform="translate(15 12)">
          <Arm elbow={[9, 18]} hand={[6, 38]} shirt="deep" skin="deep" />
        </g>
        <g transform="translate(-15 12)">
          <g className="ill-wave ill-late">
            <Arm elbow={[-17, 2]} hand={[-28, -20]} shirt="deep" skin="deep" />
          </g>
        </g>
      </Character>
    </>
  ),
  // Somebody scratching their head in front of a page that came unplugged.
  error: (
    <>
      <circle cx="170" cy="92" r="82" className={TINT} />
      <Ground />
      <rect x="150" y="28" width="138" height="92" rx="12" className={CARD} />
      <path d="M150 48v-8a12 12 0 0 1 12-12h114a12 12 0 0 1 12 12v8z" className={ACCENT} />
      <g strokeWidth="4" className="fill-none stroke-brand-500">
        <path d="M150 96c14 0 12-12 26-12h10" />
        <path d="M288 72c-14 0-12 12-26 12h-10" />
        <path d="M204 79h6M204 89h6" />
      </g>
      <rect x="184" y="72" width="20" height="24" rx="6" className={ACCENT} />
      <rect x="230" y="72" width="22" height="24" rx="6" className={CARD} />
      <path
        d="M219 66l-2-7M212 68l-5-5M226 68l5-5M219 102l-2 7M212 100l-5 5M226 100l5 5"
        className="ill-spark fill-none stroke-warning"
      />
      <Character x={90} y={96} hair="curly" shirt="accent" skin="deep" mood="puzzled" look={3}>
        <g transform="translate(16 12)">
          <g className="ill-scratch">
            <Arm elbow={[17, -8]} hand={[2, -40]} shirt="accent" skin="deep" />
          </g>
        </g>
      </Character>
      <Desk x={34} width={128} />
      <Laptop x={80} y={148} />
    </>
  ),
  // A friendly guard: this door opens for somebody with another role.
  access: (
    <>
      <circle cx="160" cy="92" r="82" className={TINT} />
      <Ground />
      <path
        d="M212 30l44 16v40c0 36-20 58-44 70-24-12-44-34-44-70V46z"
        strokeWidth="2.5"
        className={CARD}
      />
      <g transform="translate(212 96)">
        <g className="ill-shake">
          <path
            d="M-13-6v-12a13 13 0 0 1 26 0v12"
            strokeWidth="5"
            className="fill-none stroke-brand-500"
          />
          <rect x="-21" y="-8" width="42" height="33" rx="8" className={ACCENT} />
          <circle cy="5" r="4" className="fill-primary-foreground" />
          <path d="M0 6v8" strokeWidth="3" className={INK} />
        </g>
      </g>
      <Character x={100} y={92} hair="short" shirt="deep" look={0} mood="happy" standing>
        <path d="M8 16l6 2v6c0 5-3 8-6 9-3-1-6-4-6-9v-6z" className="fill-brand-500" />
        <g transform="translate(-15 12)">
          <Arm elbow={[-16, 14]} hand={[-3, 30]} shirt="deep" skin="light" />
        </g>
        <g transform="translate(15 12)">
          <g className="ill-wave">
            <Arm elbow={[17, 6]} hand={[22, -18]} shirt="deep" skin="light" />
          </g>
        </g>
      </Character>
    </>
  ),
  // Searching a folder and finding nothing in it.
  tasks: (
    <>
      <circle cx="160" cy="92" r="82" className={TINT} />
      <Ground />
      <path
        d="M158 74a9 9 0 0 1 9-9h34l12 13h64a9 9 0 0 1 9 9v84a9 9 0 0 1-9 9H167a9 9 0 0 1-9-9z"
        className={ACCENT}
      />
      <g className="ill-float">
        <rect x="178" y="88" width="88" height="60" rx="8" className={CARD} />
        <rect x="190" y="99" width="46" height="6" rx="3" className={LINE} />
        <rect x="190" y="111" width="30" height="6" rx="3" className={LINE} />
      </g>
      <path
        d="M148 126a7 7 0 0 1 7-8h134a7 7 0 0 1 7 8l-7 47a8 8 0 0 1-8 7H163a8 8 0 0 1-8-7z"
        className="fill-brand-tint stroke-brand-500"
      />
      <Character x={94} y={92} hair="bun" shirt="deep" look={3} mood="calm" glasses standing>
        <g transform="translate(-15 12)">
          <Arm elbow={[-9, 18]} hand={[-6, 38]} shirt="deep" skin="light" />
        </g>
        <g transform="translate(15 12)">
          <g className="ill-sweep">
            <path
              d="M42-6l14-12"
              strokeWidth="6"
              className="fill-none stroke-sidebar dark:stroke-stone-400"
            />
            <circle
              cx="69"
              cy="-29"
              r="17"
              strokeWidth="5"
              fillOpacity="0.7"
              className="fill-surface stroke-sidebar dark:stroke-stone-400"
            />
            <path
              d="M60-31a10 10 0 0 1 8-8"
              strokeWidth="3"
              className="fill-none stroke-brand-500"
            />
            <Arm elbow={[20, 10]} hand={[41, -5]} shirt="deep" skin="light" />
          </g>
        </g>
      </Character>
    </>
  ),
  // Thinking about how to split one Task into Subtasks.
  subtasks: (
    <>
      <circle cx="160" cy="92" r="82" className={TINT} />
      <Ground />
      <g className="ill-float">
        <rect x="26" y="38" width="84" height="44" rx="10" className={CARD} />
        <rect x="36" y="49" width="22" height="22" rx="6" className={ACCENT} />
        <Check x={47} y={60} />
        <rect x="66" y="52" width="34" height="6" rx="3" className={LINE} />
        <rect x="66" y="64" width="22" height="6" rx="3" className={LINE} />
      </g>
      <g className="ill-float ill-late">
        <rect x="212" y="26" width="84" height="44" rx="10" className={CARD} />
        <g transform="translate(254 48)">
          <g className="ill-pulse">
            <circle r="12" className={ACCENT} />
            <Plus x={0} y={0} />
          </g>
        </g>
      </g>
      <rect x="224" y="84" width="72" height="36" rx="10" strokeDasharray="5 5" className={EMPTY} />
      <Character x={160} y={92} hair="long" shirt="accent" look={2} mood="calm">
        <g transform="translate(15 14)">
          <g className="ill-nod">
            <Arm elbow={[14, 24]} hand={[-7, -13]} shirt="accent" skin="light" />
          </g>
        </g>
      </Character>
      <Desk x={84} width={152} />
      <Laptop x={150} y={148} />
    </>
  ),
  // A quiet moment with coffee: the clock runs, nothing has been recorded yet.
  activity: (
    <>
      <circle cx="160" cy="92" r="82" className={TINT} />
      <Ground />
      <circle cx="90" cy="66" r="34" className={ACCENT} />
      <circle cx="90" cy="66" r="26" className="fill-surface" />
      <g strokeWidth="3" className="fill-none stroke-sidebar dark:stroke-stone-300">
        <path d="M90 66h11" />
        <g transform="translate(90 66)">
          <path d="M0 0v-17" className="ill-turn" />
        </g>
      </g>
      <g strokeDasharray="5 5" className={EMPTY}>
        <rect x="52" y="112" width="76" height="24" rx="8" />
      </g>
      <Character x={204} y={92} hair="short" shirt="accent" skin="deep" look={-3} glasses>
        <g transform="translate(-15 14)">
          <g className="ill-nod">
            <Arm elbow={[-14, 22]} hand={[-22, 4]} shirt="accent" skin="deep" />
            <path
              d="M-39-10h16v13a5 5 0 0 1-5 5h-6a5 5 0 0 1-5-5z"
              className="fill-surface stroke-brand-800 dark:stroke-stone-400"
            />
            <path
              d="M-34-16c-3-4 3-6 0-10M-27-16c-3-4 3-6 0-10"
              className="ill-steam fill-none stroke-stone-400"
            />
          </g>
        </g>
      </Character>
      <Desk x={140} width={144} />
      <Laptop x={224} y={148} />
    </>
  ),
  // Two teammates about to start the first conversation.
  discussion: (
    <>
      <circle cx="160" cy="92" r="82" className={TINT} />
      <Ground />
      <g className="ill-float">
        <path
          d="M112 20h72a11 11 0 0 1 11 11v24a11 11 0 0 1-11 11h-54l-16 13V66h-2a11 11 0 0 1-11-11V31a11 11 0 0 1 11-11z"
          className={ACCENT}
        />
        <Dots x={135} y={43} className="fill-primary-foreground" />
      </g>
      <g className="ill-float ill-late">
        <path
          d="M138 82h66a10 10 0 0 1 10 10v18a10 10 0 0 1-10 10h-1v12l-15-12h-50a10 10 0 0 1-10-10V92a10 10 0 0 1 10-10z"
          className={CARD}
        />
        <rect x="140" y="92" width="58" height="6" rx="3" className={LINE} />
        <rect x="140" y="104" width="36" height="6" rx="3" className={LINE} />
      </g>
      <Character x={70} y={92} hair="curly" shirt="accent" look={3} standing>
        <g transform="translate(-15 12)">
          <Arm elbow={[-9, 18]} hand={[-6, 38]} shirt="accent" skin="light" />
        </g>
        <g transform="translate(15 12)">
          <g className="ill-wave">
            <Arm elbow={[13, 14]} hand={[30, 4]} shirt="accent" skin="light" />
          </g>
        </g>
      </Character>
      <Character x={252} y={92} hair="bun" shirt="deep" skin="deep" look={-3} standing>
        <g transform="translate(15 12)">
          <Arm elbow={[9, 18]} hand={[6, 38]} shirt="deep" skin="deep" />
        </g>
        <g transform="translate(-15 12)">
          <g className="ill-wave ill-late">
            <Arm elbow={[-12, 18]} hand={[-28, 22]} shirt="deep" skin="deep" />
          </g>
        </g>
      </Character>
    </>
  ),
  // A teammate waving from the envelope. Also the source of the email image.
  invitation: (
    <>
      <circle cx="160" cy="92" r="82" className={TINT} />
      <Ground />
      <path d="M80 118l80-46 80 46v52a11 11 0 0 1-11 11H91a11 11 0 0 1-11-11z" className={ACCENT} />
      <Character x={160} y={97} scale={1.2} hair="long" shirt="deep" look={0}>
        <g transform="translate(-15 12)">
          <Arm elbow={[-12, 14]} hand={[-6, 30]} shirt="deep" skin="light" />
        </g>
        <g transform="translate(15 12)">
          <g className="ill-wave">
            <Arm elbow={[18, 4]} hand={[25, -22]} shirt="deep" skin="light" />
          </g>
        </g>
      </Character>
      <path
        d="M80 120l80 44 80-44v50a11 11 0 0 1-11 11H91a11 11 0 0 1-11-11z"
        className="fill-surface stroke-brand-500"
      />
      <g className="ill-float">
        <circle cx="88" cy="66" r="14" className={ACCENT} />
        <Check x={88} y={66} />
      </g>
    </>
  ),
};

const STEP_CARD = 'fill-white/10 stroke-white/25';
const STEP_ICONS = {
  requirement: 'M-10-14h13l8 8v20h-21zM-4 1h9M-4 8h9',
  build: 'M-6-10l-10 10 10 10M6-10l10 10-10 10',
  verify: 'M0-16l14 5v10c0 9-6 14-14 18-8-4-14-9-14-18v-10zM-6 0l4 5 8-9',
};

const StepCard: React.FC<{
  x: number;
  y: number;
  step: keyof typeof STEP_ICONS;
  late?: boolean;
}> = ({ x, y, step, late }) => (
  <g transform={`translate(${x} ${y})`}>
    <g className={late ? 'ill-float ill-late' : 'ill-float'}>
      <rect width="196" height="80" rx="18" strokeWidth="2" className={STEP_CARD} />
      <rect x="16" y="16" width="48" height="48" rx="14" className={ACCENT} />
      <rect x="80" y="26" width="90" height="10" rx="5" className="fill-white/70" />
      <rect x="80" y="46" width="58" height="8" rx="4" className="fill-white/30" />
      <path
        d={STEP_ICONS[step]}
        transform="translate(40 40) scale(.9)"
        strokeWidth="4"
        className={INK}
      />
    </g>
  </g>
);

const Coder: React.FC<{ x: number; y: number; scale: number }> = ({ x, y, scale }) => (
  <>
    <Character x={x} y={y} scale={scale} hair="short" shirt="accent" look={0} glasses>
      <g transform="translate(-16 14)">
        <g className="ill-type">
          <Arm elbow={[-13, 24]} hand={[2, 36]} shirt="accent" skin="light" />
        </g>
      </g>
      <g transform="translate(16 14)">
        <g className="ill-type ill-late">
          <Arm elbow={[13, 24]} hand={[-2, 36]} shirt="accent" skin="light" />
        </g>
      </g>
    </Character>
    <g transform={`translate(${x} ${y + 60 * scale}) scale(${scale})`}>
      <Laptop x={0} y={0} />
      <rect x="-150" y="2" width="300" height="5" rx="2.5" className="fill-brand-700" />
    </g>
  </>
);

/** Always on the navy login panel, so the caller renders it with the dark tokens in both themes. */
const DeliveryScene: React.FC<{ wide: boolean }> = ({ wide }) =>
  wide ? (
    <>
      <circle cx="430" cy="110" r="150" className="fill-brand-500/10" />
      <StepCard x={36} y={34} step="requirement" />
      <Coder x={430} y={108} scale={1.9} />
    </>
  ) : (
    <>
      <circle cx="300" cy="370" r="230" className="fill-brand-500/10" />
      <StepCard x={36} y={170} step="requirement" />
      <StepCard x={352} y={130} step="build" late />
      <StepCard x={392} y={262} step="verify" />
      <Coder x={290} y={360} scale={2.45} />
    </>
  );

/**
 * Qlick Hub's own drawings, as inline SVG so they follow the Light/Dark tokens and need no request.
 * They never carry text or status; the copy next to them does. Motion is in index.css (`ill-*`): it
 * runs for about five seconds, continues while hovered, and is off for `prefers-reduced-motion`.
 */
export const Illustration: React.FC<IllustrationProps> = ({ name, title, className }) => {
  const isDelivery = name === 'delivery' || name === 'delivery-wide';
  const viewBox = name === 'delivery' ? '0 0 600 800' : isDelivery ? '0 0 600 245' : '0 0 320 200';

  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio={isDelivery ? 'xMidYMid slice' : 'xMidYMid meet'}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={twMerge(
        'ill',
        isDelivery ? 'dark h-full w-full' : 'mx-auto h-auto w-full max-w-[280px] sm:max-w-[340px]',
        className,
      )}
    >
      {name === 'delivery' || name === 'delivery-wide' ? (
        <DeliveryScene wide={name === 'delivery-wide'} />
      ) : (
        scenes[name]
      )}
    </svg>
  );
};
