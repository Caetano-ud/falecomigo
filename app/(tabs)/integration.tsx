import * as Linking from "expo-linking";
import { useState } from "react";
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from "react-native";

import { Button, Display, Eyebrow, Field, KeyValue, Mono, Section, Stamp } from "@/components/ui/primitives";
import { useC2sStatus } from "@/hooks/use-c2s";
import { useAppState } from "@/lib/app-state";
import { trpc } from "@/lib/trpc";
import { formatDateTime } from "@/shared/c2s/format";

const DOCS_URL = "https://docs-api-leads.c2sapp.com/docs.html";

const SAMPLE_RESPONSE = `{
  "data": [{
    "id": "a1b2…c5d6",
    "type": "lead",
    "internal_id": 12345678,
    "attributes": {
      "lead_status": { "id": 1, "alias": "under_negotiation", "name": "Em negociação" },
      "customer": { "name": "João Silva", "phone": "5511999999999", "email": "joao@email.com" },
      "product": { "prop_ref": "101", "description": "Apartamento 3 quartos", "price": "350.000,00" },
      "seller": { "name": "Maria Vendedora" },
      "created_at": "2026-04-16T11:40:26.000-03:00"
    }
  }],
  "pagination": { "per_page": 50, "total_count": 150, "total_pages": 3, "current_page": 1 }
}`;

const CONTRACT_ROWS: { method: string; path: string; note: string; state: "ok" | "pending" }[] = [
  { method: "GET", path: "/me", note: "Valida o token e devolve empresa e sub-empresas", state: "ok" },
  {
    method: "GET",
    path: "/leads",
    note: "created_gte, created_lt, perpage ≤ 50, paginação por total_pages",
    state: "ok",
  },
  { method: "GET", path: "/leads/:id", note: "Detalhe pelo ID criptografado do lead", state: "ok" },
  {
    method: "GET",
    path: "/leads?prop_ref=…",
    note: "Não documentado: a busca por imóvel filtra os leads já carregados",
    state: "pending",
  },
  {
    method: "GET",
    path: "/leads?visit_date=…",
    note: "Não documentado: a janela usa a data de criação",
    state: "pending",
  },
  {
    method: "POST",
    path: "/leads/:id/create_message",
    note: "Devolve mensagem com recipient_type \"Customer\" — não é nota interna",
    state: "pending",
  },
  {
    method: "POST",
    path: "/leads/:id/create_activity",
    note: "Cria atividade agendada (send_push:false) — a validar como registo",
    state: "pending",
  },
];

