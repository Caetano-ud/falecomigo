/**
 * Tipos do domínio Contact2Sale (C2S).
 *
 * A API real devolve registos "crus" com a forma documentada em
 * https://docs-api-leads.c2sapp.com/docs.html — embrulhados em `data` e com os campos
 * de negócio dentro de `attributes`. A app nunca consome esses registos diretamente:
 * `normalizeLead` converte-os para `NormalizedLead`.
 */

export type C2sRecord = Record<string, unknown>;

export interface C2sLeadEnvelope {
  id: string;
  type?: string;
  internal_id?: number;
  attributes?: C2sRecord;
  messages?: C2sRecord[];
  [key: string]: unknown;
}

export interface C2sPagination {
  per_page?: number;
  total_count?: number;
  total_pages?: number;
  current_page?: number;
}

export interface C2sListResponse {
  data?: C2sLeadEnvelope[];
  pagination?: C2sPagination;
}

export interface C2sDetailResponse {
  data?: C2sLeadEnvelope;
}

export interface C2sCompanyInfo {
  companyName: string;
  companyId: string;
  subCompanies: { companyId: string; companyName: string }[];
}

export interface NormalizedMessage {
  id: string;
  body: string;
  createdAt: string | null;
  senderType: string | null;
  recipientType: string | null;
}

export interface NormalizedLogEntry {
  body: string;
  createdAt: string | null;
}

export interface NormalizedProposal {
  id: string;
  value: string | null;
  status: string | null;
  notes: string | null;
  propRef: string | null;
  createdAt: string | null;
}

export interface NormalizedActivity {
  id: string;
  name: string;
  date: string | null;
  status: string | null;
  description: string | null;
  sellerName: string | null;
}

export interface NormalizedLead {
  id: string;
  internalId: number | null;
  name: string;
  phone: string | null;
  phone2: string | null;
  email: string | null;
  propRef: string | null;
  description: string | null;
  price: string | null;
  priceValue: number | null;
  city: string | null;
  neighbourhood: string | null;
  negotiation: string | null;
  sellerName: string | null;
  sellerEmail: string | null;
  channel: string | null;
  source: string | null;
  statusAlias: string;
  statusName: string;
  createdAt: string;
  updatedAt: string;
  lastActivityAt: string | null;
  observation: string | null;
  tags: string[];
  messages: NormalizedMessage[];
  logs: NormalizedLogEntry[];
  proposals: NormalizedProposal[];
  activities: NormalizedActivity[];
  utm: { source: string | null; medium: string | null; campaign: string | null };
  done: boolean;
}

/** Estados documentados em `GET /leads` (`status`). */
export const LEAD_STATUS_ALIASES = [
  "new",
  "under_negotiation",
  "converted",
  "closed",
  "archived",
  "rescued",
  "pending",
  "refused",
  "finished",
] as const;

const STATUS_LABELS: Record<string, string> = {
  new: "Novo",
  under_negotiation: "Em negociação",
  converted: "Convertido",
  closed: "Negócio fechado",
  archived: "Arquivado",
  lost: "Arquivado",
  rescued: "Resgatado",
  pending: "Pendente",
  refused: "Recusado",
  finished: "Finalizado",
  // variantes que aparecem em respostas de exemplo
  negociacao: "Em negociação",
  convertido: "Convertido",
  arquivado: "Arquivado",
  pendente: "Pendente",
  recusado: "Recusado",
  finalizado: "Finalizado",
  resgatado: "Resgatado",
  negocio_fechado: "Negócio fechado",
  novo: "Novo",
};

export function statusLabel(alias: string, fallback?: string | null): string {
  const key = alias.trim().toLowerCase();
  return STATUS_LABELS[key] ?? fallback ?? alias;
}

export function isOpenStatus(alias: string): boolean {
  return ["new", "under_negotiation", "pending", "rescued", "novo", "em_negociacao", "pendente"].includes(
    alias.trim().toLowerCase(),
  );
}
