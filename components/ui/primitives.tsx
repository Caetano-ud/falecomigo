import type { ReactNode } from "react";
import {
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
  type ViewProps,
} from "react-native";

import { Fonts } from "@/constants/theme";
import { useColors } from "@/hooks/use-colors";
import { cn } from "@/lib/utils";

/* ---------------------------------------------------------------- tipografia */

type DisplaySize = "xl" | "lg" | "md" | "sm";

const DISPLAY_SIZES: Record<DisplaySize, string> = {
  xl: "text-[34px] leading-[38px]",
  lg: "text-[26px] leading-[30px]",
  md: "text-[20px] leading-[26px]",
  sm: "text-[17px] leading-[22px]",
};

export function Display({
  children,
  size = "md",
  className,
}: {
  children: ReactNode;
  size?: DisplaySize;
  className?: string;
}) {
  return (
    <Text
      style={{ fontFamily: Fonts.serif }}
      className={cn("text-foreground tracking-tight", DISPLAY_SIZES[size], className)}
    >
      {children}
    </Text>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Text
      className={cn(
        "text-[10px] font-semibold uppercase tracking-[1.6px] text-muted",
        className,
      )}
    >
      {children}
    </Text>
  );
}

export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Text style={{ fontFamily: Fonts.mono }} className={cn("text-[12px] text-foreground", className)}>
      {children}
    </Text>
  );
}

/* -------------------------------------------------------------------- botões */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BUTTON_BOX: Record<ButtonVariant, string> = {
  primary: "bg-primary",
  secondary: "bg-surface border border-border",
  ghost: "bg-transparent",
  danger: "bg-error",
};

const BUTTON_TEXT: Record<ButtonVariant, string> = {
  primary: "text-background",
  secondary: "text-foreground",
  ghost: "text-primary",
  danger: "text-background",
};

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  className,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        "items-center justify-center rounded-full px-5 py-3",
        BUTTON_BOX[variant],
        disabled && "opacity-40",
        className,
      )}
    >
      <Text className={cn("text-[15px] font-semibold", BUTTON_TEXT[variant])}>{label}</Text>
    </TouchableOpacity>
  );
}

/* ------------------------------------------------------------------ etiquetas */

export function Chip({
  label,
  active = false,
  onPress,
  className,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  className?: string;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      disabled={!onPress}
      className={cn(
        "rounded-full border px-3 py-1.5",
        active ? "border-primary bg-primary" : "border-border bg-surface",
        className,
      )}
    >
      <Text
        className={cn(
          "text-[12px] font-medium",
          active ? "text-background" : "text-muted",
        )}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

type StampTone = "warning" | "success" | "muted" | "error";

const STAMP_STYLES: Record<StampTone, { box: string; text: string }> = {
  warning: { box: "border-warning", text: "text-warning" },
  success: { box: "border-success", text: "text-success" },
  muted: { box: "border-border", text: "text-muted" },
  error: { box: "border-error", text: "text-error" },
};

/** Carimbo inclinado: marca visual de “simulado”, “bloqueado”, “enviado”. */
export function Stamp({
  label,
  tone = "warning",
  className,
}: {
  label: string;
  tone?: StampTone;
  className?: string;
}) {
  return (
    <View
      style={{ transform: [{ rotate: "-3deg" }] }}
      className={cn("self-start rounded-[3px] border px-2 py-0.5", STAMP_STYLES[tone].box, className)}
    >
      <Text
        className={cn(
          "text-[9px] font-bold uppercase tracking-[1.8px]",
          STAMP_STYLES[tone].text,
        )}
      >
        {label}
      </Text>
    </View>
  );
}

const STATUS_TONE: Record<string, { dot: string; text: string }> = {
  new: { dot: "bg-primary", text: "text-primary" },
  under_negotiation: { dot: "bg-warning", text: "text-warning" },
  pending: { dot: "bg-warning", text: "text-warning" },
  rescued: { dot: "bg-primary", text: "text-primary" },
  converted: { dot: "bg-success", text: "text-success" },
  closed: { dot: "bg-success", text: "text-success" },
  archived: { dot: "bg-muted", text: "text-muted" },
  lost: { dot: "bg-muted", text: "text-muted" },
  refused: { dot: "bg-error", text: "text-error" },
  finished: { dot: "bg-muted", text: "text-muted" },
};

export function StatusBadge({ alias, name }: { alias: string; name: string }) {
  const tone = STATUS_TONE[alias] ?? { dot: "bg-muted", text: "text-muted" };
  return (
    <View className="flex-row items-center gap-1.5">
      <View className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />
      <Text className={cn("text-[12px] font-medium", tone.text)}>{name}</Text>
    </View>
  );
}

/* --------------------------------------------------------------------- campos */

export function Field({
  label,
  hint,
  className,
  multiline,
  action,
  ...props
}: TextInputProps & { label: string; hint?: string; className?: string; action?: ReactNode }) {
  const colors = useColors();
  return (
    <View className={cn("gap-1.5", className)}>
      <View className="flex-row items-center justify-between gap-2">
        <Eyebrow>{label}</Eyebrow>
        {action ?? null}
      </View>
      <TextInput
        placeholderTextColor={colors.muted}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        className={cn(
          "rounded-xl border border-border bg-surface px-3.5 py-3 text-[15px] text-foreground",
          multiline && "min-h-[88px]",
        )}
        {...props}
      />
      {hint ? <Text className="text-[11px] leading-4 text-muted">{hint}</Text> : null}
    </View>
  );
}

/* ------------------------------------------------------------------- estrutura */

export function Section({
  title,
  action,
  children,
  className,
  ...props
}: ViewProps & { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View className={cn("gap-3", className)} {...props}>
      <View className="flex-row items-center justify-between border-b border-border pb-2">
        <Eyebrow>{title}</Eyebrow>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Metric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <View className="flex-1 gap-0.5 border-t-2 border-foreground pt-2">
      <Text
        style={{ fontFamily: Fonts.serif }}
        className="text-[30px] leading-[34px] text-foreground"
      >
        {value}
      </Text>
      <Eyebrow>{label}</Eyebrow>
      {hint ? <Text className="text-[11px] text-muted">{hint}</Text> : null}
    </View>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <View className="items-start gap-1 rounded-2xl border border-dashed border-border bg-surface px-4 py-6">
      <Display size="sm">{title}</Display>
      <Text className="text-[13px] leading-5 text-muted">{description}</Text>
    </View>
  );
}

export function KeyValue({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View className="flex-row items-baseline justify-between gap-3 py-1.5">
      <Eyebrow>{label}</Eyebrow>
      <Text className="flex-1 text-right text-[14px] text-foreground" numberOfLines={2}>
        {value && value.trim() ? value : "—"}
      </Text>
    </View>
  );
}
