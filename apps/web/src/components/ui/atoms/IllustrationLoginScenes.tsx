import React, { useId } from 'react';
import { Arm, Character, type CharacterProps } from './Character';
import { ACCENT, INK, Laptop } from './IllustrationParts';

/**
 * The four login drawings. They are always on the navy login panel, so `Illustration` renders them
 * with the dark tokens in both themes. Yellow is light and fire here, not a status.
 */
export type LoginSceneName = 'login-team' | 'login-board' | 'login-night' | 'login-launch';

const STEPS = [
  { x: 120, d: 'M-10-14h13l8 8v20h-21zM-4 1h9M-4 8h9' },
  { x: 300, d: 'M-6-10l-10 10 10 10M6-10l10 10-10 10' },
  { x: 480, d: 'M0-16l14 5v10c0 9-6 14-14 18-8-4-14-9-14-18v-10zM-6 0l4 5 8-9' },
];

const CREW: (Pick<CharacterProps, 'x' | 'hair' | 'shirt' | 'look'> & {
  skin: 'light' | 'deep';
  side: 1 | -1;
})[] = [
  { x: 110, hair: 'long', shirt: 'accent', skin: 'light', look: 2, side: -1 },
  { x: 208, hair: 'curly', shirt: 'plain', skin: 'deep', look: 1, side: -1 },
  { x: 398, hair: 'bun', shirt: 'accent', skin: 'deep', look: -1, side: 1 },
  { x: 494, hair: 'short', shirt: 'deep', skin: 'light', look: -2, side: 1 },
];

const GLASS = 'fill-white/10 stroke-white/25';
const Tick: React.FC<{ x: number; y: number; r?: number }> = ({ x, y, r = 16 }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} className={ACCENT} />
    <path d="M-7 0l5 5 9-10" strokeWidth="3.5" className={INK} />
  </g>
);
const Doc: React.FC<{ x: number; y: number; w: number; h: number }> = ({ x, y, w, h }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect width={w} height={h} rx="5" className="fill-foreground" />
    <path
      d={`M8 13h${w - 18}M8 22h${w - 16}M8 31h${w - 24}`}
      strokeWidth="3.5"
      className="fill-none stroke-brand-500"
    />
  </g>
);
const Stars = () => (
  <g className="fill-white/60">
    {[
      [60, 150, 2],
      [130, 100, 3],
      [210, 170, 2],
      [400, 90, 3],
      [470, 190, 2],
      [540, 120, 3],
      [80, 300, 2],
      [530, 310, 2.5],
      [330, 120, 2],
      [180, 260, 2],
      [430, 270, 2],
      [50, 430, 2.5],
      [560, 420, 2],
    ].map(([x, y, r], i) => (
      <circle key={i} cx={x} cy={y} r={r} className={i % 2 ? 'ill-spark ill-late' : 'ill-spark'} />
    ))}
  </g>
);

const Team = () => (
  <>
    <circle cx="300" cy="325" r="212" className="fill-brand-500/10" />
    <path
      d="M130 170h340"
      strokeWidth="4"
      strokeDasharray="2 12"
      className="ill-dash fill-none stroke-brand-500"
    />
    {STEPS.map(({ x, d }) => (
      <g key={x} transform={`translate(${x} 170)`}>
        <rect x="-34" y="-34" width="68" height="68" rx="20" className="fill-sidebar" />
        <rect x="-34" y="-34" width="68" height="68" rx="20" className={ACCENT} />
        <path d={d} strokeWidth="4" className={INK} />
      </g>
    ))}
    <ellipse cx="300" cy="520" rx="260" ry="16" className="fill-white/10" />
    <Character x={118} y={338} scale={2} hair="long" shirt="accent" look={2} standing>
      <g transform="translate(-15 12)">
        <Arm elbow={[-9, 18]} hand={[-4, 36]} shirt="accent" skin="light" />
      </g>
      <g transform="translate(15 12)">
        <g className="ill-wave">
          <g transform="translate(24 -12)">
            <Doc x={0} y={0} w={24} h={30} />
          </g>
          <Arm elbow={[14, 14]} hand={[28, 8]} shirt="accent" skin="light" />
        </g>
      </g>
    </Character>
    <Character
      x={300}
      y={338}
      scale={2}
      hair="curly"
      shirt="plain"
      skin="deep"
      look={0}
      glasses
      standing
    >
      <g transform="translate(-15 12)">
        <Arm elbow={[-13, 20]} hand={[4, 28]} shirt="plain" skin="deep" />
      </g>
      <g transform="translate(0 50)">
        <Laptop x={0} y={0} />
      </g>
      <g transform="translate(15 12)">
        <Arm elbow={[13, 20]} hand={[-4, 28]} shirt="plain" skin="deep" />
      </g>
    </Character>
    <Character x={482} y={338} scale={2} hair="short" shirt="deep" look={-2} standing>
      <g transform="translate(15 12)">
        <Arm elbow={[16, 14]} hand={[3, 30]} shirt="deep" skin="light" />
      </g>
      <g transform="translate(-15 12)">
        <g className="ill-wave">
          <g transform="translate(-27 -14) scale(.62)">
            <Tick x={0} y={0} r={20} />
          </g>
          <Arm elbow={[-14, 12]} hand={[-22, -4]} shirt="deep" skin="light" />
        </g>
      </g>
    </Character>
  </>
);

