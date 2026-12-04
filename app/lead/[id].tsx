import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from "react-native";

import { Timeline } from "@/components/timeline";
import {
  Button,
  Display,
  EmptyState,
  Eyebrow,
  KeyValue,
  Mono,
  Section,
  Stamp,
  StatusBadge,
} from "@/components/ui/primitives";
import { useLead } from "@/hooks/use-c2s";
import { formatCurrency, formatDateTime, relativeTime } from "@/shared/c2s/format";

export default function LeadDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useLead(id ?? "");
  const lead = query.data?.lead;

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
        <View className="gap-6 px-5 pt-2">
          <TouchableOpacity activeOpacity={0.7} onPress={() => router.back()} className="flex-row items-center gap-1">
            <Text className="text-[13px] font-medium text-primary">‹ Voltar</Text>
          </TouchableOpacity>

          {query.isLoading ? (
            <View className="items-center py-16">
              <ActivityIndicator />
            </View>
          ) : query.error || !lead ? (
            <View className="gap-3">
              <Display size="lg">Lead indisponível</Display>
              <Text className="text-[13px] leading-5 text-muted">
                {query.error?.message ?? "O C2S não devolveu este lead."}
              </Text>
              <Button label="Tentar novamente" variant="secondary" onPress={() => query.refetch()} />
            </View>
          ) : (
            <>
              <View className="gap-2">
                <View className="flex-row items-center gap-2">
                  <View className="rounded border border-border bg-surface px-1.5 py-0.5">
                    <Mono className="text-[11px] tracking-wide">{lead.propRef ?? "SEM CÓD."}</Mono>
                  </View>
                  <StatusBadge alias={lead.statusAlias} name={lead.statusName} />
                  {query.data?.source === "demo" ? <Stamp label="exemplo" tone="muted" /> : null}
                </View>
                <Display size="xl">{lead.name}</Display>
                <Text className="text-[12px] text-muted">
                  Criado {relativeTime(lead.createdAt)} · atualizado {relativeTime(lead.updatedAt)}
                </Text>
              </View>

              <View className="flex-row gap-2">
                {lead.phone ? (
                  <Button
                    label="Telefonar"
                    variant="secondary"
                    className="flex-1"
                    onPress={() => void Linking.openURL(`tel:+${lead.phone?.replace(/\D/g, "")}`)}
                  />
                ) : null}
                {lead.email ? (
                  <Button
                    label="Email"
                    variant="secondary"
                    className="flex-1"
                    onPress={() => void Linking.openURL(`mailto:${lead.email}`)}
                  />
                ) : null}
                <Button
                  label="Feedback da visita"
                  className="flex-1"
                  onPress={() => router.push({ pathname: "/feedback/[id]", params: { id: lead.id } })}
                />
              </View>

              {lead.observation ? (
                <View className="rounded-xl border-l-2 border-warning bg-surface px-3 py-2">
                  <Eyebrow>Observação no C2S</Eyebrow>
                  <Text className="mt-1 text-[13px] leading-5 text-foreground">{lead.observation}</Text>
                </View>
              ) : null}

              <Section title="Imóvel">
                <View className="rounded-2xl border border-border bg-surface px-4 py-2">
                  <KeyValue label="Código" value={lead.propRef} />
                  <KeyValue label="Descrição" value={lead.description} />
                  <KeyValue label="Preço" value={lead.price ?? formatCurrency(lead.priceValue)} />
                  <KeyValue label="Bairro" value={lead.neighbourhood} />
                  <KeyValue label="Cidade" value={lead.city} />
                  <KeyValue label="Negociação" value={lead.negotiation} />
                </View>
              </Section>

              <Section title="Cliente">
                <View className="rounded-2xl border border-border bg-surface px-4 py-2">
                  <KeyValue label="Nome" value={lead.name} />
                  <KeyValue label="Telefone" value={lead.phone} />
                  <KeyValue label="Telefone 2" value={lead.phone2} />
                  <KeyValue label="Email" value={lead.email} />
                </View>
              </Section>

              <Section title="Negócio">
                <View className="rounded-2xl border border-border bg-surface px-4 py-2">
                  <KeyValue label="Vendedor" value={lead.sellerName} />
                  <KeyValue label="Canal" value={lead.channel} />
                  <KeyValue label="Origem" value={lead.source} />
                  <KeyValue
                    label="UTM"
                    value={[lead.utm.source, lead.utm.medium, lead.utm.campaign].filter(Boolean).join(" · ") || null}
                  />
                  <KeyValue label="Última atividade" value={lead.lastActivityAt ? formatDateTime(lead.lastActivityAt) : null} />
                </View>
              </Section>

              {lead.proposals.length > 0 ? (
                <Section title="Propostas">
                  {lead.proposals.map((proposal) => (
                    <View key={proposal.id} className="gap-1 rounded-2xl border border-border bg-surface p-4">
                      <View className="flex-row items-center justify-between">
                        <Display size="sm">{proposal.value ?? "Sem valor"}</Display>
                        <Stamp label={proposal.status ?? "sem estado"} tone="muted" />
                      </View>
                      {proposal.notes ? (
                        <Text className="text-[12px] leading-5 text-muted">{proposal.notes}</Text>
                      ) : null}
                      <Text className="text-[11px] text-muted">{formatDateTime(proposal.createdAt)}</Text>
                    </View>
                  ))}
                </Section>
              ) : null}

              {lead.activities.length > 0 ? (
                <Section title="Atividades agendadas">
                  {lead.activities.map((activity) => (
                    <View
                      key={activity.id}
                      className="flex-row items-center justify-between border-b border-border py-2.5"
                    >
                      <View className="flex-1">
                        <Text className="text-[13px] text-foreground">{activity.name}</Text>
                        <Text className="text-[11px] text-muted">
                          {formatDateTime(activity.date)}
                          {activity.description ? ` · ${activity.description}` : ""}
                        </Text>
                      </View>
                      <Stamp label={activity.status ?? "—"} tone="muted" />
                    </View>
                  ))}
                </Section>
              ) : null}

              {lead.messages.length > 0 ? (
                <Section title="Mensagens">
                  {lead.messages.map((message) => (
                    <View key={message.id} className="gap-1 rounded-2xl border border-border bg-surface p-3">
                      <View className="flex-row justify-between">
                        <Eyebrow>
                          {message.senderType === "Seller"
                            ? "Vendedor"
                            : message.senderType === "Customer"
                              ? "Cliente"
                              : (message.senderType ?? "Sistema")}
                        </Eyebrow>
                        <Text className="text-[10px] text-muted">{formatDateTime(message.createdAt)}</Text>
                      </View>
                      <Text className="text-[13px] leading-5 text-foreground">{message.body}</Text>
                    </View>
                  ))}
                </Section>
              ) : null}

              <Section title="Histórico do lead">
                <Timeline entries={lead.logs} />
              </Section>

              {lead.tags.length > 0 ? (
                <Section title="Etiquetas">
                  <View className="flex-row flex-wrap gap-2">
                    {lead.tags.map((tag) => (
                      <View key={tag} className="rounded-full border border-border px-2.5 py-1">
                        <Text className="text-[11px] text-muted">{tag}</Text>
                      </View>
                    ))}
                  </View>
                </Section>
              ) : null}

              {lead.logs.length === 0 && lead.messages.length === 0 ? (
                <EmptyState
                  title="Lead sem histórico"
                  description="O C2S devolveu este lead sem eventos nem mensagens."
                />
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
