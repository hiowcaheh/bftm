import { useRef } from 'react';
import { Camera, FileUp, Loader2, PencilLine } from 'lucide-react';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { Sheet } from '@/components/ui/Sheet';
import { useT } from '@/lib/i18n/context';
import { useCostFromFile } from '../hooks';

interface AddCostSheetProps {
  open: boolean;
  onClose: () => void;
  projectId?: string | null;
  /** faktura odczytana: otwórz formularz tego kosztu */
  onCreated: (id: string) => void;
  onManual: () => void;
}

/** Trzy drogi dla faktury spoza maila: zdjęcie, plik z telefonu, wpis ręczny. */
export function AddCostSheet({ open, onClose, projectId, onCreated, onManual }: AddCostSheetProps) {
  const t = useT();
  const photoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const fromFile = useCostFromFile();

  const take = (file: File | undefined, source: 'photo' | 'file') => {
    if (!file) return;
    fromFile.mutate({ file, source, projectId: projectId ?? null }, { onSuccess: onCreated });
  };

  const tile = (Icon: typeof FileUp) => (
    <span className="flex size-10 items-center justify-center rounded-xl bg-surface">
      <Icon className="size-5 text-text-secondary" strokeWidth={1.8} />
    </span>
  );

  return (
    <Sheet
      open={open}
      // w trakcie odczytu nie zamykamy: faktura już się wgrywa
      onClose={() => !fromFile.isPending && onClose()}
      title={t('cost.addTitle')}
      tone="bg"
    >
      {fromFile.isPending ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center" role="status">
          <Loader2 className="size-9 animate-spin text-accent" />
          <p className="text-base font-semibold">{t('cost.reading')}</p>
          <p className="text-sm text-text-secondary">{t('cost.readingSub')}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          <button
            type="button"
            onClick={() => photoRef.current?.click()}
            className="press flex items-center gap-4 rounded-(--radius-card) bg-accent px-4 py-4 text-left text-white shadow-(--shadow-card) active:bg-accent-hover"
          >
            <Camera className="size-7 shrink-0" strokeWidth={1.8} />
            <span className="flex flex-col gap-0.5">
              <span className="text-base font-semibold">{t('cost.takePhoto')}</span>
              <span className="text-xs leading-relaxed">{t('cost.takePhotoSub')}</span>
            </span>
          </button>
          <ListGroup>
            <ListRow
              leading={tile(FileUp)}
              title={t('cost.pickFile')}
              subtitle={t('cost.pickFileSub')}
              chevron
              onClick={() => fileRef.current?.click()}
            />
            <ListRow
              leading={tile(PencilLine)}
              title={t('cost.manual')}
              subtitle={t('cost.manualSub')}
              chevron
              onClick={onManual}
            />
          </ListGroup>
        </div>
      )}
      <input
        ref={photoRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          take(e.target.files?.[0], 'photo');
          e.target.value = '';
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept="application/pdf,image/*"
        className="hidden"
        onChange={(e) => {
          take(e.target.files?.[0], 'file');
          e.target.value = '';
        }}
      />
    </Sheet>
  );
}