export default function IntegrationScreen() {
  const statusQuery = useC2sStatus();
  const utils = trpc.useUtils();
  const { accessCode, setAccessCode } = useAppState();

  const [token, setToken] = useState("");
  const [code, setCode] = useState(accessCode ?? "");
  const [showSample, setShowSample] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const status = statusQuery.data;

  const refresh = async () => {
    await Promise.all([utils.c2s.status.invalidate(), utils.c2s.list.invalidate()]);
  };

  const configure = trpc.c2s.configureToken.useMutation({
    onSuccess: async (data) => {
      setToken("");
      setError(null);
      setFeedback(`Token validado: ${data.company.companyName}.`);
      await refresh();
    },
    onError: (mutationError) => {
      setFeedback(null);
      setError(mutationError.message);
    },
  });

  const validate = trpc.c2s.validate.useMutation({
    onSuccess: (data) => {
      setError(null);
      setFeedback(`Ligação confirmada com ${data.company.companyName}.`);
      void refresh();
    },
    onError: (mutationError) => {
      setFeedback(null);
      setError(mutationError.message);
    },
  });

  const clear = trpc.c2s.clearToken.useMutation({
    onSuccess: async () => {
      setError(null);
      setFeedback("Token removido do servidor. A app voltou ao modo demonstração.");
      await refresh();
    },
    onError: (mutationError) => setError(mutationError.message),
  });

  const saveCode = async () => {
    await setAccessCode(code);
    setFeedback("Código de equipa guardado neste dispositivo.");
    await refresh();
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingBottom: 44 }} keyboardShouldPersistTaps="handled">
        <View className="gap-6 px-5 pt-2">
          <View className="gap-1">
            <Display size="lg">Integração</Display>
            <Text className="text-[13px] leading-5 text-muted">
              O que já está documentado no C2S, o que a app faz hoje e o que continua pendente.
            </Text>
          </View>

          {feedback ? (
            <View className="rounded-xl border border-success/50 bg-surface px-3 py-2">
              <Text className="text-[12px] leading-4 text-success">{feedback}</Text>
            </View>
          ) : null}
          {error ? (
            <View className="rounded-xl border border-error/50 bg-surface px-3 py-2">
              <Text className="text-[12px] leading-4 text-error">{error}</Text>
            </View>
          ) : null}

          <Section
            title="Ligação C2S"
            action={
              <Stamp
                label={status?.connected ? "ligado" : "demonstração"}
                tone={status?.connected ? "success" : "warning"}
              />
            }
          >
            {statusQuery.isLoading ? (
              <ActivityIndicator />
            ) : statusQuery.error ? (
              <View className="gap-2 rounded-2xl border border-error/50 bg-surface p-4">
                <Display size="sm">Não foi possível ler a configuração</Display>
                <Text className="text-[12px] leading-5 text-muted">{statusQuery.error.message}</Text>
                <Button label="Tentar novamente" variant="secondary" onPress={() => statusQuery.refetch()} />
              </View>
            ) : (
              <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
                <KeyValue label="Fonte" value={status?.source === "c2s" ? "Contact2Sale" : "Dados de exemplo"} />
                <KeyValue label="Empresa" value={status?.companyName} />
                <KeyValue label="company_id" value={status?.companyId} />
                <KeyValue label="Token" value={status?.maskedToken ?? "não configurado"} />
                <KeyValue
                  label="Origem do token"
                  value={
                    status?.tokenSource === "env"
                      ? "C2S_API_TOKEN (ambiente)"
                      : status?.tokenSource === "database"
                        ? "base de dados (cifrado)"
                        : "nenhuma"
                  }
                />
                <KeyValue label="Validado em" value={status?.validatedAt ? formatDateTime(status.validatedAt) : null} />

                {status && status.subCompanies.length > 0 ? (
                  <View className="gap-1 pt-1">
                    <Eyebrow>Sub-empresas</Eyebrow>
                    {status.subCompanies.map((company) => (
                      <Text key={company.companyId} className="text-[12px] text-foreground">
                        · {company.companyName}
                      </Text>
                    ))}
                  </View>
                ) : null}

                <View className="gap-2 pt-2">
                  {status?.connected ? (
                    <View className="flex-row gap-2">
                      <Button
                        label={validate.isPending ? "A validar…" : "Validar novamente"}
                        variant="secondary"
                        disabled={validate.isPending}
                        onPress={() => validate.mutate({})}
                        className="flex-1"
                      />
                      <Button
                        label="Remover token"
                        variant="ghost"
                        disabled={clear.isPending || status.tokenSource === "env"}
                        onPress={() => clear.mutate()}
                        className="flex-1"
                      />
                    </View>
                  ) : null}

                  <Field
                    label="Token do C2S"
                    placeholder="Cole aqui o token gerado na integração do C2S"
                    value={token}
                    onChangeText={setToken}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    hint="Viaja uma vez por HTTPS e fica cifrado no servidor. A app só volta a mostrar os últimos 4 caracteres."
                  />
                  <Button
                    label={configure.isPending ? "A validar…" : "Validar e guardar no servidor"}
                    disabled={configure.isPending || token.trim().length < 8}
                    onPress={() => configure.mutate({ token: token.trim() })}
                  />
                  {status?.tokenSource === "env" ? (
                    <Text className="text-[11px] leading-4 text-muted">
                      O token vem da variável de ambiente do servidor; o campo acima não a substitui.
                    </Text>
                  ) : null}
                </View>
              </View>
            )}
          </Section>

          <Section
            title="Código de equipa"
            action={
              <Stamp
                label={status?.accessCodeRequired ? "protegido" : "proxy aberto"}
                tone={status?.accessCodeRequired ? "success" : "warning"}
              />
            }
          >
            <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
              <Text className="text-[12px] leading-5 text-foreground">
                {status?.accessCodeRequired
                  ? "Este servidor exige um código de equipa em cada pedido (APP_ACCESS_CODE)."
                  : "Opcional: sem APP_ACCESS_CODE no servidor, quem alcançar o proxy consegue ler os leads. Em produção, defina o código."}
              </Text>
              <Field
                label="Código"
                placeholder="Código partilhado pela equipa"
                value={code}
                onChangeText={setCode}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Button label="Guardar neste dispositivo" variant="secondary" onPress={() => void saveCode()} />
            </View>
          </Section>

          <Section
            title="Escrita no CRM"
            action={
              <Stamp
                label={status?.writeEnabled ? "ativa" : "bloqueada"}
                tone={status?.writeEnabled ? "success" : "warning"}
              />
            }
          >
            <View className="gap-3 rounded-2xl border border-warning/50 bg-surface p-4">
              <Text className="text-[12px] leading-5 text-foreground">{status?.writeBlockReason}</Text>
              <View className="gap-1">
                <Eyebrow>Alternativas hoje</Eyebrow>
                <Text className="text-[12px] leading-5 text-foreground">
                  · Copiar o resumo estruturado e colar na observação do lead dentro do C2S.
                </Text>
                <Text className="text-[12px] leading-5 text-foreground">
                  · Guardar o feedback como rascunho/simulação no histórico da app.
                </Text>
                <Text className="text-[12px] leading-5 text-foreground">
                  · Confirmar com o responsável C2S se create_activity é interno e não notifica o cliente.
                </Text>
              </View>
              <Mono className="text-[11px] leading-5 text-muted">C2S_ALLOW_WRITE=true · ativa o envio</Mono>
            </View>
          </Section>

          <Section title="Contrato usado">
            <View className="gap-2 rounded-2xl border border-border bg-surface p-4">
              <KeyValue label="Base" value={status?.baseUrl ?? "https://api.contact2sale.com/integration"} />
              <KeyValue label="Autenticação" value="Authorization: Bearer {token}" />
              {CONTRACT_ROWS.map((row) => (
                <View key={`${row.method}-${row.path}`} className="gap-0.5 border-t border-border py-2">
                  <View className="flex-row items-center gap-2">
                    <Mono className={row.state === "ok" ? "text-[11px] text-success" : "text-[11px] text-warning"}>
                      {row.method}
                    </Mono>
                    <Mono className="flex-1 text-[11px] text-foreground">{row.path}</Mono>
                    <Stamp label={row.state === "ok" ? "ok" : "pendente"} tone={row.state === "ok" ? "success" : "warning"} />
                  </View>
                  <Text className="text-[11px] leading-4 text-muted">{row.note}</Text>
                </View>
              ))}
              <TouchableOpacity onPress={() => setShowSample((current) => !current)}>
                <Eyebrow className="pt-1 text-primary">
                  {showSample ? "Ocultar exemplo de resposta" : "Ver exemplo de resposta de GET /leads"}
                </Eyebrow>
              </TouchableOpacity>
              {showSample ? (
                <View className="rounded-xl border border-border bg-background p-3">
                  <Mono className="text-[10px] leading-4 text-muted">{SAMPLE_RESPONSE}</Mono>
                </View>
              ) : null}
              <TouchableOpacity onPress={() => void Linking.openURL(DOCS_URL)}>
                <Eyebrow className="pt-1 text-primary">Abrir documentação oficial →</Eyebrow>
              </TouchableOpacity>
            </View>
          </Section>

          <Section title="Pendências explícitas">
            <View className="gap-3">
              <View className="gap-1 rounded-xl border border-border bg-surface p-3">
                <Stamp label="1" tone="warning" />
                <Text className="text-[13px] font-semibold text-foreground">Filtro por imóvel no servidor</Text>
                <Text className="text-[12px] leading-5 text-muted">
                  `GET /leads` não documenta `prop_ref`. A app filtra sobre os leads
                  carregados (até 300 por janela).
                </Text>
              </View>
              <View className="gap-1 rounded-xl border border-border bg-surface p-3">
                <Stamp label="2" tone="warning" />
                <Text className="text-[13px] font-semibold text-foreground">Data da visita</Text>
                <Text className="text-[12px] leading-5 text-muted">
                  Não existe campo documentado para a data da visita. As janelas de 7/15/30 dias usam
                  `created_at`, o que exclui leads antigos que voltaram a visitar.
                </Text>
              </View>
              <View className="gap-1 rounded-xl border border-border bg-surface p-3">
                <Stamp label="3" tone="warning" />
                <Text className="text-[13px] font-semibold text-foreground">Gravação interna do feedback</Text>
                <Text className="text-[12px] leading-5 text-muted">
                  `create_message` cria mensagem para o cliente; `create_activity` cria uma ação agendada.
                  Nenhum foi validado como nota interna — por isso o envio fica desligado.
                </Text>
              </View>
            </View>
          </Section>
        </View>
      </ScrollView>
    </View>
  );
}
