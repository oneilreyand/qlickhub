import React from 'react';
import { twMerge } from 'tailwind-merge';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'destructive' | 'outline' | 'ghost' | 'link';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      children,
      className = '',
      disabled,
      ...props
    },
    ref,
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-semibold rounded-xl transition-[color,background-color,border-color,box-shadow,opacity,transform] duration-150 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-50 disabled:pointer-events-none select-none cursor-pointer';

    const sizeStyles =
      variant === 'link'
        ? {
            sm: 'min-h-0 px-0 text-xs gap-1',
            md: 'min-h-0 px-0 text-sm gap-1.5',
            lg: 'min-h-0 px-0 text-base gap-2',
          }
        : {
            sm: 'min-h-[44px] px-3.5 text-xs gap-1.5',
            md: 'min-h-[44px] px-4 text-sm gap-2',
            lg: 'min-h-[48px] px-6 text-base gap-2.5',
          };

    const variantStyles = {
      primary:
        'bg-[#B1E743] text-[#141413] font-bold shadow-xs hover:bg-[#9ed434] active:bg-[#8cc026] dark:bg-[#B1E743] dark:text-[#141413] dark:hover:bg-[#9ed434] dark:active:bg-[#8cc026]',
      secondary:
        'bg-stone-100 text-stone-800 hover:bg-stone-200 active:bg-stone-300 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700',
      destructive:
        'bg-rose-600 text-white shadow-sm hover:bg-rose-700 active:bg-rose-800 dark:bg-rose-600 dark:hover:bg-rose-500',
      outline:
        'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 dark:hover:border-stone-700',
      ghost:
        'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100',
      link: 'font-normal text-left text-stone-700 underline-offset-2 hover:underline dark:text-stone-300',
    };

    return (
      <button
        ref={ref}
        className={twMerge(
          baseStyles,
          variant !== 'link' && 'motion-safe:active:scale-[0.98]',
          sizeStyles[size],
          variantStyles[variant],
          className,
        )}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : leftIcon ? (
          <span className="inline-flex items-center justify-center shrink-0 self-center leading-none">
            {leftIcon}
          </span>
        ) : null}
        {children && (
          <span className="inline-flex items-center justify-center leading-normal select-none min-w-0 max-w-full">
            {children}
          </span>
        )}
        {!isLoading && rightIcon && (
          <span className="inline-flex items-center justify-center shrink-0 self-center leading-none">
            {rightIcon}
          </span>
        )}
      </button>
    );
  },
);

Button.displayName = 'Button';
