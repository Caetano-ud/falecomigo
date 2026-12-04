import type { NormalizedLead } from "./types";

export type LeadSort = "created_desc" | "created_asc" | "updated_desc";

export interface LeadFilters {
  search?: string;
  propRef?: string;
  status?: string | null;
  seller?: string | null;
  sort?: LeadSort;
}

/** Remove acentos, colapsa espaços e baixa a caixa. */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * Chave de comparação de `prop_ref`: maiúsculas e apenas letras/dígitos.
 * "AP-101 " e "ap101" comparam-se pela forma "AP101".
 */
export function propRefKey(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * A API não documenta filtro por `prop_ref` na listagem; a comparação é feita aqui.
 * Igualdade ou prefixo — nunca "contém no meio", para não confundir 101 com 1101.
 */
export function matchesPropRef(leadRef: string | null, query: string): boolean {
  const needle = propRefKey(query);
  if (needle === "") return true;
  if (!leadRef) return false;
  const haystack = propRefKey(leadRef);
  return haystack === needle || haystack.startsWith(needle);
}

export function matchesSearch(lead: NormalizedLead, query: string): boolean {
  const needle = normalizeText(query);
  if (needle === "") return true;

  const digits = digitsOnly(query);
  if (digits.length >= 4) {
    if (digitsOnly(lead.phone ?? "").includes(digits)) return true;
    if (digitsOnly(lead.phone2 ?? "").includes(digits)) return true;
  }

  const haystack = normalizeText(
    [lead.name, lead.email, lead.propRef, lead.description, lead.neighbourhood, lead.city, lead.sellerName]
      .filter(Boolean)
      .join(" "),
  );
  return haystack.includes(needle);
}

export function filterLeads(leads: NormalizedLead[], filters: LeadFilters): NormalizedLead[] {
  const { search, propRef, status, seller, sort = "created_desc" } = filters;

  const filtered = leads.filter((lead) => {
    if (search && !matchesSearch(lead, search)) return false;
    if (propRef && !matchesPropRef(lead.propRef, propRef)) return false;
    if (status && lead.statusAlias !== status) return false;
    if (seller && lead.sellerName !== seller) return false;
    return true;
  });

  return filtered.sort((a, b) => {
    if (sort === "created_asc") return a.createdAt.localeCompare(b.createdAt);
    if (sort === "updated_desc") return b.updatedAt.localeCompare(a.updatedAt);
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function countByStatus(leads: NormalizedLead[]): { alias: string; name: string; count: number }[] {
  const map = new Map<string, { alias: string; name: string; count: number }>();
  leads.forEach((lead) => {
    const current = map.get(lead.statusAlias);
    if (current) {
      current.count += 1;
    } else {
      map.set(lead.statusAlias, { alias: lead.statusAlias, name: lead.statusName, count: 1 });
    }
  });
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

export function listSellers(leads: NormalizedLead[]): string[] {
  return Array.from(
    new Set(leads.map((lead) => lead.sellerName).filter((name): name is string => Boolean(name))),
  ).sort((a, b) => a.localeCompare(b, "pt-BR"));
}
