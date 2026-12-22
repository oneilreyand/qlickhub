import React from 'react';
import { twMerge } from 'tailwind-merge';
import { CharacterCount } from './CharacterCount';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  /**
   * Shows a counter and marks the field invalid past this length. Unlike the native `maxLength`,
   * pasted text is never cut silently; the form decides what to do with text that is too long.
   */
  characterLimit?: number;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, className = '', id, characterLimit, ...props }, ref) => {
    const textareaId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
    const length = String(props.value ?? '').trim().length;
    const isTooLong = characterLimit !== undefined && length > characterLimit;
    const countId = characterLimit !== undefined && textareaId ? `${textareaId}-count` : undefined;
    return (
      <div className="w-full">
        {label ? (
          <label
            htmlFor={textareaId}
            className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
          >
            {label}
          </label>
        ) : null}
        <textarea
          id={textareaId}
          ref={ref}
          className={twMerge(
            'w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/10 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:focus:border-brand-500 dark:focus:ring-brand-500/20',
            error || isTooLong
              ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
              : '',
            className,
          )}
          aria-invalid={isTooLong || undefined}
          aria-describedby={countId}
          {...props}
        />
        {characterLimit !== undefined ? (
          <CharacterCount id={countId} length={length} limit={characterLimit} className="mt-1" />
        ) : null}
        {error ? <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p> : null}
      </div>
    );
  },
);

Textarea.displayName = 'Textarea';
