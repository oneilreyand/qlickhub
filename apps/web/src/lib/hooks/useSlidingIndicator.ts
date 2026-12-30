import { useLayoutEffect, useRef } from 'react';

type Axis = 'x' | 'y';

/**
 * Moves one shared highlight under the active item of a menu or tab list.
 *
 * The active item keeps its own background until the highlight has been measured
 * (`data-slide="ready"` on the container, see index.css), so nothing is lost when the list is
 * hidden or cannot be measured. The highlight slides only when `activeKey` changes; first paint
 * and resizes place it without animation.
 */
export function useSlidingIndicator<
  C extends HTMLElement = HTMLElement,
  I extends HTMLElement = HTMLElement,
>(activeKey: string, activeSelector: string, axis: Axis) {
  const containerRef = useRef<C | null>(null);
  const indicatorRef = useRef<I>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const indicator = indicatorRef.current;
    if (!container || !indicator) return undefined;

    const place = (animate: boolean) => {
      const active = container.querySelector<HTMLElement>(activeSelector);
      const size = active ? (axis === 'x' ? active.offsetWidth : active.offsetHeight) : 0;
      if (!active || size === 0) {
        delete container.dataset.slide;
        return;
      }
      const slides = animate && container.dataset.slide === 'ready';
      if (!slides) indicator.style.transition = 'none';
      if (axis === 'x') {
        indicator.style.width = `${size}px`;
        indicator.style.transform = `translateX(${active.offsetLeft}px)`;
      } else {
        indicator.style.height = `${size}px`;
        indicator.style.transform = `translateY(${active.offsetTop}px)`;
      }
      container.dataset.slide = 'ready';
      if (!slides) {
        void indicator.offsetWidth; // apply the position before transitions come back
        indicator.style.transition = '';
      }
    };

    place(true);
    if (typeof ResizeObserver === 'undefined') return undefined;

    // observe() always reports once; that first report must not cut the slide short.
    let isFirstReport = true;
    const observer = new ResizeObserver(() => {
      if (isFirstReport) {
        isFirstReport = false;
        return;
      }
      place(false);
    });
    observer.observe(container);
    for (const child of container.children) {
      if (child !== indicator) observer.observe(child);
    }
    return () => observer.disconnect();
  }, [activeKey, activeSelector, axis]);

  return { containerRef, indicatorRef };
}
