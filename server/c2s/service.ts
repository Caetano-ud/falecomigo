import {
  buildFeedbackText,
  buildPayload,
  localChecks,
  strategyInfo,
  type FeedbackDraft,
  type FeedbackStrategy,
  type SimulationCheck,
} from "../../shared/c2s/feedback";
import { normalizeLead, normalizeLeads } from "../../shared/c2s/normalize";
import { countByStatus, filterLeads, type LeadSort } from "../../shared/c2s/search";
import type { C2sCompanyInfo, C2sDetailResponse, C2sLeadEnvelope, C2sListResponse, NormalizedLead } from "../../shared/c2s/types";
import { windowRange, type WindowDays } from "../../shared/c2s/windows";
import { demoLeadById, demoLeads, DEMO_COMPANY } from "../../shared/demo/leads";
import { getC2sSettings, getFeedbackEntry, insertFeedbackEntry, updateFeedbackEntry } from "../db";
import { c2sRequest, C2sError } from "./client";
import { rememberCompany, resolveToken } from "./token";

const PER_PAGE = 50;
const MAX_PAGES = 6;

export const WRITE_ENABLED = process.env.C2S_ALLOW_WRITE === "true";

export interface ListLeadsInput {
  windowDays: WindowDays;
  sort?: LeadSort;
  search?: string;
  propRef?: string;
  status?: string | null;
  seller?: string | null;
}

export interface LeadFacets {
  total: number;
  statuses: { alias: string; name: string; count: number }[];
  sellers: string[];
}

export interface ListLeadsResult {
  leads: NormalizedLead[];
  /** Facetas calculadas antes dos filtros, para os chips não desaparecerem. */
  facets: LeadFacets;
  meta: {
    source: "c2s" | "demo";
    windowDays: WindowDays;
    from: string;
    to: string;
    fetched: number;
    totalCount: number | null;
    pages: number;
    perPage: number;
    truncated: boolean;
    fetchedAt: string;
    warning: string | null;
  };
}

function buildFacets(leads: NormalizedLead[]): LeadFacets {
  return {
    total: leads.length,
    statuses: countByStatus(leads),
    sellers: Array.from(new Set(leads.map((lead) => lead.sellerName).filter((name): name is string => Boolean(name)))).sort(
      (a, b) => a.localeCompare(b, "pt-BR"),
    ),
  };
}

function demoInWindow(windowDays: WindowDays): C2sLeadEnvelope[] {
  const range = windowRange(windowDays);
  return demoLeads().filter((lead) => {
    const createdAt = String((lead.attributes?.created_at as string | undefined) ?? "");
    return createdAt >= range.from && createdAt < range.to;
  });
}

export async function listLeads(input: ListLeadsInput): Promise<ListLeadsResult> {
  const range = windowRange(input.windowDays);
  const state = await resolveToken();

  if (!state.token) {
    const leads = normalizeLeads(demoInWindow(input.windowDays));
    return {
      leads: filterLeads(leads, input),
      facets: buildFacets(leads),
      meta: {
        source: "demo",
        windowDays: input.windowDays,
        from: range.from,
        to: range.to,
        fetched: leads.length,
        totalCount: leads.length,
        pages: 1,
        perPage: PER_PAGE,
        truncated: false,
        fetchedAt: new Date().toISOString(),
        warning: "Modo demonstração: dados de exemplo, sem ligação ao C2S.",
      },
    };
  }

  const collected: C2sLeadEnvelope[] = [];
  let page = 1;
  let totalCount: number | null = null;
  let totalPages = 1;
  let truncated = false;

  while (page <= MAX_PAGES) {
    const params = new URLSearchParams({
      page: String(page),
      perpage: String(PER_PAGE),
      created_gte: range.from,
      created_lt: range.to,
      sort: input.sort === "updated_desc" ? "-updated_at" : input.sort === "created_asc" ? "created_at" : "-created_at",
    });

    const response = await c2sRequest<C2sListResponse>(state.token, `/leads?${params.toString()}`);
    const batch = Array.isArray(response.data) ? response.data : [];
    collected.push(...batch);

    totalCount = typeof response.pagination?.total_count === "number" ? response.pagination.total_count : totalCount;
    totalPages = typeof response.pagination?.total_pages === "number" ? response.pagination.total_pages : totalPages;

    const hasKnownTotal = typeof response.pagination?.total_pages === "number";
    const hasMore = hasKnownTotal ? page < totalPages : batch.length === PER_PAGE;
    if (!hasMore) break;
    page += 1;
  }

  // O ciclo só termina com page > MAX_PAGES quando ainda havia páginas por ler.
  truncated = page > MAX_PAGES;

  const normalized = normalizeLeads(collected);
  return {
    leads: filterLeads(normalized, input),
    facets: buildFacets(normalized),
    meta: {
      source: "c2s",
      windowDays: input.windowDays,
      from: range.from,
      to: range.to,
      fetched: normalized.length,
      totalCount,
      pages: Math.min(page, MAX_PAGES),
      perPage: PER_PAGE,
      truncated,
      fetchedAt: new Date().toISOString(),
      warning: truncated
        ? `Foram carregadas as primeiras ${MAX_PAGES} páginas (${MAX_PAGES * PER_PAGE} leads). A janela tem ${totalCount ?? "mais"} leads.`
        : null,
    },
  };
}

