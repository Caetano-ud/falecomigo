import { formatDay } from "./format";
import type { NormalizedLead } from "./types";

export const INTEREST_LEVELS = ["quente", "morno", "frio"] as const;
export type InterestLevel = (typeof INTEREST_LEVELS)[number];

export const INTEREST_LABELS: Record<InterestLevel, string> = {
  quente: "Quente",
  morno: "Morno",
  frio: "Frio",
};

export type FeedbackStrategy = "create_message" | "create_activity" | "clipboard";

export interface FeedbackDraft {
  interest: InterestLevel;
  score: number;
  positives: string;
  objections: string;
  nextStep: string;
  nextStepDate: string | null;
  tags: string[];
}

export interface FeedbackStrategyInfo {
  id: FeedbackStrategy;
  label: string;
  endpoint: string | null;
  state: "blocked" | "safe";
  summary: string;
  warning: string;
}

/**
 * Os dois endpoints de escrita existem, mas nenhum está validado como "nota interna".
 * `create_message` devolve uma mensagem com `recipient_type: "Customer"` — pode chegar
 * ao cliente. `create_activity` cria uma atividade agendada visível para o vendedor.
 * Até validação, ambos ficam bloqueados por omissão no servidor.
 */
export const STRATEGIES: FeedbackStrategyInfo[] = [
  {
    id: "clipboard",
    label: "Copiar para o C2S",
    endpoint: null,
    state: "safe",
    summary: "Texto pronto a colar na observação do lead, dentro do C2S.",
    warning: "Não grava nada automaticamente. É o caminho seguro enquanto a escrita não for validada.",
  },
  {
    id: "create_message",
    label: "Mensagem no lead",
    endpoint: "POST /leads/:id/create_message",
    state: "blocked",
    summary: "Cria uma mensagem no histórico do lead.",
    warning:
      "A resposta documentada devolve uma mensagem com recipient_type \"Customer\": não é uma nota interna. Pode ser entregue ao cliente.",
  },
  {
    id: "create_activity",
    label: "Atividade no lead",
    endpoint: "POST /leads/:id/create_activity",
    state: "blocked",
    summary: "Cria uma atividade agendada com o texto do feedback.",
    warning:
      "Cria uma ação agendada visível para o vendedor (com send_push=false). Exige uma data e ainda não foi validado como registo interno.",
  },
];

export function strategyInfo(id: FeedbackStrategy): FeedbackStrategyInfo {
  return STRATEGIES.find((item) => item.id === id) ?? STRATEGIES[0];
}

export function emptyDraft(): FeedbackDraft {
  return {
    interest: "morno",
    score: 3,
    positives: "",
    objections: "",
    nextStep: "",
    nextStepDate: null,
    tags: [],
  };
}

export function isDraftReady(draft: FeedbackDraft): boolean {
  return draft.positives.trim().length >= 3 || draft.objections.trim().length >= 3;
}

/** Resumo estruturado, legível no histórico do CRM. */
export function buildFeedbackText(
  lead: NormalizedLead,
  draft: FeedbackDraft,
  now: Date = new Date(),
): string {
  const lines: string[] = [];
  lines.push(`Feedback de visita — ${formatDay(now.toISOString())}`);
  lines.push(
    `Imóvel: ${lead.propRef ? `[${lead.propRef}] ` : ""}${lead.description ?? "sem descrição"}`,
  );
  lines.push(`Interesse: ${INTEREST_LABELS[draft.interest]} · nota ${draft.score}/5`);
  if (draft.positives.trim()) lines.push(`Pontos positivos: ${draft.positives.trim()}`);
  if (draft.objections.trim()) lines.push(`Objeções: ${draft.objections.trim()}`);
  if (draft.nextStep.trim()) {
    lines.push(
      `Próximo passo: ${draft.nextStep.trim()}${draft.nextStepDate ? ` (${formatDay(draft.nextStepDate)})` : ""}`,
    );
  }
  if (draft.tags.length > 0) lines.push(`Etiquetas: ${draft.tags.join(", ")}`);
  lines.push("Origem: Fale Comigo");
  return lines.join("\n");
}

export interface MessagePayload {
  body: string;
  from: "bot";
  origin: "fale_comigo";
  message_type: "text";
  sender_name: string;
  external_id: string;
}

export interface ActivityPayload {
  date: string;
  type: { activity: true };
  body: string;
  send_push: false;
  title: string;
}

export function buildMessagePayload(
  lead: NormalizedLead,
  draft: FeedbackDraft,
  now: Date = new Date(),
): MessagePayload {
  return {
    body: buildFeedbackText(lead, draft, now),
    from: "bot",
    origin: "fale_comigo",
    message_type: "text",
    sender_name: "Fale Comigo",
    external_id: `falecomigo-${lead.id.slice(0, 8)}-${now.getTime()}`,
  };
}

export function buildActivityPayload(
  lead: NormalizedLead,
  draft: FeedbackDraft,
  now: Date = new Date(),
): ActivityPayload {
  const date = draft.nextStepDate
    ? new Date(`${draft.nextStepDate}T12:00:00-03:00`).toISOString()
    : new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

  return {
    date,
    type: { activity: true },
    body: buildFeedbackText(lead, draft, now),
    send_push: false,
    title: `Feedback de visita${lead.propRef ? ` · ${lead.propRef}` : ""}`,
  };
}

export function buildPayload(
  strategy: FeedbackStrategy,
  lead: NormalizedLead,
  draft: FeedbackDraft,
  now: Date = new Date(),
): Record<string, unknown> | null {
  if (strategy === "create_message") return { ...buildMessagePayload(lead, draft, now) };
  if (strategy === "create_activity") return { ...buildActivityPayload(lead, draft, now) };
  return null;
}

export interface SimulationCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

/** Verificações locais antes de qualquer tentativa de escrita. */
export function localChecks(lead: NormalizedLead, draft: FeedbackDraft): SimulationCheck[] {
  return [
    {
      id: "lead-id",
      label: "ID criptografado do lead",
      passed: lead.id.length > 8,
      detail: lead.id ? `${lead.id.slice(0, 6)}…${lead.id.slice(-4)}` : "ausente",
    },
    {
      id: "prop-ref",
      label: "Código do imóvel no lead",
      passed: Boolean(lead.propRef),
      detail: lead.propRef ?? "sem prop_ref — feedback ficará sem referência de imóvel",
    },
    {
      id: "content",
      label: "Feedback com substância",
      passed: isDraftReady(draft),
      detail: isDraftReady(draft) ? "tem pontos positivos ou objeções" : "falta descrever pontos positivos ou objeções",
    },
    {
      id: "next-step",
      label: "Próximo passo",
      passed: draft.nextStep.trim().length > 0,
      detail: draft.nextStep.trim() ? draft.nextStep.trim() : "não definido",
    },
  ];
}
