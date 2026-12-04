import { useRouter } from "expo-router";
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";

import { BrandMark, Wordmark } from "@/components/brand";
import { LeadCard } from "@/components/lead-card";
import { WindowTabs } from "@/components/window-tabs";
import {
  Button,
  Display,
  Eyebrow,
  Metric,
  Section,
  Stamp,
} from "@/components/ui/primitives";
import { useC2sStatus, useLeads } from "@/hooks/use-c2s";
import { useAppState } from "@/lib/app-state";
import { formatDay, formatToday, relativeTime } from "@/shared/c2s/format";
import { countByStatus } from "@/shared/c2s/search";
import { isOpenStatus } from "@/shared/c2s/types";

const DAY_MS = 24 * 60 * 60 * 1000;

export default function PainelScreen() {
  const router = useRouter();
  const { windowDays, setWindowDays } = useAppState();
  const status = useC2sStatus();
  const query = useLeads({ windowDays });

  const leads = query.data?.leads ?? [];
  const meta = query.data?.meta;
  const connected = status.data?.connected ?? false;

  const novos = leads.filter((lead) => lead.statusAlias === "new").length;
  const emNegociacao = leads.filter((lead) => lead.statusAlias === "under_negotiation").length;
  const comProposta = leads.filter((lead) => lead.proposals.length > 0).length;

  // Referência temporal vem do servidor (meta.fetchedAt) para manter o render determinístico.
  const reference = meta ? new Date(meta.fetchedAt).getTime() : 0;
  const atencao = leads
    .filter((lead) => isOpenStatus(lead.statusAlias))
    .filter((lead) => {
      const last = lead.lastActivityAt ?? lead.createdAt;
      return reference - new Date(last).getTime() > 3 * DAY_MS;
    })
    .sort((a, b) => (a.lastActivityAt ?? a.createdAt).localeCompare(b.lastActivityAt ?? b.createdAt))
    .slice(0, 3);

  const distribution = countByStatus(leads).slice(0, 5);
  const maxCount = distribution[0]?.count ?? 1;

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={query.isFetching}
            onRefresh={() => {
              void query.refetch();
            }}
          />
        }
      >
        <View className="gap-6 px-5 pt-2">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2.5">
              <BrandMark size={34} />
              <View>
                <Wordmark />
                <Eyebrow>pós-visita · C2S</Eyebrow>
              </View>
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push("/(tabs)/integration")}
              className={
                connected
                  ? "flex-row items-center gap-1.5 rounded-full border border-primary px-2.5 py-1"
                  : "flex-row items-center gap-1.5 rounded-full border border-warning px-2.5 py-1"
              }
            >
              <View
                className={
                  connected ? "h-1.5 w-1.5 rounded-full bg-primary" : "h-1.5 w-1.5 rounded-full bg-warning"
                }
              />
              <Text
                className={
                  connected
                    ? "text-[10px] font-semibold uppercase tracking-[1.2px] text-primary"
                    : "text-[10px] font-semibold uppercase tracking-[1.2px] text-warning"
                }
              >
                {connected ? "C2S ligado" : "Demonstração"}
              </Text>
            </TouchableOpacity>
          </View>

          <View className="gap-1">
            <Display size="xl">{formatToday()}</Display>
            <Text className="text-[13px] text-muted">
              Janela por data de criação do lead — a API não expõe data da visita.
            </Text>
          </View>

          <View className="gap-3">
            <WindowTabs value={windowDays} onChange={setWindowDays} />
            {meta ? (
              <Text className="text-[11px] text-muted">
                {formatDay(meta.from)} → {formatDay(meta.to)} · {meta.fetched} leads carregados
                {meta.totalCount !== null ? ` de ${meta.totalCount}` : ""} ·{" "}
                {meta.source === "demo" ? "dados de exemplo" : "C2S"}
              </Text>
            ) : null}
          </View>

          {query.isLoading ? (
            <View className="items-center py-10">
              <ActivityIndicator />
            </View>
          ) : query.error ? (
            <View className="gap-3 rounded-2xl border border-error/40 bg-surface p-4">
              <Display size="sm">Não foi possível carregar os leads</Display>
              <Text className="text-[13px] leading-5 text-muted">{query.error.message}</Text>
              <Button label="Tentar novamente" variant="secondary" onPress={() => query.refetch()} />
            </View>
          ) : (
            <>
              <View className="flex-row gap-4">
                <Metric label="Leads" value={leads.length} hint="na janela" />
                <Metric label="Novos" value={novos} hint="estado novo" />
                <Metric label="Negociação" value={emNegociacao} hint="ativas" />
                <Metric label="Proposta" value={comProposta} hint="com proposta" />
              </View>

              {meta?.warning ? (
                <View className="rounded-xl border border-warning/50 bg-surface px-3 py-2">
                  <Text className="text-[11px] leading-4 text-warning">{meta.warning}</Text>
                </View>
              ) : null}

              <Section title="Distribuição por estado">
                {distribution.length === 0 ? (
                  <Text className="text-[13px] text-muted">Sem leads nesta janela.</Text>
                ) : (
                  distribution.map((item) => (
                    <View key={item.alias} className="gap-1">
                      <View className="flex-row justify-between">
                        <Text className="text-[13px] text-foreground">{item.name}</Text>
                        <Text className="text-[13px] text-muted">{item.count}</Text>
                      </View>
                      <View className="h-1.5 overflow-hidden rounded-full bg-border">
                        <View
                          className="h-1.5 rounded-full bg-primary"
                          style={{ width: `${Math.max(6, (item.count / maxCount) * 100)}%` }}
                        />
                      </View>
                    </View>
                  ))
                )}
              </Section>

              <Section
                title="Precisam de atenção"
                action={<Stamp label="+3 dias parados" tone="warning" />}
              >
                {atencao.length === 0 ? (
                  <Text className="text-[13px] text-muted">
                    Nenhum lead em aberto está parado há mais de 3 dias.
                  </Text>
                ) : (
                  atencao.map((lead) => (
                    <TouchableOpacity
                      key={lead.id}
                      activeOpacity={0.7}
                      onPress={() => router.push({ pathname: "/lead/[id]", params: { id: lead.id } })}
                      className="flex-row items-center justify-between border-b border-border py-2.5"
                    >
                      <View className="flex-1">
                        <Text className="text-[14px] text-foreground">{lead.name}</Text>
                        <Text className="text-[11px] text-muted">
                          {lead.propRef ?? "sem código"} · {lead.statusName}
                        </Text>
                      </View>
                      <Text className="text-[11px] text-warning">
                        {relativeTime(lead.lastActivityAt ?? lead.createdAt)}
                      </Text>
                    </TouchableOpacity>
                  ))
                )}
              </Section>

              <Section title="Pendências de integração">
                <View className="gap-3 rounded-2xl border border-warning/50 bg-surface p-4">
                  <Stamp label="a validar" tone="warning" />
                  <Text className="text-[13px] leading-5 text-foreground">
                    A busca por imóvel filtra os leads já carregados (a API não documenta filtro por{" "}
                    <Text className="font-semibold">prop_ref</Text> na listagem) e a gravação do feedback
                    continua bloqueada até validar o comportamento de{" "}
                    <Text className="font-semibold">create_message</Text>.
                  </Text>
                  <Button
                    label="Ver contrato e pendências"
                    variant="secondary"
                    onPress={() => router.push("/(tabs)/integration")}
                  />
                </View>
              </Section>

              <Section title="Leads mais recentes">
                {leads.slice(0, 5).map((lead) => (
                  <LeadCard
                    key={lead.id}
                    lead={lead}
                    onPress={() => router.push({ pathname: "/lead/[id]", params: { id: lead.id } })}
                  />
                ))}
              </Section>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
