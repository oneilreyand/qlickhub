import React from 'react';

export interface CharacterCountProps {
  id?: string;
  length: number;
  limit: number;
  className?: string;
}

const format = (value: number) => value.toLocaleString('id-ID');

/**
 * Shows how much of a limited text field is used. The alert text stays the same while the user
 * types, so a screen reader announces the overflow once instead of on every key press.
 */
export const CharacterCount: React.FC<CharacterCountProps> = ({
  id,
  length,
  limit,
  className = '',
}) => {
  const excess = length - limit;
  return (
    <div
      id={id}
      className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] ${className}`}
    >
      {excess > 0 ? (
        <p role="alert" className="font-medium text-rose-600 dark:text-rose-400">
          Teks melebihi batas {format(limit)} karakter.
        </p>
      ) : null}
      <p
        className={`ml-auto ${
          excess > 0
            ? 'font-medium text-rose-600 dark:text-rose-400'
            : 'text-stone-500 dark:text-stone-400'
        }`}
      >
        {format(length)} / {format(limit)} karakter
        {excess > 0 ? ` · kurangi ${format(excess)}` : ''}
      </p>
    </div>
  );
};
