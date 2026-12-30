import React from 'react';
import { Arm, Character } from './Character';
import {
  ACCENT,
  CARD,
  Check,
  Desk,
  EMPTY,
  Ground,
  INK,
  Laptop,
  LINE,
  TINT,
} from './IllustrationParts';

export type StateSceneName =
  'all-done' | 'no-bugs' | 'no-tickets' | 'release' | 'pipeline' | 'clear-road' | 'lost' | 'sent';

const Halo = () => <circle cx="160" cy="92" r="82" className={TINT} />;
const TOOL = 'fill-none stroke-sidebar dark:stroke-stone-400';

export const stateScenes: Record<StateSceneName, React.ReactNode> = {
  // Leaning back: every item on the list has its check.
  'all-done': (
    <>
      <Halo />
      <Ground />
      <g className="ill-float">
        <rect x="200" y="26" width="84" height="104" rx="11" className={CARD} />
        <rect x="224" y="19" width="36" height="14" rx="6" className={ACCENT} />
        {[56, 82, 108].map((y) => (
          <g key={y}>
            <circle cx="219" cy={y} r="9" className={ACCENT} />
            <Check x={219} y={y} />
            <rect x="236" y={y - 3} width="36" height="6" rx="3" className={LINE} />
          </g>
        ))}
      </g>
      <Character
        x={104}
        y={92}
        hair="short"
        shirt="accent"
        look={2}
        back={
          <g className="ill-nod">
            <g transform="translate(-15 14)">
              <Arm elbow={[-22, -20]} hand={[4, -34]} shirt="accent" skin="light" />
            </g>
            <g transform="translate(15 14)">
              <Arm elbow={[22, -20]} hand={[-4, -34]} shirt="accent" skin="light" />
            </g>
          </g>
        }
      />
      <Desk x={36} width={144} />
      <Laptop x={104} y={148} />
      <path
        d="M50 134h14v11a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5z"
        className="fill-surface stroke-brand-800 dark:stroke-stone-400"
      />
      <path
        d="M54 128c-3-4 3-6 0-10M61 128c-3-4 3-6 0-10"
        className="ill-steam fill-none stroke-stone-400"
      />
    </>
  ),
  // Looking closely, and only the outline of a bug is left.
  'no-bugs': (
    <>
      <Halo />
      <Ground />
      <rect x="154" y="28" width="136" height="104" rx="12" className={CARD} />
      <path d="M154 48v-8a12 12 0 0 1 12-12h112a12 12 0 0 1 12 12v8z" className={ACCENT} />
      <g strokeDasharray="4 4" className={EMPTY}>
        <ellipse cx="238" cy="94" rx="15" ry="19" />
        <path d="M238 76v36M223 86l-10-7M253 86l10-7M222 96h-12M254 96h12M224 105l-9 8M252 105l9 8M231 76l-5-8M245 76l5-8" />
      </g>
      <Character x={92} y={92} hair="curly" shirt="deep" skin="deep" look={3} mood="happy" standing>
        <g transform="translate(-15 12)">
          <Arm elbow={[-16, 14]} hand={[-3, 30]} shirt="deep" skin="deep" />
        </g>
        <g transform="translate(15 12)">
          <g className="ill-sweep">
            <path d="M42-2l15-8" strokeWidth="6" className={TOOL} />
            <circle
              cx="74"
              cy="-19"
              r="19"
              strokeWidth="5"
              fillOpacity="0.6"
              className="fill-surface stroke-sidebar dark:stroke-stone-400"
            />
            <path
              d="M63-21a12 12 0 0 1 9-9"
              strokeWidth="3"
              className="fill-none stroke-brand-500"
            />
            <Arm elbow={[20, 12]} hand={[41, -1]} shirt="deep" skin="deep" />
          </g>
        </g>
      </Character>
    </>
  ),
  // Support is on the line and the tray is empty.
  'no-tickets': (
    <>
      <Halo />
      <Ground />
      <g className="ill-float">
        <path
          d="M206 28h66a11 11 0 0 1 11 11v26a11 11 0 0 1-11 11h-44l-16 13V76h-6a11 11 0 0 1-11-11V39a11 11 0 0 1 11-11z"
          className={CARD}
        />
        <circle cx="216" cy="52" r="10" className={ACCENT} />
        <Check x={216} y={52} />
        <rect x="234" y="44" width="38" height="6" rx="3" className={LINE} />
        <rect x="234" y="56" width="24" height="6" rx="3" className={LINE} />
      </g>
      <Character x={136} y={92} hair="long" shirt="accent" look={2}>
        <path d="M-15-22a15 18 0 0 1 30 0" strokeWidth="3.5" className={TOOL} />
        <path d="M-16-13c1 9 6 9 11 7" strokeWidth="2" className={TOOL} />
        <g className="fill-brand-800 dark:fill-stone-300">
          <rect x="-20" y="-25" width="7" height="13" rx="3.5" />
          <rect x="13" y="-25" width="7" height="13" rx="3.5" />
        </g>
        <g transform="translate(15 14)">
          <g className="ill-wave">
            <Arm elbow={[18, 6]} hand={[25, -16]} shirt="accent" skin="light" />
          </g>
        </g>
      </Character>
      <Desk x={52} width={204} />
      <Laptop x={124} y={148} />
      <g>
        <path d="M194 128l6 20h36l6-20" strokeWidth="3" className="fill-none stroke-brand-500" />
        <path d="M200 148h36" strokeWidth="5" className="stroke-brand-500" />
      </g>
    </>
  ),
  // The rocket is on its stand; the first release still has to be written.
  release: (
    <>
      <Halo />
      <Ground />
      <path
        d="M186 180h72M198 180l10-22M246 180l-10-22"
        strokeWidth="5"
        className="fill-none stroke-stone-400 dark:stroke-stone-500"
      />
      <g className="ill-float">
        <path
          d="M212 146c0 9 5 14 10 20 5-6 10-11 10-20z"
          className="ill-spark fill-brand-300 dark:fill-brand-700"
        />
        <path d="M203 104l-16 20v20l18-8zM241 104l16 20v20l-18-8z" className={ACCENT} />
        <path
          d="M222 24c17 16 22 38 22 62 0 22-3 44-8 60h-28c-5-16-8-38-8-60 0-24 5-46 22-62z"
          className={CARD}
        />
        <path d="M222 24c9 8 14 18 18 30h-36c4-12 9-22 18-30z" className={ACCENT} />
        <circle
          cx="222"
          cy="82"
          r="11"
          className="fill-brand-tint stroke-brand-500"
          strokeWidth="4"
        />
        <rect x="212" y="110" width="20" height="6" rx="3" className={LINE} />
        <rect x="212" y="122" width="20" height="6" rx="3" className={LINE} />
      </g>
      <Character x={96} y={92} hair="bun" shirt="deep" skin="deep" look={3} standing>
        <g transform="translate(-15 12)">
          <Arm elbow={[-7, 20]} hand={[14, 24]} shirt="deep" skin="deep" />
        </g>
        <rect
          x="-6"
          y="20"
          width="26"
          height="32"
          rx="4"
          transform="rotate(8 7 36)"
          className="fill-surface stroke-stone-400"
        />
        <path d="M2 30l13 2M1 37l13 2M0 44l8 1" className="fill-none stroke-brand-500" />
        <g transform="translate(15 12)">
          <g className="ill-wave">
            <Arm elbow={[19, 2]} hand={[36, -16]} shirt="deep" skin="deep" />
          </g>
        </g>
      </Character>
    </>
  ),
  // The delivery board has its columns, but no Feature is moving through them.
  pipeline: (
    <>
      <Halo />
      <Ground />
      <path
        d="M66 178l14-44M194 178l-14-44"
        strokeWidth="5"
        className="fill-none stroke-stone-400 dark:stroke-stone-500"
      />
      <rect x="36" y="26" width="188" height="110" rx="12" className={CARD} />
      {[50, 108, 166].map((x, column) => (
        <g key={x}>
          <rect x={x} y="40" width="44" height="8" rx="4" className={ACCENT} />
          <g strokeDasharray="4 4" className={EMPTY}>
            <rect x={x} y="58" width="44" height="26" rx="6" />
            {column < 2 && <rect x={x} y="92" width="44" height="26" rx="6" />}
          </g>
        </g>
      ))}
      <Character x={264} y={92} hair="short" shirt="accent" look={-3} glasses standing>
        <g transform="translate(15 12)">
          <Arm elbow={[16, 14]} hand={[3, 30]} shirt="accent" skin="light" />
        </g>
        <g transform="translate(-15 12)">
          <g className="ill-wave ill-late">
            <rect
              x="-74"
              y="-18"
              width="44"
              height="28"
              rx="6"
              className="fill-brand-tint stroke-brand-500"
            />
            <rect x="-66" y="-10" width="26" height="5" rx="2.5" className={ACCENT} />
            <rect x="-66" y="0" width="16" height="5" rx="2.5" className={ACCENT} />
            <Arm elbow={[-16, 6]} hand={[-32, -4]} shirt="accent" skin="light" />
          </g>
        </g>
      </Character>
    </>
  ),
  // The barrier is carried away and the road is open.
  'clear-road': (
    <>
      <Halo />
      <Ground />
      <path d="M198 60h12l66 122H142z" className="fill-stone-300 dark:fill-stone-700" />
      <path
        d="M204 70v10M205 92v14M207 120v18M209 152v22"
        strokeWidth="5"
        className="stroke-surface dark:stroke-stone-400"
      />
      <g className="ill-float">
        <path
          d="M204 24a15 15 0 0 1 15 15c0 11-15 23-15 23s-15-12-15-23a15 15 0 0 1 15-15z"
          className={ACCENT}
        />
        <Check x={204} y={39} />
      </g>
      <Character x={100} y={92} hair="curly" shirt="deep" look={3} standing>
        <g className="ill-nod">
          <g transform="rotate(-8 -4 38)">
            <rect x="-62" y="24" width="104" height="22" rx="5" className={CARD} />
            <path
              d="M-46 24h16l-12 22h-16zM-14 24H2l-12 22h-16zM18 24h16l-12 22H6z"
              className={ACCENT}
            />
          </g>
          <g transform="translate(-15 12)">
            <Arm elbow={[-13, 14]} hand={[-12, 32]} shirt="deep" skin="light" />
          </g>
          <g transform="translate(15 12)">
            <Arm elbow={[13, 12]} hand={[6, 26]} shirt="deep" skin="light" />
          </g>
        </g>
      </Character>
    </>
  ),
  // Reading the map at a signpost that does not name this page.
  lost: (
    <>
      <Halo />
      <Ground />
      <path d="M234 182V44" strokeWidth="7" className="stroke-stone-400 dark:stroke-stone-500" />
      <g className="ill-float">
        <path d="M204 50h56l14 13-14 13h-56a5 5 0 0 1-5-5V55a5 5 0 0 1 5-5z" className={ACCENT} />
        <rect x="212" y="60" width="38" height="6" rx="3" className="fill-primary-foreground" />
      </g>
      <g className="ill-float ill-late">
        <path d="M262 88h-52l-14 13 14 13h52a5 5 0 0 0 5-5V93a5 5 0 0 0-5-5z" className={CARD} />
        <rect x="216" y="98" width="36" height="6" rx="3" className={LINE} />
      </g>
      <g className="ill-spark fill-none stroke-brand-500" strokeWidth="4">
        <path d="M146 34a8 8 0 1 1 11 7.500c-3 1.5-3.5 3.5-3.5 6.5" />
        <path d="M153.5 57v.1" strokeWidth="5" />
      </g>
      <Character
        x={106}
        y={92}
        hair="long"
        shirt="accent"
        skin="deep"
        look={0}
        mood="puzzled"
        standing
      >
        <g className="ill-nod">
          <g transform="translate(-15 12)">
            <Arm elbow={[-14, 14]} hand={[-13, 24]} shirt="accent" skin="deep" />
          </g>
          <g transform="translate(15 12)">
            <Arm elbow={[14, 14]} hand={[13, 24]} shirt="accent" skin="deep" />
          </g>
          <path
            d="M-30 22l20 6 20-6 20 6v32l-20-6-20 6-20-6z"
            className="fill-surface stroke-stone-400"
          />
          <path
            d="M-10 28v32M10 22v32"
            className="fill-none stroke-stone-300 dark:stroke-stone-600"
          />
          <path
            d="M-23 46c8-10 16 6 24-6s12 2 20-3"
            strokeDasharray="3 4"
            className="fill-none stroke-brand-500"
          />
          <circle cx="23" cy="37" r="3" className="fill-brand-800 dark:fill-brand-500" />
        </g>
      </Character>
    </>
  ),
  // The message has just left the hand.
  sent: (
    <>
      <Halo />
      <Ground />
      <path
        d="M134 74c24 30 52 26 62 4s-20-24-18-4 30 18 48-14"
        strokeDasharray="3 7"
        className="fill-none stroke-brand-500"
      />
      <g transform="translate(252 46)">
        <g className="ill-fly">
          <path d="M-32 6L34-22 12 28-4 13z" className={ACCENT} />
          <path d="M34-22L-4 13-5 32 4 20z" className="fill-brand-800 dark:fill-brand-700" />
          <path d="M34-22L-4 13" className={INK} strokeWidth="1.5" />
        </g>
      </g>
      <Character x={92} y={92} hair="short" shirt="deep" look={3} standing>
        <g transform="translate(-15 12)">
          <Arm elbow={[-9, 18]} hand={[-6, 38]} shirt="deep" skin="light" />
        </g>
        <g transform="translate(15 12)">
          <g className="ill-wave">
            <Arm elbow={[16, -4]} hand={[28, -28]} shirt="deep" skin="light" />
          </g>
        </g>
      </Character>
      <g className="ill-float ill-late">
        <rect x="196" y="116" width="72" height="46" rx="8" className={CARD} />
        <path d="M198 120l34 24 34-24" className="fill-none stroke-brand-500" />
      </g>
    </>
  ),
};
