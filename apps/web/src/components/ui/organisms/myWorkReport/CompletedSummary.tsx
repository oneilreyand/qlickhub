import React, { useState } from 'react';
import { Button } from '../../atoms/Button';
import { Card } from '../../atoms/Card';
import { Modal } from '../../molecules/Modal';
import type { CompletedGroupView, ReportTarget } from './types';

/** What was finished in the period; a chip opens the list behind the number. */
export const CompletedSummary: React.FC<{
  groups: CompletedGroupView[];
  onOpen: (target: ReportTarget) => void;
}> = ({ groups, onOpen }) => {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const open = groups.find((group) => group.key === openKey);
  const more = open ? open.count - open.items.length : 0;
  return (
    <Card
      aria-labelledby="my-report-completed-title"
      className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5 sm:px-6"
    >
      <h2
        id="my-report-completed-title"
        className="text-[17px] font-bold text-stone-900 dark:text-white"
      >
        Selesai di periode ini
      </h2>
      {groups.length === 0 ? (
        <p className="text-sm text-stone-500 dark:text-stone-400">Belum ada.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {groups.map((group) => (
            <li key={group.key}>
              <Button variant="outline" onClick={() => setOpenKey(group.key)}>
                {group.count} {group.noun}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <Modal
          isOpen
          onClose={() => setOpenKey(null)}
          title={`Selesai di periode ini: ${open.count} ${open.noun}`}
          description={
            more > 0
              ? `${open.items.length} terbaru ditampilkan, ${more} lainnya tidak.`
              : undefined
          }
        >
          <ul className="divide-y divide-stone-100 dark:divide-stone-800">
            {open.items.map((item) => (
              <li key={item.id} className="py-2">
                <button
                  type="button"
                  onClick={() => onOpen(item.target)}
                  className="min-h-[44px] w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B1E743]"
                >
                  <span className="block text-sm font-semibold text-stone-900 [overflow-wrap:anywhere] dark:text-white">
                    {item.title}
                  </span>
                  <span className="block text-[13px] text-stone-500 dark:text-stone-400">
                    {item.meta}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </Card>
  );
};