const Board = () => (
  <>
    <circle cx="300" cy="328" r="212" className="fill-brand-500/10" />
    <g transform="translate(300 335) rotate(-7)">
      <rect
        x="-236"
        y="-170"
        width="472"
        height="330"
        rx="22"
        strokeWidth="2.5"
        className="fill-sidebar stroke-white/25"
      />
      <rect x="-236" y="-170" width="472" height="330" rx="22" className="fill-white/5" />
      <path d="M-150-170v330" strokeWidth="2" className="stroke-white/15" />
      <rect x="-216" y="-148" width="26" height="26" rx="8" className={ACCENT} />
      {[-96, -64, -32, 0].map((y, i) => (
        <rect
          key={y}
          x="-218"
          y={y}
          width="50"
          height="18"
          rx="7"
          className={i === 1 ? ACCENT : 'fill-white/15'}
        />
      ))}
      {[-132, -14, 104].map((x, c) => (
        <g key={x}>
          <rect x={x} y="-146" width="60" height="9" rx="4.5" className="fill-white/60" />
          {[0, 1, 2].slice(0, c === 1 ? 2 : 3).map((k) => (
            <g key={k} transform={`translate(${x} ${-122 + k * 84})`}>
              <rect width="106" height="70" rx="11" strokeWidth="1.5" className={GLASS} />
              <rect x="12" y="14" width="70" height="8" rx="4" className="fill-white/70" />
              <rect x="12" y="29" width="46" height="7" rx="3.5" className="fill-white/30" />
              <circle
                cx="20"
                cy="53"
                r="7"
                className={['fill-skin-light', 'fill-skin-deep', 'fill-brand-500'][(k + c) % 3]}
              />
              <rect
                x="60"
                y="47"
                width="34"
                height="12"
                rx="6"
                className={c === 2 ? ACCENT : 'fill-white/20'}
              />
            </g>
          ))}
        </g>
      ))}
    </g>
    <g className="ill-drag">
      <g transform="translate(300 402) rotate(5)">
        <rect width="142" height="92" rx="15" className={ACCENT} />
        <rect x="16" y="18" width="88" height="10" rx="5" className="fill-primary-foreground" />
        <rect x="16" y="37" width="56" height="8" rx="4" className="fill-primary-foreground/40" />
        <circle cx="27" cy="69" r="10" className="fill-skin-light" />
        <path d="M112 66l8 32 7-12 14-3z" strokeWidth="3" className="fill-white stroke-sidebar" />
      </g>
    </g>
    <g className="ill-float ill-late">
      <g transform="translate(424 120)">
        <rect width="132" height="50" rx="25" className="fill-white" />
        <Tick x={26} y={25} r={14} />
        <rect x="50" y="20" width="62" height="9" rx="4.5" className="fill-stone-400" />
      </g>
    </g>
    <g className="ill-float">
      <g transform="translate(36 480)">
        <rect width="150" height="50" rx="25" className="fill-white" />
        <circle cx="26" cy="25" r="14" className="fill-warning" />
        <path d="M26 17v9M26 32v.1" strokeWidth="4" className={INK} />
        <rect x="50" y="20" width="78" height="9" rx="4.5" className="fill-stone-400" />
      </g>
    </g>
  </>
);