export async function getLead(id: string): Promise<{ lead: NormalizedLead; source: "c2s" | "demo" }> {
  const state = await resolveToken();

  if (!state.token) {
    const raw = demoLeadById(id);
    if (!raw) throw new C2sError("not_found", "Lead não encontrado nos dados de demonstração.");
    return { lead: normalizeLead(raw), source: "demo" };
  }

  const response = await c2sRequest<C2sDetailResponse>(state.token, `/leads/${encodeURIComponent(id)}`);
  if (!response.data) throw new C2sError("not_found", "O C2S não devolveu dados para este lead.");
  return { lead: normalizeLead(response.data), source: "c2s" };
}

export async function validateToken(token: string): Promise<C2sCompanyInfo> {
  const response = await c2sRequest<{
    company_name?: string;
    company_id?: string;
    sub_companies?: { company_id?: string; company_name?: string }[];
  }>(token, "/me");

  const company: C2sCompanyInfo = {
    companyName: response.company_name ?? "Empresa sem nome",
    companyId: response.company_id ?? "",
    subCompanies: (response.sub_companies ?? []).map((item) => ({
      companyId: item.company_id ?? "",
      companyName: item.company_name ?? "",
    })),
  };
  await rememberCompany(company);
  return company;
}

export interface StatusResult {
  connected: boolean;
  source: "c2s" | "demo";
  tokenSource: "env" | "database" | "none";
  maskedToken: string | null;
  companyName: string | null;
  companyId: string | null;
  subCompanies: { companyId: string; companyName: string }[];
  validatedAt: string | null;
  writeEnabled: boolean;
  writeBlockReason: string;
  accessCodeRequired: boolean;
  baseUrl: string;
  demoAvailable: boolean;
}

export async function getStatus(): Promise<StatusResult> {
  const state = await resolveToken();
  const settings = await getC2sSettings();

  let subCompanies: { companyId: string; companyName: string }[] = [];
  try {
    const parsed: unknown = settings?.subCompanies ? JSON.parse(settings.subCompanies) : [];
    if (Array.isArray(parsed)) {
      subCompanies = parsed.filter(
        (item): item is { companyId: string; companyName: string } =>
          Boolean(item) && typeof item === "object" && "companyName" in item,
      );
    }
  } catch {
    subCompanies = [];
  }

  return {
    connected: Boolean(state.token),
    source: state.token ? "c2s" : "demo",
    tokenSource: state.source,
    maskedToken: state.masked,
    companyName: settings?.companyName ?? null,
    companyId: settings?.companyId ?? null,
    subCompanies,
    validatedAt: settings?.validatedAt ? settings.validatedAt.toISOString() : null,
    writeEnabled: WRITE_ENABLED,
    writeBlockReason: WRITE_ENABLED
      ? "A escrita está ativa (C2S_ALLOW_WRITE=true). Confirme que create_message/create_activity já foram validados como registo interno antes de usar leads reais."
      : "A escrita no C2S está desativada neste servidor. POST /leads/:id/create_message devolve uma mensagem com recipient_type \"Customer\" — pode chegar ao cliente — e create_activity ainda não foi validado como registo interno.",
    accessCodeRequired: Boolean(process.env.APP_ACCESS_CODE),
    baseUrl: process.env.C2S_API_BASE_URL ?? "https://api.contact2sale.com/integration",
    demoAvailable: true,
  };
}

export async function demoCompany(): Promise<C2sCompanyInfo> {
  return DEMO_COMPANY;
}

