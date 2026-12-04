import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, Share, Text, TouchableOpacity, View } from "react-native";

import {
  Button,
  Chip,
  Display,
  Eyebrow,
  Field,
  Mono,
  Section,
  Stamp,
} from "@/components/ui/primitives";
import { VoiceButton } from "@/components/voice/VoiceButton";
import { useC2sStatus, useLead } from "@/hooks/use-c2s";
import { trpc } from "@/lib/trpc";
import {
  buildFeedbackText,
  buildPayload,
  emptyDraft,
  INTEREST_LABELS,
  INTEREST_LEVELS,
  STRATEGIES,
  type FeedbackDraft,
  type FeedbackStrategy,
  type InterestLevel,
  type SimulationCheck,
} from "@/shared/c2s/feedback";

interface SimulationView {
  entryId: number;
  summary: string;
  payload: Record<string, unknown> | null;
  checks: SimulationCheck[];
  writeEnabled: boolean;
}

type Notice = { tone: "ok" | "warn" | "error"; text: string };

const NOTICE_STYLES: Record<Notice["tone"], string> = {
  ok: "border-success/50 text-success",
  warn: "border-warning/50 text-warning",
  error: "border-error/50 text-error",
};

export default function FeedbackScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const leadQuery = useLead(id ?? "");
  const statusQuery = useC2sStatus();
  const utils = trpc.useUtils();

  const [draft, setDraft] = useState<FeedbackDraft>(emptyDraft());
  const [strategy, setStrategy] = useState<FeedbackStrategy>("clipboard");
  const [tagsInput, setTagsInput] = useState("");
  const [dateInput, setDateInput] = useState("");
  const [simulation, setSimulation] = useState<SimulationView | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirmSend, setConfirmSend] = useState(false);

  const lead = leadQuery.data?.lead;
  const writeEnabled = statusQuery.data?.writeEnabled ?? false;

  // Qualquer alteração invalida a simulação anterior: o envio nunca usa um payload velho.
  const update = (patch: Partial<FeedbackDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setSimulation(null);
    setConfirmSend(false);
  };

  const normalizedDraft = useMemo<FeedbackDraft>(
    () => ({
      ...draft,
      tags: tagsInput
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 10),
      nextStepDate: /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim()) ? dateInput.trim() : null,
    }),
    [draft, tagsInput, dateInput],
  );

  const previewText = useMemo(
    () => (lead ? buildFeedbackText(lead, normalizedDraft) : ""),
    [lead, normalizedDraft],
  );

  const previewPayload = useMemo(
    () => (lead ? buildPayload(strategy, lead, normalizedDraft) : null),
    [lead, strategy, normalizedDraft],
  );

  const simulate = trpc.c2s.simulate.useMutation({
    onSuccess: (data) => {
      setSimulation({
        entryId: data.entryId,
        summary: data.summary,
        payload: data.payload,
        checks: data.checks,
        writeEnabled: data.writeEnabled,
      });
      setNotice({
        tone: "warn",
        text: `Simulação #${data.entryId} guardada. Nada foi escrito no C2S.`,
      });
      void utils.c2s.history.invalidate();
    },
    onError: (error) => setNotice({ tone: "error", text: error.message }),
  });

  const save = trpc.c2s.saveFeedback.useMutation({
    onSuccess: (data) => {
      setNotice({ tone: "ok", text: `Registo #${data.id} guardado no histórico.` });
      void utils.c2s.history.invalidate();
    },
    onError: (error) => setNotice({ tone: "error", text: error.message }),
  });

  const send = trpc.c2s.send.useMutation({
    onSuccess: (data) => {
      setConfirmSend(false);
      setNotice({ tone: "ok", text: data.message });
      void utils.c2s.history.invalidate();
    },
    onError: (error) => setNotice({ tone: "error", text: error.message }),
  });

  /**
   * Ditado: o texto transcrito é acrescentado ao campo, nunca substituído — o corretor
   * revisa antes de gravar. Qualquer alteração invalida a simulação anterior.
   */
  const dictate = (field: "positives" | "objections" | "nextStep") => (text: string) => {
    const current = draft[field].trim();
    update({ [field]: (current ? `${current} ${text}` : text).slice(0, 2000) });
    setNotice({ tone: "ok", text: "Transcrição inserida. Reveja o texto antes de gravar." });
  };

  const copyPayload = async () => {
    if (!previewPayload) return;
    await Clipboard.setStringAsync(JSON.stringify(previewPayload, null, 2));
    setNotice({
      tone: "ok",
      text: "Payload JSON copiado. Cole no pedido ao responsável do C2S para validar o comportamento.",
    });
  };

  const share = async () => {
    const text = `${previewText}${previewPayload ? `\n\n${JSON.stringify(previewPayload, null, 2)}` : ""}`;
    try {
      await Share.share({ message: text, title: "Feedback de visita" });
    } catch {
      await Clipboard.setStringAsync(text);
      setNotice({ tone: "ok", text: "Partilha indisponível neste ambiente; texto copiado." });
    }
  };

  const copy = async () => {
    if (!lead) return;
    await Clipboard.setStringAsync(previewText);
    save.mutate({ leadId: lead.id, strategy, draft: normalizedDraft, copy: true });
    setNotice({ tone: "ok", text: "Texto copiado. O registo fica no histórico como “copiado”." });
  };

  if (leadQuery.isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator />
      </View>
    );
  }

  if (leadQuery.error || !lead) {
    return (
      <View className="flex-1 gap-3 bg-background px-5 pt-4">
        <TouchableOpacity onPress={() => router.back()}>
          <Text className="text-[13px] font-medium text-primary">‹ Voltar</Text>
        </TouchableOpacity>
        <Display size="lg">Lead indisponível</Display>
        <Text className="text-[13px] leading-5 text-muted">
          {leadQuery.error?.message ?? "O C2S não devolveu este lead."}
        </Text>
      </View>
    );
  }

  const info = STRATEGIES.find((item) => item.id === strategy) ?? STRATEGIES[0];

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <View className="gap-6 px-5 pt-2">
          <TouchableOpacity activeOpacity={0.7} onPress={() => router.back()} className="flex-row items-center gap-1">
            <Text className="text-[13px] font-medium text-primary">‹ Voltar ao lead</Text>
          </TouchableOpacity>

          <View className="gap-1.5">
            <Stamp label="modo simulação" tone="warning" />
            <Display size="xl">O que ficou desta visita?</Display>
            <Text className="text-[12px] text-muted">
              {lead.name} · {lead.propRef ?? "sem código"} · {lead.description ?? "imóvel sem descrição"}
            </Text>
          </View>

          {notice ? (
            <View className={`rounded-xl border bg-surface px-3 py-2 ${NOTICE_STYLES[notice.tone]}`}>
              <Text className={`text-[12px] leading-4 ${NOTICE_STYLES[notice.tone].split(" ")[1]}`}>
                {notice.text}
              </Text>
            </View>
          ) : null}

          <Section title="Interesse">
            <View className="flex-row gap-2">
              {INTEREST_LEVELS.map((level: InterestLevel) => (
                <Chip
                  key={level}
                  label={INTEREST_LABELS[level]}
                  active={draft.interest === level}
                  onPress={() => update({ interest: level })}
                  className="flex-1 items-center"
                />
              ))}
            </View>
          </Section>

          <Section title="Nota da visita">
            <View className="flex-row gap-2">
              {[1, 2, 3, 4, 5].map((score) => {
                const active = draft.score === score;
                return (
                  <TouchableOpacity
                    key={score}
                    activeOpacity={0.7}
                    onPress={() => update({ score })}
                    className={
                      active
                        ? "h-11 flex-1 items-center justify-center rounded-xl bg-primary"
                        : "h-11 flex-1 items-center justify-center rounded-xl border border-border bg-surface"
                    }
                  >
                    <Text
                      className={
                        active ? "text-[16px] font-semibold text-background" : "text-[16px] text-muted"
                      }
                    >
                      {score}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Section>

          <Field
            label="Pontos positivos"
            placeholder="Ex.: gostou da varanda e da luz da sala"
            value={draft.positives}
            onChangeText={(value) => update({ positives: value })}
            multiline
            action={<VoiceButton onText={dictate("positives")} onError={(text) => setNotice({ tone: "error", text })} />}
          />

          <Field
            label="Objeções"
            placeholder="Ex.: achou o condomínio caro"
            value={draft.objections}
            onChangeText={(value) => update({ objections: value })}
            multiline
            action={<VoiceButton onText={dictate("objections")} onError={(text) => setNotice({ tone: "error", text })} />}
          />

          <Field
            label="Próximo passo"
            placeholder="Ex.: enviar comparativo de condomínio"
            value={draft.nextStep}
            onChangeText={(value) => update({ nextStep: value })}
            action={<VoiceButton onText={dictate("nextStep")} onError={(text) => setNotice({ tone: "error", text })} />}
          />

          <Field
            label="Data do próximo passo"
            placeholder="AAAA-MM-DD"
            value={dateInput}
            onChangeText={(value) => {
              setDateInput(value);
              setSimulation(null);
              setConfirmSend(false);
            }}
            autoCapitalize="none"
            hint="Opcional. Usada como data da atividade quando essa estratégia for validada."
          />

          <Field
            label="Etiquetas"
            placeholder="Ex.: financiamento, condomínio"
            value={tagsInput}
            onChangeText={(value) => {
              setTagsInput(value);
              setSimulation(null);
              setConfirmSend(false);
            }}
            hint="Separadas por vírgula. Não são enviadas ao C2S: ficam no texto do feedback."
          />

          <Section title="Estratégia de gravação">
            <View className="gap-2">
              {STRATEGIES.map((item) => {
                const active = strategy === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.8}
                    onPress={() => {
                      setStrategy(item.id);
                      setSimulation(null);
                    }}
                    className={
                      active
                        ? "gap-1 rounded-2xl border-2 border-primary bg-surface p-3.5"
                        : "gap-1 rounded-2xl border border-border bg-surface p-3.5"
                    }
                  >
                    <View className="flex-row items-center justify-between">
                      <Text className="text-[14px] font-semibold text-foreground">{item.label}</Text>
                      <Stamp
                        label={item.state === "safe" ? "seguro" : "bloqueado"}
                        tone={item.state === "safe" ? "success" : "warning"}
                      />
                    </View>
                    {item.endpoint ? (
                      <Mono className="text-[11px] text-muted">{item.endpoint}</Mono>
                    ) : null}
                    <Text className="text-[12px] leading-4 text-muted">{item.warning}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Section>

          <Section title="Pré-visualização">
            <View className="gap-3">
              <View className="rounded-2xl border border-border bg-surface p-4">
                <Eyebrow>Texto que seria gravado</Eyebrow>
                <Text className="mt-1.5 text-[13px] leading-5 text-foreground">{previewText}</Text>
              </View>

              {previewPayload ? (
                <View className="gap-1 rounded-2xl border border-border bg-surface p-4">
                  <Eyebrow>Payload JSON · {info.label}</Eyebrow>
                  <Mono className="text-[11px] leading-4 text-muted">
                    {JSON.stringify(previewPayload, null, 2)}
                  </Mono>
                </View>
              ) : (
                <View className="rounded-2xl border border-border bg-surface p-4">
                  <Text className="text-[12px] leading-5 text-muted">
                    A cópia manual não gera payload: o texto acima é colado na observação do lead dentro
                    do C2S.
                  </Text>
                </View>
              )}

              <View className="flex-row gap-2">
                <Button
                  label="Copiar payload"
                  variant="secondary"
                  className="flex-1"
                  disabled={!previewPayload}
                  onPress={() => void copyPayload()}
                />
                <Button label="Partilhar" variant="secondary" className="flex-1" onPress={() => void share()} />
              </View>
            </View>
          </Section>

          {simulation ? (
            <Section title={`Resultado da simulação #${simulation.entryId}`}>
              <View className="gap-2">
                {simulation.checks.map((check) => (
                  <View key={check.id} className="flex-row items-start gap-2 border-b border-border py-2">
                    <Text className={check.passed ? "text-[13px] text-success" : "text-[13px] text-warning"}>
                      {check.passed ? "✓" : "✕"}
                    </Text>
                    <View className="flex-1">
                      <Text className="text-[13px] text-foreground">{check.label}</Text>
                      <Text className="text-[11px] leading-4 text-muted">{check.detail}</Text>
                    </View>
                  </View>
                ))}
                <Text className="text-[11px] leading-4 text-muted">
                  A simulação confirma o lead com `GET /leads/:id` e verifica o texto. Nenhum POST é
                  executado.
                </Text>
              </View>
            </Section>
          ) : null}

          <View className="gap-2">
            <Button
              label={simulate.isPending ? "A simular…" : "Simular gravação"}
              disabled={simulate.isPending}
              onPress={() => simulate.mutate({ leadId: lead.id, strategy, draft: normalizedDraft })}
            />
            <View className="flex-row gap-2">
              <Button
                label="Guardar rascunho"
                variant="secondary"
                className="flex-1"
                disabled={save.isPending}
                onPress={() =>
                  save.mutate({ leadId: lead.id, strategy, draft: normalizedDraft, copy: false })
                }
              />
              <Button label="Copiar texto" variant="secondary" className="flex-1" onPress={() => void copy()} />
            </View>
            {confirmSend && simulation ? (
              <View className="gap-2 rounded-2xl border-2 border-error bg-surface p-4">
                <Text className="text-[13px] font-semibold text-foreground">
                  Confirmar envio real ao C2S?
                </Text>
                <Text className="text-[12px] leading-5 text-muted">
                  O registo #{simulation.entryId} vai executar {info.endpoint ?? "a escrita"} no lead{" "}
                  {lead.name}. Isto altera o CRM — não é uma simulação.
                </Text>
                <View className="flex-row gap-2">
                  <Button
                    label="Cancelar"
                    variant="secondary"
                    className="flex-1"
                    onPress={() => setConfirmSend(false)}
                  />
                  <Button
                    label={send.isPending ? "A enviar…" : "Confirmar envio"}
                    variant="danger"
                    className="flex-1"
                    disabled={send.isPending}
                    onPress={() => send.mutate({ entryId: simulation.entryId, confirm: true })}
                  />
                </View>
              </View>
            ) : null}
            <Button
              label={
                !writeEnabled
                  ? "Enviar para o C2S · bloqueado"
                  : confirmSend
                    ? "Envio preparado"
                    : "Preparar envio para o C2S"
              }
              variant={writeEnabled ? "danger" : "ghost"}
              disabled={!writeEnabled || !simulation || send.isPending || confirmSend}
              onPress={() => {
                if (!simulation) return;
                setConfirmSend(true);
              }}
            />
            {!writeEnabled ? (
              <Text className="text-[11px] leading-4 text-warning">
                O envio só existe para quando `create_message` ou `create_activity` forem validados como
                registo interno. Hoje, o caminho seguro é copiar o texto para o C2S.
              </Text>
            ) : null}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
