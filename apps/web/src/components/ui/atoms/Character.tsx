import React from 'react';

export type HairStyle = 'short' | 'long' | 'bun' | 'curly';
export type SkinTone = 'light' | 'deep';
export type ShirtTone = 'accent' | 'deep' | 'plain';

const HAIR = 'fill-sidebar dark:fill-skin-hair';
const PANTS = 'fill-none stroke-sidebar dark:stroke-stone-600';
const SKIN: Record<SkinTone, string> = { light: 'fill-skin-light', deep: 'fill-skin-deep' };
const SHIRT_FILL: Record<ShirtTone, string> = {
  accent: 'fill-brand-500',
  deep: 'fill-brand-800 dark:fill-brand-700',
  plain: 'fill-stone-300 dark:fill-stone-400',
};
const SHIRT_STROKE: Record<ShirtTone, string> = {
  accent: 'stroke-brand-500',
  deep: 'stroke-brand-800 dark:stroke-brand-700',
  plain: 'stroke-stone-300 dark:stroke-stone-400',
};

/** A sleeve drawn as one thick line that ends in a hand. Coordinates start at the shoulder. */
export const Arm: React.FC<{
  elbow: [number, number];
  hand: [number, number];
  shirt: ShirtTone;
  skin: SkinTone;
}> = ({ elbow, hand, shirt, skin }) => (
  <>
    <circle cx={hand[0]} cy={hand[1]} r="5.5" className={SKIN[skin]} />
    <path
      d={`M0 0L${elbow[0]} ${elbow[1]}L${elbow[0] + (hand[0] - elbow[0]) * 0.72} ${elbow[1] + (hand[1] - elbow[1]) * 0.72}`}
      strokeWidth="10"
      className={`fill-none ${SHIRT_STROKE[shirt]}`}
    />
  </>
);

const HairFront: React.FC<{ style: HairStyle }> = ({ style }) => {
  if (style === 'curly') {
    return (
      <g className={HAIR}>
        <circle cx="-10" cy="-31" r="6.5" />
        <circle cx="-3" cy="-36" r="7" />
        <circle cx="6" cy="-35" r="7" />
        <circle cx="12" cy="-29" r="5.5" />
        <path d="M-14-22c0-9 4-13 14-13s14 4 14 13l-4-6h-20z" />
      </g>
    );
  }
  if (style === 'short') {
    return (
      <path
        d="M-14.5-19C-17-34-8-40 2-39.5 12-39 17-32 14.5-19 13-24 11.5-27 9-29 3-26-5-26-9-29-12-27-13.5-24-14.5-19z"
        className={HAIR}
      />
    );
  }
  return (
    <path
      d="M-14.5-17C-16-33-8-38 0-38S16-33 14.5-17C13-24 9-28 3-31-1-27-10-25-14.5-17z"
      className={HAIR}
    />
  );
};

export interface CharacterProps {
  /** Base of the neck. */
  x: number;
  y: number;
  scale?: number;
  hair: HairStyle;
  shirt: ShirtTone;
  skin?: SkinTone;
  /** Where the eyes look, in units; negative is left. */
  look?: number;
  mood?: 'happy' | 'puzzled' | 'calm';
  glasses?: boolean;
  standing?: boolean;
  /** Arms behind the body. */
  back?: React.ReactNode;
  /** Arms and props in front of the body. */
  children?: React.ReactNode;
}

const MOUTH = {
  happy: 'M-4.5-13q4.5 5 9 0',
  puzzled: 'M-3-11q3-2.5 6 0',
  calm: 'M-3-12h6',
};

export const Character: React.FC<CharacterProps> = ({
  x,
  y,
  scale = 1,
  hair,
  shirt,
  skin = 'light',
  look = 0,
  mood = 'happy',
  glasses,
  standing,
  back,
  children,
}) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`}>
    {standing && (
      <g>
        <path d="M-9 48l-1 34M9 48l1 34" strokeWidth="13" className={PANTS} />
        <path
          d="M-11 87h-5M11 87h5"
          strokeWidth="7"
          className="fill-none stroke-stone-400 dark:stroke-stone-500"
        />
      </g>
    )}
    {back}
    {hair === 'long' && (
      <path
        d="M-16-22C-17-37-8-40 0-40S17-37 16-22c0 11 1 16 4 24a8 8 0 0 1-8 7h-24a8 8 0 0 1-8-7c3-8 4-13 4-24z"
        className={HAIR}
      />
    )}
    {hair === 'bun' && <circle cx="0" cy="-41" r="7.5" className={HAIR} />}
    <path d="M-21 54V17A17 17 0 0 1-4 0h8a17 17 0 0 1 17 17v37z" className={SHIRT_FILL[shirt]} />
    <path d="M-5-9H5V1a5 5 0 0 1-10 0z" className={SKIN[skin]} />
    <g className={SKIN[skin]}>
      <circle cx="-13" cy="-19" r="3" />
      <circle cx="13" cy="-19" r="3" />
      <path d="M-13-23a13 13 0 0 1 26 0v5a13 13 0 0 1-26 0z" />
    </g>
    <HairFront style={hair} />
    <g transform={`translate(${look} -19)`}>
      <g className="ill-blink fill-sidebar">
        <ellipse cx="-5" cy="0" rx="1.7" ry="2.2" />
        <ellipse cx="5" cy="0" rx="1.7" ry="2.2" />
      </g>
    </g>
    <g className="fill-none stroke-sidebar" strokeWidth="1.5">
      <path d={MOUTH[mood]} transform={`translate(${look} 0)`} />
      {mood === 'puzzled' && (
        <path d="M-8-24.500l5-1.500M3-25.500l5 1" transform={`translate(${look} 0)`} />
      )}
      {glasses && (
        <g transform={`translate(${look} 0)`}>
          <circle cx="-5.5" cy="-19" r="4.7" />
          <circle cx="5.5" cy="-19" r="4.7" />
          <path d="M-.8-19h1.6" />
        </g>
      )}
    </g>
    {children}
  </g>
);
