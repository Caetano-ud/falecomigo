import { useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";

import { Button, Chip, Display, EmptyState, Eyebrow, Mono, Section, Stamp } from "@/components/ui/primitives";
import { useFeedbackHistory } from "@/hooks/use-c2s";
import { formatDateTime } from "@/shared/c2s/format";
import { strategyInfo, type FeedbackStrategy } from "@/shared/c2s/feedback";

type EntryState = "draft" | "simulated" | "copied" | "sent" | "failed";

const STATE_META: Record<EntryState, { label: string; tone: "warning" | "success" | "muted" | "error" }> = {
  draft: { label: "Rascunho", tone: "muted" },
  simulated: { label: "Simulado", tone: "warning" },
  copied: { label: "Copiado", tone: "success" },
  sent: { label: "Enviado", tone: "success" },
  failed: { label: "Falhou", tone: "error" },
};

const FILTERS: { id: EntryState | "all"; label: string }[] = [
  { id: "all", label: "Tudo" },
  { id: "draft", label: "Rascunhos" },
  { id: "simulated", label: "Simulações" },
  { id: "copied", label: "Copiados" },
  { id: "sent", label: "Enviados" },
  { id: "failed", label: "Falhas" },
];

export default function HistoryScreen() {
  const query = useFeedbackHistory();
  const [filter, setFilter] = useState<EntryState | "all">("all");
  const [openId, setOpenId] = useState<number | null>(null);

  const entries = (query.data ?? []).filter((entry) => filter === "all" || entry.state === filter);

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
        <View className="gap-5 px-5 pt-2">
          <View className="gap-1">
            <Display size="lg">Registos</Display>
            <Text className="text-[13px] text-muted">
              Rascunhos e simulações ficam guardados aqui. Só os “enviados” chegaram ao C2S.
            </Text>
          </View>

          <View className="flex-row flex-wrap gap-2">
            {FILTERS.map((option) => (
              <Chip
                key={option.id}
                label={option.label}
                active={filter === option.id}
                onPress={() => setFilter(option.id)}
              />
            ))}
          </View>

          {query.isLoading ? (
            <View className="items-center py-10">
              <ActivityIndicator />
            </View>
          ) : query.error ? (
            <View className="gap-3 rounded-2xl border border-error/40 bg-surface p-4">
              <Display size="sm">Não foi possível ler o histórico</Display>
              <Text className="text-[13px] leading-5 text-muted">{query.error.message}</Text>
              <Button label="Tentar novamente" variant="secondary" onPress={() => query.refetch()} />
            </View>
          ) : entries.length === 0 ? (
            <EmptyState
              title="Ainda sem registos"
              description="Abra um lead, componha o feedback da visita e guarde um rascunho ou uma simulação."
            />
          ) : (
            <View className="gap-3">
              {entries.map((entry) => {
                const meta = STATE_META[entry.state as EntryState] ?? STATE_META.draft;
                const info = strategyInfo(entry.strategy as FeedbackStrategy);
                const open = openId === entry.id;

                let result: Record<string, unknown> | null = null;
                if (entry.result) {
                  try {
                    result = JSON.parse(entry.result) as Record<string, unknown>;
                  } catch {
                    result = null;
                  }
                }

                return (
                  <TouchableOpacity
                    key={entry.id}
                    activeOpacity={0.8}
                    onPress={() => setOpenId(open ? null : entry.id)}
                    className="gap-2 rounded-2xl border border-border bg-surface p-4"
                  >
                    <View className="flex-row items-center justify-between">
                      <View className="flex-row items-center gap-2">
                        <Stamp label={meta.label} tone={meta.tone} />
                        <Mono className="text-[10px] uppercase tracking-wide text-muted">
                          #{entry.id}
                        </Mono>
                      </View>
                      <Text className="text-[11px] text-muted">{formatDateTime(entry.createdAt)}</Text>
                    </View>

                    <Display size="sm">{entry.leadName ?? "Lead sem nome"}</Display>
                    <Text className="text-[11px] text-muted">
                      {entry.propRef ?? "sem código"} · {info.label} ·{" "}
                      {entry.interest ? `${entry.interest} · ${entry.score}/5` : "sem nota"}
                    </Text>

                    {open ? (
                      <View className="gap-3 pt-2">
                        <Section title="Texto do feedback">
                          <Text className="text-[13px] leading-5 text-foreground">{entry.summary}</Text>
                        </Section>
                        {result ? (
                          <Section title={entry.state === "simulated" ? "Resultado da simulação" : "Detalhes do registo"}>
                            <Mono className="text-[11px] leading-5 text-muted">
                              {JSON.stringify(result, null, 2).slice(0, 700)}
                            </Mono>
                          </Section>
                        ) : null}
                        <Eyebrow>Toque para fechar</Eyebrow>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
