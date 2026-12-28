import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";

export interface ScreenProps {
  title: string;
  onBack?: () => void;
  footer?: ReactNode;
  children?: ReactNode;
}

export function Screen({ title, onBack, footer, children }: ScreenProps) {
  return (
    <View style={{ flex: 1, padding: 20, gap: 20, backgroundColor: "#FFFFFF" }}>
      {onBack ? (
        <Pressable accessibilityRole="button" onPress={onBack}>
          <Text style={{ color: "#3447C5" }}>Back</Text>
        </Pressable>
      ) : null}
      <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: "700" }}>{title}</Text>
      <View style={{ flex: 1, gap: 16 }}>{children}</View>
      {footer}
    </View>
  );
}

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary";
  disabled?: boolean;
  loading?: boolean;
}

export function Button({ label, onPress, variant = "primary", disabled, loading }: ButtonProps) {
  const primary = variant === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={{
        alignItems: "center",
        padding: 16,
        borderRadius: 12,
        backgroundColor: primary ? "#3447C5" : "#E8EAF6",
        opacity: disabled ? 0.4 : 1,
      }}
    >
      {loading ? (
        <ActivityIndicator color={primary ? "#FFFFFF" : "#3447C5"} />
      ) : (
        <Text style={{ color: primary ? "#FFFFFF" : "#3447C5", fontWeight: "600" }}>{label}</Text>
      )}
    </Pressable>
  );
}

export interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
}

export function TextField({ label, value, onChangeText }: TextFieldProps) {
  return (
    <View style={{ gap: 6 }}>
      <Text>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        style={{ borderWidth: 1, borderColor: "#B8BCCB", borderRadius: 10, padding: 12, fontSize: 16 }}
      />
    </View>
  );
}

export interface MessageProps {
  title: string;
  description?: string;
}

export function Message({ title, description }: MessageProps) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 18, fontWeight: "600" }}>{title}</Text>
      {description ? <Text>{description}</Text> : null}
    </View>
  );
}
