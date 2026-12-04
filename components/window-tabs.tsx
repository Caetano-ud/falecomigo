import { Text, TouchableOpacity, View } from "react-native";

import { Fonts } from "@/constants/theme";
import { cn } from "@/lib/utils";
import { WINDOW_DAYS, type WindowDays } from "@/shared/c2s/windows";

export function WindowTabs({
  value,
  onChange,
}: {
  value: WindowDays;
  onChange: (days: WindowDays) => void;
}) {
  return (
    <View className="flex-row border-b border-border">
      {WINDOW_DAYS.map((days) => {
        const active = days === value;
        return (
          <TouchableOpacity
            key={days}
            activeOpacity={0.7}
            onPress={() => onChange(days)}
            className={cn(
              "flex-1 items-center gap-0.5 pb-2 pt-1",
              active ? "border-b-2 border-primary" : "border-b-2 border-transparent",
            )}
          >
            <Text
              style={{ fontFamily: Fonts.serif }}
              className={cn("text-[24px] leading-[28px]", active ? "text-foreground" : "text-muted")}
            >
              {String(days).padStart(2, "0")}
            </Text>
            <Text
              className={cn(
                "text-[9px] uppercase tracking-[1.6px]",
                active ? "text-primary" : "text-muted",
              )}
            >
              dias
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
