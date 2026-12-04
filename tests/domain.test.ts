import { describe, expect, it } from "vitest";

import {
  buildActivityPayload,
  buildFeedbackText,
  buildMessagePayload,
  localChecks,
  type FeedbackDraft,
} from "../shared/c2s/feedback";
import { formatPhone, relativeTime } from "../shared/c2s/format";
import { normalizeLead, normalizeLeads } from "../shared/c2s/normalize";
import { filterLeads, matchesPropRef, propRefKey } from "../shared/c2s/search";
import type { C2sLeadEnvelope } from "../shared/c2s/types";
import { windowRange } from "../shared/c2s/windows";
import { demoLeads } from "../shared/demo/leads";

const demo = normalizeLeads(demoLeads());

function byRef(ref: string) {
  const lead = demo.find((item) => item.propRef === ref);
  if (!lead) throw new Error(`lead ${ref} ausente`);
  return lead;
}

const draft: FeedbackDraft = {
  interest: "quente",
  score: 4,
  positives: "Gostou da varanda",
  objections: "Achou o condomínio caro",
  nextStep: "Enviar comparativo",
  nextStepDate: "2026-12-10",
  tags: ["financiamento"],
};

describe("janelas", () => {
  it("calcula 7, 15 e 30 dias a partir de agora", () => {
    const now = new Date("2026-12-04T12:00:00.000Z");
    const week = windowRange(7, now);
    expect(week.from).toBe("2026-11-27T12:00:00.000Z");
    expect(week.to).toBe("2026-12-04T12:00:00.000Z");
    expect(windowRange(30, now).from).toBe("2026-11-04T12:00:00.000Z");
  });
});

describe("busca por imóvel", () => {
  it("normaliza separadores e caixa", () => {
    expect(propRefKey(" eco-101 ")).toBe("ECO101");
  });

  it("aceita igualdade e prefixo, rejeita valores no meio", () => {
    expect(matchesPropRef("ECO-101", "eco101")).toBe(true);
    expect(matchesPropRef("ECO-101", "ECO-1")).toBe(true);
    expect(matchesPropRef("ECO-1101", "101")).toBe(false);
    expect(matchesPropRef(null, "101")).toBe(false);
    expect(matchesPropRef("ECO-101", "")).toBe(true);
  });

  it("filtra a lista pelo código do imóvel", () => {
    const result = filterLeads(demo, { propRef: "eco-101" });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((lead) => lead.propRef === "ECO-101")).toBe(true);
  });
});

describe("filtros e pesquisa", () => {
  it("encontra por dígitos do telefone", () => {
    const result = filterLeads(demo, { search: "98811223" });
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Helena Prado");
  });

  it("filtra por estado e por vendedor", () => {
    const archived = filterLeads(demo, { status: "archived" });
    expect(archived.length).toBe(2);
    const seller = filterLeads(demo, { seller: "Bruno Lopes" });
    expect(seller.every((lead) => lead.sellerName === "Bruno Lopes")).toBe(true);
  });

  it("ordena por data de criação", () => {
    const asc = filterLeads(demo, { sort: "created_asc" });
    const desc = filterLeads(demo, { sort: "created_desc" });
    expect(asc[0].createdAt <= asc[1].createdAt).toBe(true);
    expect(desc[0].createdAt >= desc[1].createdAt).toBe(true);
  });
});

describe("normalização", () => {
  it("lê listagem e detalhe, incluindo propostas e atividades", () => {
    const lead = byRef("ECO-101");
    expect(lead.name).toBe("Helena Prado");
    expect(lead.statusAlias).toBe("under_negotiation");
    expect(lead.statusName).toBe("Em negociação");
    expect(lead.proposals).toHaveLength(1);
    expect(lead.activities).toHaveLength(1);
    expect(lead.messages).toHaveLength(1);
    expect(lead.tags).toContain("Quente");
  });

  it("tolera payload mínimo e campos ausentes", () => {
    const raw: C2sLeadEnvelope = { id: "enc_x", attributes: {} };
    const lead = normalizeLead(raw);
    expect(lead.name).toBe("Não identificado");
    expect(lead.propRef).toBeNull();
    expect(lead.messages).toHaveLength(0);
    expect(lead.statusAlias).toBe("unknown");
  });
});

describe("feedback", () => {
  it("compõe texto estruturado", () => {
    const text = buildFeedbackText(byRef("ECO-101"), draft, new Date("2026-12-04T12:00:00Z"));
    expect(text).toContain("Imóvel: [ECO-101]");
    expect(text).toContain("Interesse: Quente · nota 4/5");
    expect(text).toContain("Próximo passo: Enviar comparativo (10 de dez)");
    expect(text).toContain("Origem: Fale Comigo");
  });

  it("gera payloads distintos para mensagem e atividade", () => {
    const lead = byRef("ECO-101");
    const message = buildMessagePayload(lead, draft);
    expect(message.from).toBe("bot");
    expect(message.origin).toBe("fale_comigo");

    const activity = buildActivityPayload(lead, draft);
    expect(activity.send_push).toBe(false);
    expect(activity.type.activity).toBe(true);
    expect(activity.date.startsWith("2026-12-10")).toBe(true);
  });

  it("sinaliza conteúdo em falta nas verificações locais", () => {
    const checks = localChecks(byRef("ECO-101"), { ...draft, positives: "", objections: "" });
    const content = checks.find((check) => check.id === "content");
    expect(content?.passed).toBe(false);
  });
});

describe("demonstração", () => {
  it("cresce com a janela: 7 < 15 < 30 dias", () => {
    const count = (days: 7 | 15 | 30) => {
      const range = windowRange(days);
      return demo.filter((lead) => lead.createdAt >= range.from && lead.createdAt < range.to).length;
    };
    expect(count(7)).toBe(3);
    expect(count(15)).toBe(6);
    expect(count(30)).toBe(11);
  });
});

describe("formatação", () => {
  it("formata telefone brasileiro sem inventar dígitos", () => {
    expect(formatPhone("5511998811223")).toBe("+55 (11) 99881-1223");
    expect(formatPhone("1133224455")).toBe("(11) 3322-4455");
    expect(formatPhone(null)).toBe("—");
  });

  it("descreve tempo relativo", () => {
    const now = new Date("2026-12-04T12:00:00Z");
    expect(relativeTime("2026-12-04T09:00:00Z", now)).toBe("há 3 h");
    expect(relativeTime("2026-12-02T12:00:00Z", now)).toBe("há 2 d");
  });
});