export interface SimulationResult {
  entryId: number;
  lead: NormalizedLead;
  strategy: FeedbackStrategy;
  summary: string;
  payload: Record<string, unknown> | null;
  checks: SimulationCheck[];
  writeEnabled: boolean;
  source: "c2s" | "demo";
}

export async function simulateFeedback(input: {
  leadId: string;
  strategy: FeedbackStrategy;
  draft: FeedbackDraft;
}): Promise<SimulationResult> {
  const { lead, source } = await getLead(input.leadId);
  const summary = buildFeedbackText(lead, input.draft);
  const payload = buildPayload(input.strategy, lead, input.draft);
  const info = strategyInfo(input.strategy);

  const checks: SimulationCheck[] = [
    ...localChecks(lead, input.draft),
    {
      id: "lead-exists",
      label: "Lead confirmado no C2S",
      passed: true,
      detail: source === "c2s" ? "GET /leads/:id respondeu 200" : "lead de demonstração (sem chamada real)",
    },
    {
      id: "write-gate",
      label: "Escrita autorizada no servidor",
      passed: WRITE_ENABLED,
      detail: WRITE_ENABLED ? "C2S_ALLOW_WRITE=true" : "C2S_ALLOW_WRITE ausente — envio bloqueado",
    },
    {
      id: "strategy",
      label: `Estratégia: ${info.label}`,
      passed: info.state === "safe" || WRITE_ENABLED,
      detail: info.warning,
    },
  ];

  const entryId = await insertFeedbackEntry({
    leadId: lead.id,
    leadName: lead.name,
    propRef: lead.propRef,
    strategy: input.strategy,
    interest: input.draft.interest,
    score: input.draft.score,
    summary,
    payload: payload ? JSON.stringify(payload) : null,
    state: "simulated",
    result: JSON.stringify({ checks, source, simulatedAt: new Date().toISOString() }),
    source,
  });

  return { entryId, lead, strategy: input.strategy, summary, payload, checks, writeEnabled: WRITE_ENABLED, source };
}

export async function saveDraft(input: {
  leadId: string;
  strategy: FeedbackStrategy;
  draft: FeedbackDraft;
  state: "draft" | "copied";
}): Promise<number> {
  const { lead, source } = await getLead(input.leadId);
  const summary = buildFeedbackText(lead, input.draft);
  const payload = buildPayload(input.strategy, lead, input.draft);

  return insertFeedbackEntry({
    leadId: lead.id,
    leadName: lead.name,
    propRef: lead.propRef,
    strategy: input.strategy,
    interest: input.draft.interest,
    score: input.draft.score,
    summary,
    payload: payload ? JSON.stringify(payload) : null,
    state: input.state,
    result: null,
    source,
  });
}

export async function sendFeedback(entryId: number): Promise<{ ok: boolean; message: string; leadId: string }> {
  if (!WRITE_ENABLED) {
    throw new C2sError(
      "bad_response",
      "Escrita bloqueada: o servidor não tem C2S_ALLOW_WRITE=true. Valide create_message/create_activity com o responsável do C2S antes de ativar.",
    );
  }

  const entry = await getFeedbackEntry(entryId);
  if (!entry) throw new C2sError("not_found", "Registo de feedback não encontrado.");
  if (entry.strategy === "clipboard") {
    throw new C2sError("bad_response", "Este registo é uma cópia manual: não há nada para enviar ao C2S.");
  }
  if (entry.state !== "simulated") {
    throw new C2sError(
      "bad_response",
      "Só um registo com simulação pode ser enviado. Corra a simulação antes de enviar.",
    );
  }

  const state = await resolveToken();
  if (!state.token) throw new C2sError("not_authorized", "Não há token C2S configurado no servidor.");

  const endpoint =
    entry.strategy === "create_message" ? "create_message" : "create_activity";
  const body = entry.payload ?? "{}";

  try {
    const response = await c2sRequest<Record<string, unknown>>(
      state.token,
      `/leads/${encodeURIComponent(entry.leadId)}/${endpoint}`,
      { method: "POST", body },
    );
    await updateFeedbackEntry(entryId, {
      state: "sent",
      result: JSON.stringify({ ok: true, sentAt: new Date().toISOString(), response }),
    });
    return { ok: true, message: "Feedback registado no C2S.", leadId: entry.leadId };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao enviar para o C2S.";
    await updateFeedbackEntry(entryId, {
      state: "failed",
      result: JSON.stringify({ ok: false, failedAt: new Date().toISOString(), message }),
    });
    throw error;
  }
}
