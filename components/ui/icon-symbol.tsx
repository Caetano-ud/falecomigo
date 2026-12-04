// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SymbolWeight, SymbolViewProps } from "expo-symbols";
import { ComponentProps } from "react";
import { type ColorValue, type StyleProp, type TextStyle } from "react-native";

type IconMapping = Partial<Record<Extract<SymbolViewProps["name"], string>, ComponentProps<typeof MaterialIcons>["name"]>>;
type IconSymbolName = keyof typeof MAPPING;
type MaterialIconColor = ComponentProps<typeof MaterialIcons>["color"];

/**
 * Add your SF Symbols to Material Icons mappings here.
 * - see Material Icons in the [Icons Directory](https://icons.expo.fyi).
 * - see SF Symbols in the [SF Symbols](https://developer.apple.com/sf-symbols/) app.
 */
const MAPPING = {
  "house.fill": "home",
  "paperplane.fill": "send",
  "chevron.left.forwardslash.chevron.right": "code",
  "chevron.right": "chevron-right",
  "chevron.left": "chevron-left",
  "list.bullet": "list",
  "clock.fill": "schedule",
  "link": "link",
  "person.2.fill": "groups",
  "person.fill": "person",
  "phone.fill": "phone",
  "envelope.fill": "mail",
  "magnifyingglass": "search",
  "checkmark.circle.fill": "check-circle",
  "exclamationmark.triangle.fill": "warning",
  "doc.text.fill": "description",
  "arrow.clockwise": "refresh",
  "xmark": "close",
  "square.and.arrow.up": "share",
  "trash.fill": "delete",
  "chart.bar.fill": "bar-chart",
  "pencil": "edit",
  "location.fill": "place",
  "calendar": "calendar-today",
  "arrow.up.right.square": "open-in-new",
} satisfies IconMapping;

/**
 * An icon component that uses native SF Symbols on iOS, and Material Icons on Android and web.
 * This ensures a consistent look across platforms, and optimal resource usage.
 * Icon `name`s are based on SF Symbols and require manual mapping to Material Icons.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: ColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  // React Native's ColorValue (what tabBarIcon passes) is wider than the vector-icons typing;
  // the value is forwarded unchanged to the underlying Text style.
  return <MaterialIcons color={color as MaterialIconColor} size={size} name={MAPPING[name]} style={style} />;
}
