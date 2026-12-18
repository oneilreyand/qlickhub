import React from 'react';
import { twMerge } from 'tailwind-merge';

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactNode;
}

export const Card = React.forwardRef<HTMLElement, CardProps>(
  ({ children, className = '', ...props }, ref) => (
    <section
      ref={ref}
      className={twMerge(
        'rounded-2xl border border-stone-200/80 bg-white text-stone-900 shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19] dark:text-stone-100',
        className,
      )}
      {...props}
    >
      {children}
    </section>
  ),
);

Card.displayName = 'Card';
