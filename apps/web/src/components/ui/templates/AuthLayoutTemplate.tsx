import React from 'react';

export interface AuthLayoutTemplateProps {
  /** `centered` for standalone auth flows; `split` for Login with hero showcase. */
  variant?: 'centered' | 'split';
  /** Desktop left-column hero (rendered inside `split` layout). */
  hero?: React.ReactNode;
  /** Mobile banner displayed above the card on `< lg` viewports. */
  mobileBanner?: React.ReactNode;
  /** Card width constraint; defaults to `max-w-md`. */
  cardMaxWidthClassName?: string;
  children: React.ReactNode;
}

/**
 * AuthLayoutTemplate (Templates Layer)
 * Shared Light/Dark responsive shell and card surface for unauthenticated flows
 * (`/login`, `/forgot-password`, `/reset-password`).
 */
export const AuthLayoutTemplate: React.FC<AuthLayoutTemplateProps> = ({
  variant = 'centered',
  hero,
  mobileBanner,
  cardMaxWidthClassName = 'max-w-md',
  children,
}) => {
  const cardSurface = `w-full ${cardMaxWidthClassName} rounded-[24px] border border-stone-200/80 bg-white p-6 shadow-xl shadow-stone-200/50 relative z-10 dark:border-stone-800 dark:bg-stone-900/90 dark:shadow-black/40 sm:p-8`;

  if (variant === 'split') {
    return (
      <div className="min-h-screen w-full bg-canvas text-foreground flex flex-col lg:flex-row overflow-x-hidden select-none">
        {hero}
        <div className="flex-1 flex flex-col justify-center items-center p-4 sm:p-8 lg:p-12 relative z-10 overflow-y-auto min-h-screen">
          <div className="absolute top-1/4 right-1/4 w-96 h-96 rounded-full bg-primary/10 dark:bg-primary/5 blur-3xl pointer-events-none" />
          <div className="absolute bottom-1/4 right-1/3 w-80 h-80 rounded-full bg-primary/20 dark:bg-primary/5 blur-3xl pointer-events-none" />
          {mobileBanner}
          <div className={`${cardSurface} space-y-6`}>{children}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-screen bg-canvas text-foreground flex items-center justify-center p-4 sm:p-6 select-none relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-primary/20 dark:bg-primary/10 blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-80 h-80 rounded-full bg-primary/10 dark:bg-primary/5 blur-3xl pointer-events-none" />
      <div className={`${cardSurface} space-y-6`}>{children}</div>
    </div>
  );
};
