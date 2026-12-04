import type { C2sLeadEnvelope, C2sRecord } from "../c2s/types";

/**
 * Dados de demonstração no formato cru do C2S (listagem/detalhe), para que o mesmo
 * normalizador e os mesmos filtros sejam exercitados sem token. As datas são relativas
 * ao momento da chamada, de modo que as janelas de 7, 15 e 30 dias mostram volumes
 * diferentes.
 */

const DAY = 24 * 60 * 60 * 1000;

function iso(daysAgo: number, hour = 10, minute = 0): string {
  const date = new Date(Date.now() - daysAgo * DAY);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

interface DemoInput {
  id: string;
  internalId: number;
  name: string;
  phone: string;
  email: string;
  propRef: string;
  description: string;
  price: string;
  priceValue: number;
  neighbourhood: string;
  city: string;
  seller: string;
  channel: string;
  source: string;
  status: { id: number; alias: string; name: string };
  createdDaysAgo: number;
  updatedDaysAgo: number;
  lastActivityDaysAgo?: number;
  observation?: string;
  tags?: string[];
  logs?: { body: string; daysAgo: number }[];
  messages?: { body: string; daysAgo: number; sender: "Seller" | "Customer" }[];
  proposal?: { value: number; status: string; notes: string } | null;
  activities?: { name: string; daysAhead: number; status: string; description?: string }[];
  utm?: { source?: string; medium?: string; campaign?: string };
}

const STATUS = {
  new: { id: 0, alias: "new", name: "Novo" },
  negotiating: { id: 1, alias: "under_negotiation", name: "Em negociação" },
  converted: { id: 2, alias: "converted", name: "Convertido" },
  archived: { id: 3, alias: "archived", name: "Arquivado" },
  pending: { id: 5, alias: "pending", name: "Pendente" },
};

function makeLead(input: DemoInput): C2sLeadEnvelope {
  const createdAt = iso(input.createdDaysAgo, 9, 20);
  const updatedAt = iso(input.updatedDaysAgo, 16, 40);
  const lastActivity =
    input.lastActivityDaysAgo !== undefined ? iso(input.lastActivityDaysAgo, 18, 5) : null;

  const logs: C2sRecord[] = [
    ...(input.logs ?? []).map((log) => ({ body: log.body, created_at: iso(log.daysAgo, 11, 12) })),
    { body: `Lead criado por Integração para ${input.seller}`, created_at: createdAt },
  ];

  const messages = (input.messages ?? []).map((message, index) => ({
    id: `${input.id}-msg-${index}`,
    body: message.body,
    sender_type: message.sender,
    recipient_type: message.sender === "Seller" ? "Customer" : "Seller",
    created_at: iso(message.daysAgo, 11, 30),
  }));

  const attributes: C2sRecord = {
    log: logs,
    tags: (input.tags ?? []).map((tag, index) => ({ id: `${input.id}-tag-${index}`, name: tag })),
    url: "",
    seller: {
      id: `seller-${input.seller.toLowerCase().replace(/\s+/g, "-")}`,
      name: input.seller,
      email: `${input.seller.split(" ")[0].toLowerCase()}@escodelar.com.br`,
      phone: "5511988880000",
      company: "Escodelar",
      company_id: "demo-company",
      external_id: "",
      is_recipient: 1,
      external_name: null,
      can_view_bucket: true,
    },
    channel: { id: 2, name: input.channel },
    company: { id: "demo-company", name: "Escodelar", language: "pt-BR" },
    product: {
      id: `product-${input.propRef}`,
      city: input.city,
      year: null,
      brand: null,
      model: null,
      price: input.price,
      version: null,
      prop_ref: input.propRef,
      description: input.description,
      price_float: input.priceValue,
      license_plate: null,
      neighbourhood: input.neighbourhood,
      real_estate_detail: { negotiation_name: "Compra" },
    },
    read_at: updatedAt,
    customer: {
      id: `customer-${input.id}`,
      name: input.name,
      email: input.email,
      phone: input.phone,
      phone2: null,
      phone_global: `+${input.phone}`,
    },
    messages: [],
    proposal: input.proposal
      ? [
          {
            id: `${input.id}-proposal`,
            type: "proposal",
            attributes: {
              notes: input.proposal.notes,
              value: input.proposal.value,
              status: input.proposal.status,
              prop_ref: input.propRef,
              created_at: iso(Math.max(input.createdDaysAgo - 1, 0), 15, 0),
              updated_at: iso(Math.max(input.createdDaysAgo - 1, 0), 15, 0),
              proposal_date: iso(Math.max(input.createdDaysAgo - 1, 0), 15, 0),
              payment_method: "Financiamento",
              value_formatted: input.proposal.value.toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
                maximumFractionDigits: 0,
              }),
              status_changed_at: null,
              payment_method_ids: [2],
              from_hierarchy_company: null,
            },
          },
        ]
      : [],
    created_at: createdAt,
    created_by: { id: "integration", name: "Integração", email: "integracao@escodelar.com.br" },
    replied_at: null,
    updated_at: updatedAt,
    description: input.description,
    is_favorite: false,
    lead_source: { id: 542, name: input.source },
    lead_status: input.status,
    observation: input.observation ?? "",
    demo_company: false,
    done_deal_at: null,
    done_details: { done: false, done_price: null, done_details: null },
    lost_reasons: { name: null },
    collaborators: [],
    funnel_status: { status: "In attendance" },
    utm_attributes: {
      gclid: null,
      fbclid: null,
      utm_url: "https://escodelar.com.br/empreendimentos",
      utm_term: null,
      utm_medium: input.utm?.medium ?? "cpc",
      utm_source: input.utm?.source ?? "google",
      utm_content: null,
      utm_campaign: input.utm?.campaign ?? "institucional",
    },
    archive_details: { archived: input.status.alias === "archived", archive_notes: null },
    last_activity_date: lastActivity,
    external_created_at: null,
    schedulated_actions: [],
    from_hierarchy_company: null,
  };

  const activities = (input.activities ?? []).map((activity, index) => ({
    id: `${input.id}-activity-${index}`,
    status: activity.status,
    seller_id: `seller-${index}`,
    created_at: createdAt,
    description: activity.description ?? null,
    seller_name: input.seller,
    schedulated_action_date: iso(-activity.daysAhead, 10, 0),
    schedulated_action_name: activity.name,
    schedulated_action_type_id: 3,
    schedulated_action_type_alias: "feedback_customer",
  }));

  return {
    id: `enc_${input.id}_${input.propRef.replace(/[^a-z0-9]/gi, "").toLowerCase()}`,
    type: "lead",
    internal_id: input.internalId,
    attributes,
    messages,
    schedulated_actions: activities,
  };
}

