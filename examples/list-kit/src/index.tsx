import { Children, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";

const ink = "#17181C";
const quiet = "#6C717C";
const line = "#E6E8EC";
const off = "#E3E5E9";
const font = { color: ink, fontSize: 16 } as const;

export interface ScreenProps {
  title: string;
  /** Quiet text at the end of the title line, such as "4 items". */
  detail?: string;
  /** Sits above the list and does not scroll. */
  top?: ReactNode;
  /** Sits over the bottom edge. */
  footer?: ReactNode;
  children?: ReactNode;
}

export function Screen({ title, detail, top, footer, children }: ScreenProps) {
  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 18, gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
          <Text accessibilityRole="header" style={{ color: ink, fontSize: 28, fontWeight: "700", letterSpacing: -0.8 }}>{title}</Text>
          {detail ? <Text style={{ color: quiet, fontSize: 14 }}>{detail}</Text> : null}
        </View>
        {top}
      </View>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
      >
        {children}
      </ScrollView>
      {footer ? <View style={{ paddingHorizontal: 16, paddingBottom: 22 }}>{footer}</View> : null}
    </View>
  );
}

export interface InlineProps { children?: ReactNode }
/** Puts a field and its button on one line. */
export function Inline({ children }: InlineProps) {
  return <View style={{ flexDirection: "row", gap: 8 }}>{children}</View>;
}

export interface TextFieldProps {
  /** Shown while empty, and read out by a screen reader. */
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onSubmit?: () => void;
  disabled?: boolean;
}

export function TextField({ label, value, onChangeText, onSubmit, disabled }: TextFieldProps) {
  return (
    <TextInput
      accessibilityLabel={label}
      editable={!disabled}
      onChangeText={onChangeText}
      onSubmitEditing={onSubmit}
      placeholder={label}
      placeholderTextColor="#737985"
      returnKeyType="done"
      style={{ ...font, flex: 1, minWidth: 0, height: 46, borderWidth: 1, borderColor: "#C9CDD5", borderRadius: 10, paddingHorizontal: 14 }}
      submitBehavior="submit"
      value={value}
    />
  );
}

export interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export function Button({ label, onPress, disabled, loading }: ButtonProps) {
  const gray = disabled && !loading;
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ busy: !!loading, disabled: !!(disabled || loading) }}
      disabled={disabled || loading}
      onPress={onPress}
      style={{ alignItems: "center", justifyContent: "center", height: 46, minWidth: 66, paddingHorizontal: 18, borderRadius: 10, backgroundColor: gray ? off : ink }}
    >
      {loading ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={{ color: gray ? quiet : "#FFFFFF", fontSize: 15, fontWeight: "600" }}>{label}</Text>}
    </Pressable>
  );
}

export interface ListRowProps {
  id: string;
  title: string;
  /** Read out for the X, such as "Remove Milk". */
  removeLabel: string;
  onRemove: (id: string) => void;
}

export function ListRow({ id, title, removeLabel, onRemove }: ListRowProps) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", minHeight: 52, borderBottomWidth: 1, borderBottomColor: line }}>
      <Text style={{ ...font, flex: 1, paddingVertical: 14 }}>{title}</Text>
      <Pressable
        accessibilityLabel={removeLabel}
        accessibilityRole="button"
        onPress={() => onRemove(id)}
        style={{ width: 44, height: 44, marginRight: -13, alignItems: "center", justifyContent: "center" }}
      >
        <View style={{ width: 18, height: 18 }}>
          {["45deg", "-45deg"].map((rotate) => (
            <View key={rotate} style={{ position: "absolute", left: 2, top: 8, width: 14, height: 1.7, borderRadius: 1, backgroundColor: quiet, transform: [{ rotate }] }} />
          ))}
        </View>
      </Pressable>
    </View>
  );
}

export interface LoadingRowsProps { label: string }
/** Gray stand-ins for the list the first time it loads. */
export function LoadingRows({ label }: LoadingRowsProps) {
  return (
    <View accessibilityLabel={label} accessibilityRole="progressbar" accessible>
      {[92, 64, 118, 78].map((width) => (
        <View key={width} style={{ height: 52, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: line }}>
          <View style={{ width, height: 12, borderRadius: 6, backgroundColor: off }} />
        </View>
      ))}
    </View>
  );
}

export interface MessageProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function Message({ title, description, action }: MessageProps) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 40 }}>
      <Text style={{ color: ink, fontSize: 18, fontWeight: "700", textAlign: "center" }}>{title}</Text>
      {description ? <Text style={{ color: quiet, fontSize: 15, marginTop: 4, textAlign: "center" }}>{description}</Text> : null}
      {action ? <View style={{ marginTop: 16 }}>{action}</View> : null}
    </View>
  );
}

export interface ListProps {
  emptyTitle: string;
  emptyDescription?: string;
  children?: ReactNode;
}

/** The rows, or the empty message when there are none. */
export function List({ emptyTitle, emptyDescription, children }: ListProps) {
  return Children.count(children) > 0 ? <View>{children}</View> : <Message description={emptyDescription} title={emptyTitle} />;
}

export interface NoticeProps {
  message: string;
  actionLabel: string;
  onAction: () => void;
}

/** The dark bar at the bottom: what just happened, and one thing to do about it. */
export function Notice({ message, actionLabel, onAction }: NoticeProps) {
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", minHeight: 48, paddingLeft: 16, borderRadius: 10, backgroundColor: ink }}>
      <Text style={{ color: "#FFFFFF", flex: 1, fontSize: 15, paddingVertical: 12 }}>{message}</Text>
      <Pressable accessibilityRole="button" onPress={onAction} style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 16 }}>
        <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "700" }}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}
