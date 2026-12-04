import {
  statusLabel,
  type C2sLeadEnvelope,
  type C2sRecord,
  type NormalizedActivity,
  type NormalizedLead,
  type NormalizedLogEntry,
  type NormalizedMessage,
  type NormalizedProposal,
} from "./types";

const record = (value: unknown): C2sRecord =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as C2sRecord) : {};

const text = (value: unknown): string | null => {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
};

const number = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const iso = (value: unknown): string | null => text(value);

function normalizeMessage(raw: unknown): NormalizedMessage | null {
  const item = record(raw);
  const body = text(item.body);
  if (!body) return null;
  return {
    id: text(item.id) ?? body.slice(0, 24),
    body,
    createdAt: iso(item.created_at),
    senderType: text(item.sender_type),
    recipientType: text(item.recipient_type),
  };
}

function normalizeLog(raw: unknown): NormalizedLogEntry | null {
  const item = record(raw);
  const body = text(item.body);
  if (!body) return null;
  return { body, createdAt: iso(item.created_at) };
}

function normalizeProposal(raw: unknown): NormalizedProposal | null {
  const item = record(raw);
  const attributes = record(item.attributes);
  const value = text(attributes.value_formatted) ?? text(attributes.value);
  if (!value && !text(attributes.notes)) return null;
  return {
    id: text(item.id) ?? value ?? "proposta",
    value,
    status: text(attributes.status),
    notes: text(attributes.notes),
    propRef: text(attributes.prop_ref),
    createdAt: iso(attributes.proposal_date) ?? iso(attributes.created_at),
  };
}

function normalizeActivity(raw: unknown): NormalizedActivity | null {
  const item = record(raw);
  const name = text(item.schedulated_action_name) ?? text(item.name);
  if (!name) return null;
  return {
    id: text(item.id) ?? name,
    name,
    date: iso(item.schedulated_action_date),
    status: text(item.status),
    description: text(item.description),
    sellerName: text(item.seller_name),
  };
}

function normalizeTags(raw: unknown): string[] {
  return list(raw)
    .map((tag) => (typeof tag === "string" ? tag : text(record(tag).name)))
    .filter((tag): tag is string => Boolean(tag));
}

/**
 * Converte um registo C2S (listagem ou detalhe) para o modelo da app.
 * Aceita tanto `attributes` no registo como campos no topo, porque a API já
 * devolveu as duas formas em versões diferentes.
 */
export function normalizeLead(raw: C2sLeadEnvelope): NormalizedLead {
  const attributes = record(raw.attributes);
  const pick = (key: string): unknown => attributes[key] ?? raw[key];

  const customer = record(pick("customer"));
  const product = record(pick("product"));
  const seller = record(pick("seller"));
  const channel = record(pick("channel"));
  const source = record(pick("lead_source"));
  const status = record(pick("lead_status"));
  const utm = record(pick("utm_attributes"));
  const details = record(product.real_estate_detail);
  const done = record(pick("done_details"));

  const statusAlias = (text(status.alias) ?? text(status.name) ?? "unknown").toLowerCase();

  const messages = [...list(raw.messages), ...list(attributes.messages), ...list(pick("messages"))]
    .map(normalizeMessage)
    .filter((item): item is NormalizedMessage => item !== null);

  const uniqueMessages = Array.from(new Map(messages.map((item) => [item.id, item])).values());

  return {
    id: text(raw.id) ?? text(pick("id")) ?? "",
    internalId: number(raw.internal_id) ?? number(pick("internal_id")),
    name: text(customer.name) ?? "Não identificado",
    phone: text(customer.phone),
    phone2: text(customer.phone2),
    email: text(customer.email),
    propRef: text(product.prop_ref),
    description: text(pick("description")) ?? text(product.description),
    price: text(product.price),
    priceValue: number(product.price_float),
    city: text(product.city),
    neighbourhood: text(product.neighbourhood),
    negotiation: text(details.negotiation_name),
    sellerName: text(seller.name),
    sellerEmail: text(seller.email),
    channel: text(channel.name),
    source: text(source.name),
    statusAlias,
    statusName: statusLabel(statusAlias, text(status.name)),
    createdAt: iso(pick("created_at")) ?? new Date(0).toISOString(),
    updatedAt: iso(pick("updated_at")) ?? iso(pick("created_at")) ?? new Date(0).toISOString(),
    lastActivityAt: iso(pick("last_activity_date")),
    observation: text(pick("observation")),
    tags: normalizeTags(record(pick("attributes")).tags ?? pick("tags")),
    messages: uniqueMessages.sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? "")),
    logs: list(attributes.log)
      .map(normalizeLog)
      .filter((item): item is NormalizedLogEntry => item !== null)
      .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")),
    proposals: list(pick("proposal"))
      .map(normalizeProposal)
      .filter((item): item is NormalizedProposal => item !== null),
    activities: Array.from(
      new Map(
        [...list(raw.schedulated_actions), ...list(attributes.schedulated_actions)]
          .map(normalizeActivity)
          .filter((item): item is NormalizedActivity => item !== null)
          .map((item) => [item.id, item]),
      ).values(),
    ),
    utm: {
      source: text(utm.utm_source),
      medium: text(utm.utm_medium),
      campaign: text(utm.utm_campaign),
    },
    done: done.done === true,
  };
}

export function normalizeLeads(raw: C2sLeadEnvelope[]): NormalizedLead[] {
  return raw.map(normalizeLead);
}