const DEMO_INPUTS: DemoInput[] = [
  {
    id: "l01",
    internalId: 104201,
    name: "Helena Prado",
    phone: "5511998811223",
    email: "helena.prado@email.com",
    propRef: "ECO-101",
    description: "Apartamento 3 quartos com varanda, 118 m²",
    price: "1.250.000,00",
    priceValue: 1250000,
    neighbourhood: "Vila Madalena",
    city: "São Paulo",
    seller: "Marina Costa",
    channel: "WhatsApp",
    source: "Google Ads",
    status: STATUS.negotiating,
    createdDaysAgo: 1,
    updatedDaysAgo: 0,
    lastActivityDaysAgo: 0,
    tags: ["Quente", "Financiamento"],
    logs: [{ body: "Visita realizada · acompanhada por Marina Costa", daysAgo: 1 }],
    messages: [{ body: "Adorei a varanda, mas o condomínio parece alto.", daysAgo: 1, sender: "Customer" }],
    proposal: { value: 1180000, status: "em_aberto", notes: "Cliente pede desconto para pagamento à vista" },
    activities: [{ name: "Retornar para o cliente", daysAhead: 1, status: "Em aberto", description: "Enviar comparativo de condomínio" }],
    utm: { campaign: "vila-madalena" },
  },
  {
    id: "l02",
    internalId: 104188,
    name: "Rafael Andrade",
    phone: "5511987745120",
    email: "rafael.andrade@email.com",
    propRef: "ECO-214",
    description: "Cobertura duplex 2 suítes, 165 m²",
    price: "2.480.000,00",
    priceValue: 2480000,
    neighbourhood: "Jardins",
    city: "São Paulo",
    seller: "Marina Costa",
    channel: "Showroom",
    source: "Indicação",
    status: STATUS.new,
    createdDaysAgo: 3,
    updatedDaysAgo: 2,
    lastActivityDaysAgo: 2,
    tags: ["Visita marcada"],
    logs: [{ body: "Visita agendada para sábado, 10h", daysAgo: 2 }],
    activities: [{ name: "Visita ao imóvel", daysAhead: 2, status: "Em aberto" }],
    utm: { source: "indicacao", medium: "referral", campaign: "jardins" },
  },
  {
    id: "l03",
    internalId: 104150,
    name: "Camila Ferreira",
    phone: "5511972233445",
    email: "camila.ferreira@email.com",
    propRef: "ECO-101",
    description: "Apartamento 3 quartos com varanda, 118 m²",
    price: "1.250.000,00",
    priceValue: 1250000,
    neighbourhood: "Vila Madalena",
    city: "São Paulo",
    seller: "Bruno Lopes",
    channel: "Internet",
    source: "Portal",
    status: STATUS.pending,
    createdDaysAgo: 5,
    updatedDaysAgo: 4,
    lastActivityDaysAgo: 4,
    observation: "Aguardando aprovação de crédito",
    tags: ["Crédito"],
    messages: [{ body: "Consegui a pré-aprovação do banco.", daysAgo: 4, sender: "Customer" }],
    activities: [{ name: "Retornar para o cliente", daysAhead: 0, status: "Em aberto", description: "Confirmar documentação" }],
  },
  {
    id: "l04",
    internalId: 104099,
    name: "Otávio Menezes",
    phone: "5511966554433",
    email: "otavio.menezes@email.com",
    propRef: "ECO-330",
    description: "Casa térrea 4 quartos com piscina, 240 m²",
    price: "3.100.000,00",
    priceValue: 3100000,
    neighbourhood: "Alto de Pinheiros",
    city: "São Paulo",
    seller: "Bruno Lopes",
    channel: "WhatsApp",
    source: "Google Ads",
    status: STATUS.archived,
    createdDaysAgo: 8,
    updatedDaysAgo: 6,
    lastActivityDaysAgo: 6,
    logs: [{ body: "O status foi alterado para Arquivado por Marina Costa. | Detalhes: comprou outro imóvel", daysAgo: 6 }],
  },
  {
    id: "l05",
    internalId: 104077,
    name: "Luísa Bandeira",
    phone: "5511911223344",
    email: "luisa.bandeira@email.com",
    propRef: "ECO-214",
    description: "Cobertura duplex 2 suítes, 165 m²",
    price: "2.480.000,00",
    priceValue: 2480000,
    neighbourhood: "Jardins",
    city: "São Paulo",
    seller: "Marina Costa",
    channel: "Internet",
    source: "Portal",
    status: STATUS.negotiating,
    createdDaysAgo: 10,
    updatedDaysAgo: 3,
    lastActivityDaysAgo: 3,
    tags: ["Quente"],
    messages: [
      { body: "Podemos ver a cobertura novamente na quinta?", daysAgo: 3, sender: "Customer" },
    ],
    proposal: { value: 2350000, status: "em_aberto", notes: "Proposta com 30% de entrada" },
    activities: [{ name: "Retornar para o cliente", daysAhead: 3, status: "Em aberto", description: "Confirmar segunda visita" }],
    utm: { campaign: "jardins-alto-padrao" },
  },
  {
    id: "l06",
    internalId: 104061,
    name: "Diego Sartori",
    phone: "5511944332211",
    email: "diego.sartori@email.com",
    propRef: "ECO-402",
    description: "Studio mobiliado 38 m²",
    price: "620.000,00",
    priceValue: 620000,
    neighbourhood: "Pinheiros",
    city: "São Paulo",
    seller: "Bruno Lopes",
    channel: "WhatsApp",
    source: "Meta Ads",
    status: STATUS.new,
    createdDaysAgo: 12,
    updatedDaysAgo: 11,
    lastActivityDaysAgo: 11,
    logs: [{ body: "Lead marcado como interagido pelo WhatsApp", daysAgo: 11 }],
  },
  {
    id: "l07",
    internalId: 104032,
    name: "Patrícia Nogueira",
    phone: "5511995566778",
    email: "patricia.nogueira@email.com",
    propRef: "ECO-330",
    description: "Casa térrea 4 quartos com piscina, 240 m²",
    price: "3.100.000,00",
    priceValue: 3100000,
    neighbourhood: "Alto de Pinheiros",
    city: "São Paulo",
    seller: "Marina Costa",
    channel: "Showroom",
    source: "Indicação",
    status: STATUS.converted,
    createdDaysAgo: 16,
    updatedDaysAgo: 9,
    lastActivityDaysAgo: 9,
    tags: ["Fechado"],
    proposal: { value: 3050000, status: "aceita", notes: "Assinatura prevista para dezembro" },
  },
  {
    id: "l08",
    internalId: 103988,
    name: "André Vasconcelos",
    phone: "5511933445566",
    email: "andre.vasconcelos@email.com",
    propRef: "ECO-402",
    description: "Studio mobiliado 38 m²",
    price: "620.000,00",
    priceValue: 620000,
    neighbourhood: "Pinheiros",
    city: "São Paulo",
    seller: "Bruno Lopes",
    channel: "Internet",
    source: "Portal",
    status: STATUS.negotiating,
    createdDaysAgo: 19,
    updatedDaysAgo: 14,
    lastActivityDaysAgo: 14,
    observation: "Investidor, quer rentabilidade acima de 0,6%",
  },
  {
    id: "l09",
    internalId: 103950,
    name: "Sofia Ribeiro",
    phone: "5511977889900",
    email: "sofia.ribeiro@email.com",
    propRef: "ECO-508",
    description: "Apartamento garden 2 quartos, 96 m²",
    price: "980.000,00",
    priceValue: 980000,
    neighbourhood: "Perdizes",
    city: "São Paulo",
    seller: "Marina Costa",
    channel: "WhatsApp",
    source: "Google Ads",
    status: STATUS.new,
    createdDaysAgo: 22,
    updatedDaysAgo: 20,
    lastActivityDaysAgo: 20,
    messages: [{ body: "Vocês têm algo parecido em Perdizes até 1 milhão?", daysAgo: 20, sender: "Customer" }],
  },
  {
    id: "l10",
    internalId: 103901,
    name: "Gustavo Pinheiro",
    phone: "5511922113344",
    email: "gustavo.pinheiro@email.com",
    propRef: "ECO-508",
    description: "Apartamento garden 2 quartos, 96 m²",
    price: "980.000,00",
    priceValue: 980000,
    neighbourhood: "Perdizes",
    city: "São Paulo",
    seller: "Bruno Lopes",
    channel: "Internet",
    source: "Portal",
    status: STATUS.archived,
    createdDaysAgo: 26,
    updatedDaysAgo: 21,
    lastActivityDaysAgo: 21,
  },
  {
    id: "l11",
    internalId: 103844,
    name: "Beatriz Camargo",
    phone: "5511966334477",
    email: "beatriz.camargo@email.com",
    propRef: "ECO-615",
    description: "Sobrado 3 suítes em condomínio, 205 m²",
    price: "1.890.000,00",
    priceValue: 1890000,
    neighbourhood: "Morumbi",
    city: "São Paulo",
    seller: "Marina Costa",
    channel: "Showroom",
    source: "Indicação",
    status: STATUS.negotiating,
    createdDaysAgo: 29,
    updatedDaysAgo: 12,
    lastActivityDaysAgo: 12,
    tags: ["Quente", "Condomínio"],
    proposal: { value: 1800000, status: "em_aberto", notes: "Aguarda contraproposta do proprietário" },
    activities: [{ name: "Retornar para o cliente", daysAhead: 4, status: "Em aberto" }],
  },
  {
    id: "l12",
    internalId: 103799,
    name: "Marcos Tavares",
    phone: "5511955443322",
    email: "marcos.tavares@email.com",
    propRef: "ECO-615",
    description: "Sobrado 3 suítes em condomínio, 205 m²",
    price: "1.890.000,00",
    priceValue: 1890000,
    neighbourhood: "Morumbi",
    city: "São Paulo",
    seller: "Bruno Lopes",
    channel: "WhatsApp",
    source: "Meta Ads",
    status: STATUS.pending,
    createdDaysAgo: 33,
    updatedDaysAgo: 30,
    lastActivityDaysAgo: 30,
  },
  {
    id: "l13",
    internalId: 103701,
    name: "Elisa Monteiro",
    phone: "5511988776655",
    email: "elisa.monteiro@email.com",
    propRef: "ECO-101",
    description: "Apartamento 3 quartos com varanda, 118 m²",
    price: "1.250.000,00",
    priceValue: 1250000,
    neighbourhood: "Vila Madalena",
    city: "São Paulo",
    seller: "Marina Costa",
    channel: "Internet",
    source: "Google Ads",
    status: STATUS.converted,
    createdDaysAgo: 38,
    updatedDaysAgo: 25,
    lastActivityDaysAgo: 25,
    utm: { campaign: "vila-madalena" },
  },
  {
    id: "l14",
    internalId: 103655,
    name: "Tiago Rezende",
    phone: "5511911335577",
    email: "tiago.rezende@email.com",
    propRef: "ECO-402",
    description: "Studio mobiliado 38 m²",
    price: "620.000,00",
    priceValue: 620000,
    neighbourhood: "Pinheiros",
    city: "São Paulo",
    seller: "Bruno Lopes",
    channel: "Internet",
    source: "Portal",
    status: STATUS.new,
    createdDaysAgo: 41,
    updatedDaysAgo: 39,
    lastActivityDaysAgo: 39,
  },
  {
    id: "l15",
    internalId: 103611,
    name: "Renata Duarte",
    phone: "5511977228811",
    email: "renata.duarte@email.com",
    propRef: "ECO-330",
    description: "Casa térrea 4 quartos com piscina, 240 m²",
    price: "3.100.000,00",
    priceValue: 3100000,
    neighbourhood: "Alto de Pinheiros",
    city: "São Paulo",
    seller: "Marina Costa",
    channel: "Showroom",
    source: "Indicação",
    status: STATUS.negotiating,
    createdDaysAgo: 44,
    updatedDaysAgo: 35,
    lastActivityDaysAgo: 35,
  },
];

export function demoLeads(): C2sLeadEnvelope[] {
  return DEMO_INPUTS.map(makeLead);
}

export function demoLeadById(id: string): C2sLeadEnvelope | null {
  return demoLeads().find((lead) => lead.id === id) ?? null;
}

export const DEMO_COMPANY = {
  companyName: "Escodelar (demonstração)",
  companyId: "demo-company",
  subCompanies: [
    { companyId: "demo-company", companyName: "Escodelar — Matriz" },
    { companyId: "demo-company-2", companyName: "Escodelar — Vila Madalena" },
  ],
};
