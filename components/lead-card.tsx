import { Text, TouchableOpacity, View } from "react-native";

import { Display, Mono, StatusBadge } from "@/components/ui/primitives";
import { formatCurrency, relativeTime } from "@/shared/c2s/format";
import type { NormalizedLead } from "@/shared/c2s/types";

export function LeadCard({ lead, onPress }: { lead: NormalizedLead; onPress: () => void }) {
  return (
    <TouchableOpacity
      activeOpacity={0.65}
      onPress={onPress}
      className="gap-1.5 border-b border-border py-3.5"
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <View className="rounded border border-border bg-surface px-1.5 py-0.5">
            <Mono className="text-[11px] tracking-wide text-foreground">
              {lead.propRef ?? "SEM CÓD."}
            </Mono>
          </View>
          <StatusBadge alias={lead.statusAlias} name={lead.statusName} />
        </View>
        <Text className="text-[11px] text-muted">{relativeTime(lead.createdAt)}</Text>
      </View>

      <Display size="sm">{lead.name}</Display>

      <Text numberOfLines={1} className="text-[12px] text-muted">
        {lead.description ?? "Sem descrição do imóvel"}
      </Text>

      <View className="flex-row items-center justify-between">
        <Text className="text-[12px] text-muted">{lead.sellerName ?? "Sem vendedor"}</Text>
        <Text className="text-[12px] font-medium text-foreground">
          {formatCurrency(lead.priceValue)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}