const Night = () => {
  const clipId = useId();
  return (
    <>
      <rect x="92" y="112" width="416" height="280" rx="20" className="fill-brand-900/60" />
      <clipPath id={clipId}>
        <rect x="92" y="112" width="416" height="280" rx="20" />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <circle cx="430" cy="176" r="34" className="fill-foreground" />
        <circle cx="416" cy="168" r="30" className="fill-brand-900" />
        <g className="fill-white/80">
          {[
            [130, 150, 2.5],
            [190, 184, 2],
            [250, 140, 2.5],
            [330, 170, 2],
            [360, 136, 2.5],
            [476, 236, 2],
            [150, 232, 2],
          ].map(([x, y, r], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={r}
              className={i % 2 ? 'ill-spark ill-late' : 'ill-spark'}
            />
          ))}
        </g>
        {[
          [92, 290, 60],
          [150, 250, 54],
          [204, 300, 50],
          [356, 270, 56],
          [412, 236, 50],
          [462, 290, 56],
        ].map(([x, y, w], i) => (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={w}
              height="170"
              className={i % 2 ? 'fill-brand-800' : 'fill-sidebar'}
            />
            {[0, 1, 2].map((r) =>
              [0, 1].map((c) => (
                <rect
                  key={r + '-' + c}
                  x={x + 11 + c * 21}
                  y={y + 14 + r * 26}
                  width="11"
                  height="13"
                  rx="2"
                  className={(r + c + i) % 3 ? 'fill-white/15' : 'fill-warning'}
                />
              )),
            )}
          </g>
        ))}
      </g>
      <path d="M300 112v280M92 252h416" strokeWidth="6" className="stroke-white/25" />
      <rect
        x="92"
        y="112"
        width="416"
        height="280"
        rx="20"
        strokeWidth="8"
        className="fill-none stroke-white/30"
      />
      <path d="M470 418l-84 104h168z" className="fill-warning/15" />
      <path
        d="M470 522v-60l-24-44M446 418l24-20"
        strokeWidth="7"
        className="fill-none stroke-stone-400"
      />
      <path d="M440 426a34 34 0 0 1 60-8z" className="fill-warning" />
      <g transform="translate(108 520)">
        <path
          d="M0-34C-6-70-34-76-42-96 -18-96 2-76 2-40M4-34C4-80 30-92 50-104 50-74 28-60 10-34M2-36C-4-90 6-110 12-128 26-104 18-70 8-36"
          className="fill-brand-700"
        />
        <path d="M-22-38h48l-6 38h-36z" className="fill-stone-300" />
      </g>
      <Character x={290} y={376} scale={2.3} hair="short" shirt="accent" glasses look={0}>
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
      <g transform="translate(290 520) scale(2.3)">
        <Laptop x={0} y={0} />
      </g>
      <g transform="translate(398 520)">
        <path d="M-14 0c-6-40 2-60 18-62h10c14 4 20 26 18 62z" className="fill-stone-200" />
        <path d="M-6-60l-2-26 13 10h12l13-10-2 26a18 16 0 0 1-34 0z" className="fill-stone-200" />
        <g className="ill-blink">
          <path d="M3-62v5M19-62v5" strokeWidth="3" className="stroke-sidebar" />
        </g>
        <path
          d="M32-4c22 0 24-22 14-30"
          strokeWidth="8"
          className="ill-nod fill-none stroke-stone-200"
        />
        <path d="M9-52h4" strokeWidth="3" className="stroke-brand-800" />
      </g>
      <rect x="20" y="520" width="560" height="14" rx="7" className="fill-brand-700" />
    </>
  );
};

const Launch = () => (
  <>
    <Stars />
    <circle cx="486" cy="176" r="40" className="fill-brand-800" />
    <ellipse
      cx="486"
      cy="176"
      rx="66"
      ry="13"
      strokeWidth="6"
      transform="rotate(-18 486 176)"
      className="fill-none stroke-brand-500"
    />
    <path d="M286 330c-4 70-24 120-60 170h148c-36-50-56-100-60-170z" className="fill-white/15" />
    <path
      d="M60 500c0-26 108-46 240-46s240 20 240 46c0 24-90 48-240 48S60 524 60 500z"
      className="fill-brand-900"
    />
    <ellipse cx="300" cy="490" rx="226" ry="28" className="fill-brand-800" />
    <g transform="translate(300 128)">
      <g className="ill-rise">
        <g transform="scale(1.5) translate(-222 -24)">
          <path d="M210 146c0 18 7 28 12 40 5-12 12-22 12-40z" className="ill-spark fill-warning" />
          <path d="M203 104l-16 20v20l18-8zM241 104l16 20v20l-18-8z" className={ACCENT} />
          <path
            d="M222 24c17 16 22 38 22 62 0 22-3 44-8 60h-28c-5-16-8-38-8-60 0-24 5-46 22-62z"
            className="fill-foreground"
          />
          <path d="M222 24c9 8 14 18 18 30h-36c4-12 9-22 18-30z" className={ACCENT} />
          <circle
            cx="222"
            cy="82"
            r="11"
            strokeWidth="4"
            className="fill-sidebar stroke-brand-500"
          />
          <path
            d="M216 116l4.500 4.500 8-9"
            strokeWidth="3.500"
            className="fill-none stroke-brand-600"
          />
        </g>
      </g>
    </g>
    {CREW.map(({ x, hair, shirt, skin, look, side }, i) => (
      <Character
        key={x}
        x={x}
        y={420 + (i % 3 ? 14 : 0)}
        scale={1.35}
        hair={hair}
        shirt={shirt}
        skin={skin}
        look={look}
        standing
      >
        <g transform={`translate(${15 * side} 12)`}>
          <Arm elbow={[9 * side, 18]} hand={[6 * side, 38]} shirt={shirt} skin={skin} />
        </g>
        <g transform={`translate(${-15 * side} 12)`}>
          <g className={'ill-wave' + (i % 2 ? ' ill-late' : '')}>
            <Arm elbow={[-12 * side, -8]} hand={[-14 * side, -34]} shirt={shirt} skin={skin} />
          </g>
        </g>
      </Character>
    ))}
  </>
);

export const loginScenes: Record<LoginSceneName, React.ReactNode> = {
  'login-team': <Team />,
  'login-board': <Board />,
  'login-night': <Night />,
  'login-launch': <Launch />,
};
