import React from 'react';

export interface InlineCodeTextProps {
  text: string;
}

/**
 * Plain message text where `backtick` spans render as code chips (UXP-4b). Handoff notes often
 * name endpoints or fields; without this the backticks are printed literally. No HTML is parsed.
 */
export const InlineCodeText: React.FC<InlineCodeTextProps> = ({ text }) => {
  const parts = text.split(/(`[^`\n]+`)/g);
  return (
    <>
      {parts.map((part, index) =>
        part.length > 2 && part.startsWith('`') && part.endsWith('`') ? (
          <code
            key={index}
            className="rounded bg-stone-200/70 px-1 py-0.5 font-mono text-[0.85em] text-stone-800 dark:bg-stone-800 dark:text-stone-200"
          >
            {part.slice(1, -1)}
          </code>
        ) : (
          <React.Fragment key={index}>{part}</React.Fragment>
        ),
      )}
    </>
  );
};
