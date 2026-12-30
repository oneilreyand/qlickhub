import React, { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Illustration } from '../atoms/Illustration';
import type { LoginSceneName } from '../atoms/IllustrationLoginScenes';

const SLIDES: { name: LoginSceneName; title: string }[] = [
  { name: 'login-team', title: 'PO, Developer, dan QA bekerja di satu alur' },
  { name: 'login-board', title: 'Papan kerja dengan Task yang berpindah tahap' },
  { name: 'login-night', title: 'Bekerja tenang di meja pada malam hari' },
  { name: 'login-launch', title: 'Tim merayakan rilis yang meluncur' },
];
const SLIDE_MS = 7000;

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The drawings on the login panel, one at a time. It moves on by itself, so it always has a pause
 * button (WCAG 2.2.2), holds while pointed at or focused, and starts paused for reduced motion.
 * The panel is navy in both themes, hence the `dark` tokens.
 */
export const LoginShowcase: React.FC = () => {
  const [active, setActive] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(() => !prefersReducedMotion());
  const [isHeld, setIsHeld] = useState(false);

  const show = (index: number) => {
    if (index === active) return;
    setPrevious(active);
    setActive(index);
  };

  useEffect(() => {
    if (!isPlaying || isHeld) return undefined;
    const timer = window.setTimeout(() => {
      setPrevious(active);
      setActive((active + 1) % SLIDES.length);
    }, SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [active, isPlaying, isHeld]);

  return (
    <section
      aria-roledescription="karusel"
      aria-label="Tentang Qlick Hub"
      className="dark flex min-h-0 flex-1 flex-col"
      onMouseEnter={() => setIsHeld(true)}
      onMouseLeave={() => setIsHeld(false)}
      onFocus={() => setIsHeld(true)}
      onBlur={() => setIsHeld(false)}
    >
      <div className={`relative min-h-0 flex-1 ${isPlaying ? 'ill-playing' : 'ill-paused'}`}>
        {SLIDES.map(({ name, title }, index) => {
          const isActive = index === active;
          const position = isActive
            ? 'translate-x-0 opacity-100'
            : index === previous
              ? '-translate-x-full opacity-0'
              : 'invisible translate-x-full opacity-0';
          return (
            <div
              key={name}
              aria-hidden={!isActive}
              className={`absolute inset-0 motion-safe:transition motion-safe:duration-700 motion-safe:ease-out ${position}`}
            >
              {/* A new key restarts the drawing's own motion each time it comes into view. */}
              <Illustration key={isActive ? 'on' : 'off'} name={name} title={title} />
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-center">
        {SLIDES.map(({ name, title }, index) => (
          <button
            key={name}
            type="button"
            onClick={() => show(index)}
            aria-label={`Gambar ${index + 1} dari ${SLIDES.length}: ${title}`}
            aria-current={index === active}
            className="group grid h-11 w-11 place-items-center rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
          >
            <span
              className={`h-1.5 rounded-full transition-all ${
                index === active
                  ? 'w-8 bg-brand-500'
                  : 'w-4 bg-muted-foreground group-hover:bg-foreground'
              }`}
            />
          </button>
        ))}
        <button
          type="button"
          onClick={() => setIsPlaying((value) => !value)}
          aria-label={isPlaying ? 'Jeda gambar' : 'Putar gambar'}
          className="grid h-11 w-11 place-items-center rounded-xl text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
      </div>
    </section>
  );
};
