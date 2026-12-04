import { Text, View } from "react-native";

import { formatDateTime } from "@/shared/c2s/format";

export function Timeline({
  entries,
}: {
  entries: { body: string; createdAt: string | null }[];
}) {
  if (entries.length === 0) {
    return <Text className="text-[13px] text-muted">Sem eventos registados no lead.</Text>;
  }

  return (
    <View>
      {entries.map((entry, index) => {
        const last = index === entries.length - 1;
        return (
          <View key={`${entry.createdAt ?? "sem-data"}-${index}`} className="flex-row gap-3">
            <View className="w-2 items-center">
              <View className="mt-1.5 h-2 w-2 rounded-full border border-primary bg-background" />
              {!last ? <View className="w-px flex-1 bg-border" /> : null}
            </View>
            <View className={last ? "flex-1 pb-1" : "flex-1 pb-4"}>
              <Text className="text-[10px] uppercase tracking-[1.2px] text-muted">
                {formatDateTime(entry.createdAt)}
              </Text>
              <Text className="mt-0.5 text-[13px] leading-5 text-foreground">{entry.body}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
