import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { toast } from '@/components/ui/Toast';
import { qk } from '@/lib/queryKeys';
import { translate } from '@/lib/i18n/context';
import {
  OrzeszekError,
  deleteOrzeszekPayment,
  fetchOrzeszekDays,
  fetchOrzeszki,
  fetchOrzeszkiMonth,
  fetchOrzeszkiOutstanding,
  fetchPaidEntryIds,
  payOrzeszek,
  payOrzeszekAmount,
  setOrzeszekOff,
  setOrzeszekOn,
  type OrzeszekPeriod,
} from './api';

const ERR_KEYS: Record<string, string> = {
  orz_too_many_hours: 'orz.errTooMany',
  orz_hours_invalid: 'orz.errHours',
  orz_overlap: 'orz.errOverlap',
  orz_not_employee: 'orz.errNotEmployee',
  orz_invalid: 'orz.errInvalid',
  orz_amount_invalid: 'orz.errAmount',
  orz_amount_too_small: 'orz.errAmountSmall',
  orz_amount_too_large: 'orz.errAmountLarge',
  orz_nothing_to_pay: 'orz.nothingToPay',
};

function errorText(err: unknown, fallback: string): string {
  const key = err instanceof OrzeszekError ? ERR_KEYS[err.code] : undefined;
  return translate(key ?? fallback);
}

/** Okresy orzeszków — tylko admin (RLS); inni dostają pustą listę. */
export function useOrzeszki(enabled: boolean) {
  return useQuery({
    queryKey: qk.orzeszki.list(),
    queryFn: fetchOrzeszki,
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** Czy osoba jest teraz orzeszkiem (otwarty okres albo koniec dziś/później). */
export function isOrzeszekNow(periods: OrzeszekPeriod[] | undefined, profileId: string): boolean {
  const today = format(new Date(), 'yyyy-MM-dd');
  return (periods ?? []).some(
    (p) => p.profile_id === profileId && (p.until === null || p.until >= today),
  );
}

/** Id osób, które są teraz orzeszkami (tablica, bez Set w cache). */
export function currentOrzeszekIds(periods: OrzeszekPeriod[] | undefined): string[] {
  const today = format(new Date(), 'yyyy-MM-dd');
  return [
    ...new Set(
      (periods ?? [])
        .filter((p) => p.until === null || p.until >= today)
        .map((p) => p.profile_id),
    ),
  ];
}

export function useOrzeszkiMonth(month: string) {
  return useQuery({
    queryKey: qk.orzeszki.month(month),
    queryFn: () => fetchOrzeszkiMonth(month),
  });
}

export function useOrzeszkiOutstanding() {
  return useQuery({
    queryKey: qk.orzeszki.outstanding(),
    queryFn: fetchOrzeszkiOutstanding,
  });
}

export function useOrzeszekDays(profileId: string, month: string, enabled = true) {
  return useQuery({
    queryKey: qk.orzeszki.days(profileId, month),
    queryFn: () => fetchOrzeszekDays(profileId, month),
    enabled: enabled && !!profileId,
  });
}

/** Zapłacone wpisy w widoku Godziny — pytamy tylko jako admin. */
export function usePaidEntryIds(from: string, to: string, enabled: boolean) {
  return useQuery({
    queryKey: qk.orzeszki.paid(from, to),
    queryFn: () => fetchPaidEntryIds(from, to),
    enabled,
  });
}

/** Płatność/flaga zmienia koszty w Finansach, Pulpicie, Raportach i Rezultacie. */
function invalidateAll(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: qk.orzeszki.all });
  void queryClient.invalidateQueries({ queryKey: qk.finance.all });
  void queryClient.invalidateQueries({ queryKey: qk.dashboard.all });
  void queryClient.invalidateQueries({ queryKey: qk.reports.all });
  void queryClient.invalidateQueries({ queryKey: qk.results.all });
}

export function usePayOrzeszek() {
  const queryClient = useQueryClient();
  return useMutation({
    // Godziny albo kwota (wtedy godziny dobiera serwer)
    mutationFn: (
      input: Parameters<typeof payOrzeszek>[0] | Parameters<typeof payOrzeszekAmount>[0],
    ) => ('amount' in input ? payOrzeszekAmount(input) : payOrzeszek(input)),
    onSuccess: () => {
      invalidateAll(queryClient);
      toast.success(translate('orz.paySaved'));
    },
    onError: (err) => toast.error(errorText(err, 'orz.errPay')),
  });
}

export function useDeleteOrzeszekPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteOrzeszekPayment,
    onSuccess: () => {
      invalidateAll(queryClient);
      toast.success(translate('orz.payDeleted'));
    },
    onError: () => toast.error(translate('orz.errPayDelete')),
  });
}

export function useSetOrzeszek(profileId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { on: true; rate: number; since: string } | { on: false }) =>
      input.on ? setOrzeszekOn(profileId, input.rate, input.since) : setOrzeszekOff(profileId),
    onSuccess: (_data, input) => {
      invalidateAll(queryClient);
      void queryClient.invalidateQueries({ queryKey: qk.employees.compensation(profileId) });
      toast.success(translate(input.on ? 'orz.flagOnSaved' : 'orz.flagOffSaved'));
    },
    onError: (err) => toast.error(errorText(err, 'orz.errFlag')),
  });
}
