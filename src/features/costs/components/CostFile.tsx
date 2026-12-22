import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Loader2, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { toast } from '@/components/ui/Toast';
import { useI18n } from '@/lib/i18n/context';
import { PdfPreviewOverlay } from '@/features/invoices/components/PdfPreviewOverlay';
import { downloadCostFile, isPdf } from '../api';
import type { Cost } from '../types';

/**
 * Plik faktury: duża karta z przyciskiem przy propozycji, zwykły wiersz przy
 * zatwierdzonym koszcie. PDF otwiera ten sam podgląd co specyfikacje faktury.
 */
export function CostFile({ cost, compact }: { cost: Cost; compact: boolean }) {
  const { t, tp } = useI18n();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [loading, setLoading] = useState(false);
  const path = cost.receipt_path;
  if (!path) return null;

  const pdf = isPdf(path);
  const name = cost.file_name ?? (pdf ? t('cost.filePdf') : t('cost.filePhoto'));
  const pages = cost.file_pages
    ? tp('cost.pages', cost.file_pages).replace('{n}', String(cost.file_pages))
    : null;
  // bez nazwy pliku tytuł sam mówi, że to zdjęcie
  const origin = cost.file_name ? t(`cost.origin_${cost.source}`) : null;

  const open = async () => {
    setLoading(true);
    try {
      setBlob(await downloadCostFile(path));
    } catch {
      toast.error(t('cost.errFile'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {compact ? (
        <Card
          interactive
          role="button"
          className="flex items-center gap-3 px-4 py-3"
          onClick={() => void open()}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft text-[11px] font-bold text-accent">
            {pdf ? 'PDF' : 'JPG'}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold">{name}</span>
            <span className="text-xs text-text-secondary">
              {[pages, t('cost.openOriginal')].filter(Boolean).join(' • ')}
            </span>
          </span>
          {loading ? (
            <Loader2 className="size-5 shrink-0 animate-spin text-text-secondary" />
          ) : (
            <ChevronRight className="size-5 shrink-0 text-text-secondary/50" />
          )}
        </Card>
      ) : (
        <Card className="flex items-center gap-3.5 p-3">
          <PaperIcon />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
            <div className="flex w-full min-w-0 flex-col">
              <span className="truncate text-sm font-semibold">{name}</span>
              <span className="text-xs text-text-secondary">
                {[pages, origin].filter(Boolean).join(' • ')}
              </span>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => void open()}
              className="press flex h-10 items-center gap-2 rounded-[10px] bg-surface px-4 text-sm font-semibold"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              {pdf ? t('cost.openPdf') : t('cost.openPhoto')}
            </button>
          </div>
        </Card>
      )}

      {pdf ? (
        <PdfPreviewOverlay
          open={!!blob}
          blob={blob}
          filename={cost.file_name ?? 'faktura.pdf'}
          onClose={() => setBlob(null)}
          onShare={async () => {
            if (!blob) return;
            const { shareInvoicePdf } = await import('@/features/invoices/pdf');
            await shareInvoicePdf(blob, cost.file_name ?? 'faktura.pdf');
          }}
        />
      ) : (
        blob && <PhotoOverlay blob={blob} onClose={() => setBlob(null)} />
      )}
    </>
  );
}

function PhotoOverlay({ blob, onClose }: { blob: Blob; onClose: () => void }) {
  const { t } = useI18n();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);

  return createPortal(
    <div
      data-noswipe
      className="fixed inset-0 z-[200] overflow-auto bg-black/85 backdrop-blur-md"
      onClick={onClose}
    >
      <button
        type="button"
        aria-label={t('common.close')}
        className="press fixed right-4 z-10 flex size-11 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur"
        style={{ top: 'calc(env(safe-area-inset-top) + 0.75rem)' }}
        onClick={onClose}
      >
        <X className="size-6" />
      </button>
      {url && (
        <img
          src={url}
          alt={t('cost.filePhoto')}
          className="mx-auto w-full max-w-[820px] px-3 pb-6"
          style={{ paddingTop: 'calc(env(safe-area-inset-top) + 4rem)' }}
          onClick={(e) => e.stopPropagation()}
        />
      )}
    </div>,
    document.body,
  );
}

/** Mała kartka papieru zamiast miniatury PDF (pdf.js ładujemy dopiero po otwarciu). */
function PaperIcon() {
  return (
    <span
      aria-hidden
      className="flex h-[98px] w-[74px] shrink-0 flex-col gap-[5px] rounded-md border border-line bg-white p-2"
    >
      <span className="mb-1 flex justify-between">
        <span className="h-1.5 w-6 rounded-[1px] bg-info" />
        <span className="h-1 w-4 rounded-[1px] bg-line" />
      </span>
      <span className="h-[3px] w-9 rounded-full bg-line" />
      <span className="h-[3px] w-7 rounded-full bg-line" />
      <span className="mt-1 h-[3px] w-full rounded-full bg-[#c9c9d1]" />
      <span className="h-[3px] w-full rounded-full bg-line" />
      <span className="h-[3px] w-full rounded-full bg-line" />
      <span className="mt-auto h-1.5 w-7 self-end rounded-[1px] bg-[#8b8b95]" />
    </span>
  );
}
