import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from "react-native";

import { LeadCard } from "@/components/lead-card";
import { WindowTabs } from "@/components/window-tabs";
import { Button, Chip, Display, EmptyState, Eyebrow, Field, Section } from "@/components/ui/primitives";
import { useLeads } from "@/hooks/use-c2s";
import { useAppState } from "@/lib/app-state";
import { formatDay } from "@/shared/c2s/format";
import type { LeadSort } from "@/shared/c2s/search";

const SORT_OPTIONS: { id: LeadSort; label: string }[] = [
  { id: "created_desc", label: "Criação ↓" },
  { id: "created_asc", label: "Criação ↑" },
  { id: "updated_desc", label: "Atualização ↓" },
];

export default function LeadsScreen() {
  const router = useRouter();
  const { windowDays, setWindowDays } = useAppState();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [propRef, setPropRef] = useState("");
  const [debouncedPropRef, setDebouncedPropRef] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [seller, setSeller] = useState<string | null>(null);
  const [sort, setSort] = useState<LeadSort>("created_desc");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedPropRef(propRef), 250);
    return () => clearTimeout(timer);
  }, [propRef]);

  const query = useLeads({
    windowDays,
    search: debouncedSearch || undefined,
    propRef: debouncedPropRef || undefined,
    status,
    seller,
    sort,
  });

  const leads = useMemo(() => query.data?.leads ?? [], [query.data]);
  const meta = query.data?.meta;

  // Facetas vêm do servidor calculadas antes dos filtros: os chips mostram sempre a janela
  // inteira, mesmo quando o filtro ativo devolve zero resultados.
  const statuses = useMemo(
    () => (query.data?.facets.statuses ?? []).map((item) => [item.alias, item.name] as [string, string]),
    [query.data],
  );
  const sellers = useMemo(() => query.data?.facets.sellers ?? [], [query.data]);

  const filtering = Boolean(debouncedSearch || debouncedPropRef || status || seller);

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        stickyHeaderIndices={[0]}
      >
        <View className="gap-4 bg-background px-5 pb-3 pt-2">
          <View className="flex-row items-baseline justify-between">
            <Display size="lg">Leads</Display>
            <Text className="text-[12px] text-muted">
              {query.isFetching ? "a carregar…" : `${leads.length} resultados`}
            </Text>
          </View>

          <WindowTabs value={windowDays} onChange={setWindowDays} />

          <Field
            label="Cliente"
            placeholder="Nome, telefone ou email"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Field
            label="Código do imóvel · prop_ref"
            placeholder="Ex.: ECO-101"
            value={propRef}
            onChangeText={setPropRef}
            autoCapitalize="characters"
            autoCorrect={false}
            hint="Filtro sobre os leads já carregados: a API não documenta prop_ref na listagem."
          />

          {meta ? (
            <Text className="text-[11px] text-muted">
              {formatDay(meta.from)} → {formatDay(meta.to)} · {meta.fetched} de{" "}
              {meta.totalCount ?? "?"} · {meta.source === "demo" ? "exemplo" : "C2S"}
            </Text>
          ) : null}

          {statuses.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-1">
              <View className="flex-row gap-2 px-1">
                <Chip label="Todos" active={status === null} onPress={() => setStatus(null)} />
                {statuses.map(([alias, name]) => (
                  <Chip
                    key={alias}
                    label={name}
                    active={status === alias}
                    onPress={() => setStatus(status === alias ? null : alias)}
                  />
                ))}
              </View>
            </ScrollView>
          ) : null}

          {sellers.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-1">
              <View className="flex-row gap-2 px-1">
                <Chip label="Todos os vendedores" active={seller === null} onPress={() => setSeller(null)} />
                {sellers.map((name) => (
                  <Chip
                    key={name}
                    label={name}
                    active={seller === name}
                    onPress={() => setSeller(seller === name ? null : name)}
                  />
                ))}
              </View>
            </ScrollView>
          ) : null}

          <View className="flex-row gap-2">
            {SORT_OPTIONS.map((option) => (
              <Chip
                key={option.id}
                label={option.label}
                active={sort === option.id}
                onPress={() => setSort(option.id)}
              />
            ))}
          </View>
        </View>

        <View className="gap-4 px-5 pt-2">
          {meta?.warning ? (
            <View className="rounded-xl border border-warning/50 bg-surface px-3 py-2">
              <Text className="text-[11px] leading-4 text-warning">{meta.warning}</Text>
            </View>
          ) : null}

          {query.isLoading ? (
            <View className="items-center py-10">
              <ActivityIndicator />
            </View>
          ) : query.error ? (
            <View className="gap-3 rounded-2xl border border-error/40 bg-surface p-4">
              <Display size="sm">Falha na consulta</Display>
              <Text className="text-[13px] leading-5 text-muted">{query.error.message}</Text>
              <Button label="Tentar novamente" variant="secondary" onPress={() => query.refetch()} />
            </View>
          ) : leads.length === 0 ? (
            <EmptyState
              title="Nenhum lead nesta combinação"
              description={
                filtering
                  ? "Reduza os filtros ou aumente a janela. A busca por imóvel só encontra leads já carregados nesta janela."
                  : "A janela não tem leads criados no C2S. Experimente 15 ou 30 dias."
              }
            />
          ) : (
            <View>
              {leads.map((lead) => (
                <LeadCard
                  key={lead.id}
                  lead={lead}
                  onPress={() => router.push({ pathname: "/lead/[id]", params: { id: lead.id } })}
                />
              ))}
            </View>
          )}

          <Section title="Como esta lista é construída">
            <View className="gap-2 rounded-2xl border border-border bg-surface p-4">
              <Text className="text-[12px] leading-5 text-foreground">
                <Text className="font-semibold">Janela:</Text> `created_gte` e `created_lt` em ISO 8601,
                50 itens por página, até 6 páginas. Leads fora das páginas carregadas não aparecem nos
                filtros locais.
              </Text>
              <Text className="text-[12px] leading-5 text-foreground">
                <Text className="font-semibold">Imóvel:</Text> comparação normalizada (maiúsculas, sem
                separadores), por igualdade ou prefixo.
              </Text>
              <TouchableOpacity onPress={() => router.push("/(tabs)/integration")}>
                <Eyebrow className="text-primary">Ver contrato completo →</Eyebrow>
              </TouchableOpacity>
            </View>
          </Section>
        </View>
      </ScrollView>
    </View>
  );
}
