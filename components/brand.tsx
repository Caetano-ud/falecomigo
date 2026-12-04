import { Text, View } from "react-native";

import { Fonts } from "@/constants/theme";
import { cn } from "@/lib/utils";

/**
 * Marca: balão de fala cujo rabo desenha a inclinação de um telhado.
 * Construída com Views para funcionar igual em iOS, Android e Web.
 */
export function BrandMark({ size = 36 }: { size?: number }) {
  const scale = size / 36;
  return (
    <View
      style={{ width: size, height: size, borderRadius: 10 * scale }}
      className="items-center justify-center bg-primary"
    >
      <View
        style={{
          width: 19 * scale,
          height: 14 * scale,
          borderRadius: 3 * scale,
          borderWidth: 1.6 * scale,
        }}
        className="border-background"
      />
      <View
        style={{
          position: "absolute",
          bottom: 6 * scale,
          left: 9 * scale,
          width: 7 * scale,
          height: 7 * scale,
          borderLeftWidth: 1.6 * scale,
          borderBottomWidth: 1.6 * scale,
          transform: [{ rotate: "-45deg" }],
        }}
        className="border-background"
      />
    </View>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <Text
      style={{ fontFamily: Fonts.serif }}
      className={cn("text-[22px] leading-[26px] tracking-tight text-foreground", className)}
    >
      Fale Comigo
    </Text>
  );
}
