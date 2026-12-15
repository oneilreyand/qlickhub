import React, { useState } from 'react';
import { BellRing } from 'lucide-react';
import { Button } from '../atoms/Button';

export interface RemindPoBannerProps {
  /** Sends the reminder; rejects with the API error (e.g. 429 when already reminded today). */
  onRemind: () => Promise<unknown>;
}

/**
 * QA-DESK-SIMPLIFY REQ-6 / AC-6.1 (UX-POLISH-AUDIT UXP-3): the Feature has no readiness baseline
 * because its Product Brief is not approved yet, so QA cannot start a test cycle. QA can remind the
 * PO once per 24 hours; the API enforces the limit and its message is shown as is.
 */
export const RemindPoBanner: React.FC<RemindPoBannerProps> = ({ onRemind }) => {
  const [isSending, setIsSending] = useState(false);
  const [result, setResult] = useState<{ tone: 'sent' | 'error'; text: string } | null>(null);

  const remind = async () => {
    setIsSending(true);
    setResult(null);
    try {
      await onRemind();
      setResult({ tone: 'sent', text: 'PO sudah diingatkan. Anda dapat mengingatkan lagi besok.' });
    } catch (error) {
      setResult({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Pengingat gagal dikirim. Coba lagi.',
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <section
      aria-labelledby="remind-po-title"
      className="mb-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100"
    >
      <div>
        <p id="remind-po-title" className="font-semibold">
          Brief Produk belum disetujui
        </p>
        <p>
          Siklus uji belum bisa dimulai sampai PO menyetujui Brief Produk Feature ini. Anda tetap
          dapat menyiapkan Test Case.
        </p>
        {result && (
          <p
            role={result.tone === 'error' ? 'alert' : 'status'}
            className={`mt-1 font-medium ${
              result.tone === 'error'
                ? 'text-rose-700 dark:text-rose-300'
                : 'text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {result.text}
          </p>
        )}
      </div>
      <Button
        variant="outline"
        size="sm"
        isLoading={isSending}
        disabled={result?.tone === 'sent'}
        leftIcon={<BellRing className="h-4 w-4" aria-hidden="true" />}
        onClick={() => void remind()}
        className="shrink-0"
      >
        Ingatkan PO
      </Button>
    </section>
  );
};
