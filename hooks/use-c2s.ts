import { trpc } from "@/lib/trpc";
import type { LeadSort } from "@/shared/c2s/search";
import type { WindowDays } from "@/shared/c2s/windows";

export interface LeadQueryParams {
  windowDays: WindowDays;
  sort?: LeadSort;
  search?: string;
  propRef?: string;
  status?: string | null;
  seller?: string | null;
}

export function useC2sStatus() {
  return trpc.c2s.status.useQuery(undefined, {
    staleTime: 20_000,
    retry: 1,
  });
}

export function useLeads(params: LeadQueryParams) {
  return trpc.c2s.list.useQuery(params, {
    staleTime: 30_000,
    retry: 1,
    placeholderData: (previous) => previous,
  });
}

export function useLead(id: string) {
  return trpc.c2s.detail.useQuery({ id }, { enabled: Boolean(id), retry: 1 });
}

export function useFeedbackHistory(limit = 50) {
  return trpc.c2s.history.useQuery({ limit }, { staleTime: 10_000 });
}
