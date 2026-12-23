import React from 'react';

/** Deskripsi Test Case apa adanya (baris baru dipertahankan), mis. Given/When/Then. */
export const TestCaseDescription: React.FC<{ description?: string | null }> = ({ description }) =>
  description?.trim() ? (
    <div>
      <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">Deskripsi</p>
      <p className="mt-1 whitespace-pre-line break-words text-sm text-stone-800 dark:text-stone-200">
        {description.trim()}
      </p>
    </div>
  ) : null;
