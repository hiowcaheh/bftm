import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@/lib/queryKeys';
import { toast } from '@/components/ui/Toast';
import { translate } from '@/lib/i18n/context';
import { useSession } from '@/features/auth/SessionProvider';
import {
  createCost,
  createCostFromFile,
  deleteCost,
  fetchCost,
  fetchCosts,
  fetchCostTwin,
  fetchPendingCosts,
  fetchProjectCosts,
  fetchVatMonths,
  FileTooLargeError,
  updateCost,
} from './api';
import type { Cost, CostInsert } from './types';

/** Koszt wpływa na zysk, więc odświeżamy wszystkie ekrany z pieniędzmi. */
function invalidate(queryClient: ReturnType<typeof useQueryClient>) {
  for (const key of [qk.costs.all, qk.dashboard.all, qk.finance.all, qk.reports.all, qk.results.all]) {
    void queryClient.invalidateQueries({ queryKey: key });
  }
}

export function usePendingCosts() {
  const { can } = useSession();
  return useQuery({
    queryKey: qk.costs.pending(),
    queryFn: fetchPendingCosts,
    enabled: can('costs_manage'),
  });
}

export function useCosts(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: qk.costs.range(from, to),
    queryFn: () => fetchCosts(from, to),
    enabled,
  });
}

export function useCost(id: string | null) {
  return useQuery({
    queryKey: qk.costs.detail(id ?? ''),
    queryFn: () => fetchCost(id!),
    enabled: !!id,
  });
}

export function useProjectCosts(projectId: string) {
  return useQuery({
    queryKey: qk.costs.byProject(projectId),
    queryFn: () => fetchProjectCosts(projectId),
  });
}

export function useVatMonths() {
  const { can } = useSession();
  return useQuery({
    queryKey: qk.costs.vat(),
    queryFn: fetchVatMonths,
    enabled: can('costs_manage'),
  });
}

export function useCostTwin(number: string, date: string, exceptId: string | null) {
  return useQuery({
    queryKey: qk.costs.twin(number, date, exceptId ?? ''),
    queryFn: () => fetchCostTwin(number, date, exceptId),
    enabled: number.length >= 3 && !!date,
  });
}

export function useSaveCost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string | null; data: CostInsert }) => {
      if (id) await updateCost(id, data);
      else await createCost(data);
    },
    onSuccess: () => invalidate(queryClient),
    onError: () => toast.error(translate('cost.errSave')),
  });
}

export function useSetCostStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: Cost['status'] }) => updateCost(id, { status }),
    onSuccess: () => invalidate(queryClient),
    onError: () => toast.error(translate('cost.errSave')),
  });
}

export function useDeleteCost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cost: Pick<Cost, 'id' | 'receipt_path'>) => deleteCost(cost),
    onSuccess: () => {
      invalidate(queryClient);
      toast.success(translate('cost.deleted'));
    },
    onError: () => toast.error(translate('cost.errDelete')),
  });
}

/** Zdjęcie / plik → propozycja kosztu; zwraca jej id do otwarcia w formularzu. */
export function useCostFromFile() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  return useMutation({
    mutationFn: (v: { file: File; source: 'photo' | 'file'; projectId: string | null }) =>
      createCostFromFile(v.file, v.source, user?.id ?? null, v.projectId),
    onSuccess: () => invalidate(queryClient),
    onError: (err) =>
      toast.error(translate(err instanceof FileTooLargeError ? 'cost.errTooLarge' : 'cost.errUpload')),
  });
}
