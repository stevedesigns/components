import { Children, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";

const ink = "#17181C";
const quiet = "#6C717C";
const line = "#E6E8EC";
const off = "#E3E5E9";
const red = "#C62828";
const font = { color: ink, fontSize: 16 } as const;

export interface ScreenProps {
  title: string;
  /** Quiet text at the end of the title line, such as "4 items". */
  detail?: string;
  /** Sits above the list and does not scroll. */
  top?: ReactNode;
  /** Sits over the bottom edge. */
  footer?: ReactNode;
  /** Covers the whole screen, such as a ConfirmSheet. */
  overlay?: ReactNode;
  /** With onBack, the way back above the title. */
  backLabel?: string;
  onBack?: () => void;
  children?: ReactNode;
}

export function Screen({ title, detail, top, footer, overlay, backLabel, onBack, children }: ScreenProps) {
  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <View style={{ paddingHorizontal: 20, paddingTop: onBack ? 4 : 18, gap: 14 }}>
        {onBack ? (
          <Pressable accessibilityLabel={backLabel} accessibilityRole="button" onPress={onBack} style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingRight: 12, marginBottom: -14 }}>
            <View style={{ width: 9, height: 9, marginLeft: 3, borderLeftWidth: 1.8, borderBottomWidth: 1.8, borderColor: ink, transform: [{ rotate: "45deg" }] }} />
            <Text style={{ color: ink, fontSize: 15, fontWeight: "600" }}>{backLabel}</Text>
          </Pressable>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
          <Text accessibilityRole="header" style={{ color: ink, fontSize: 28, fontWeight: "700", letterSpacing: -0.8, flexShrink: 1 }}>{title}</Text>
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
      {overlay}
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
  /** quiet: words only. danger: red words only. */
  variant?: "primary" | "quiet" | "danger";
}

export function Button({ label, onPress, disabled, loading, variant = "primary" }: ButtonProps) {
  const gray = disabled && !loading;
  if (variant !== "primary") {
    return (
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={{ alignItems: "center", justifyContent: "center", minHeight: 46, paddingHorizontal: 18 }}>
        <Text style={{ color: gray ? quiet : variant === "danger" ? red : ink, fontSize: 15, fontWeight: "600" }}>{label}</Text>
      </Pressable>
    );
  }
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
  /** Quiet text before the X, such as a quantity. */
  detail?: string;
  /** When set, the words open the item. */
  onOpen?: (id: string) => void;
}

export function ListRow({ id, title, removeLabel, onRemove, detail, onOpen }: ListRowProps) {
  const words = (
    <>
      <Text style={{ ...font, flex: 1, paddingVertical: 14 }}>{title}</Text>
      {detail ? <Text style={{ color: quiet, fontSize: 15 }}>{detail}</Text> : null}
    </>
  );
  const across = { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 } as const;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", minHeight: 52, borderBottomWidth: 1, borderBottomColor: line }}>
      {onOpen ? <Pressable accessibilityRole="button" onPress={() => onOpen(id)} style={across}>{words}</Pressable> : <View style={across}>{words}</View>}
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
  actionLabel?: string;
  onAction?: () => void;
}

/** The dark bar at the bottom: what just happened, and at most one thing to do about it. */
export function Notice({ message, actionLabel, onAction }: NoticeProps) {
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", minHeight: 48, paddingLeft: 16, borderRadius: 10, backgroundColor: ink }}>
      <Text style={{ color: "#FFFFFF", flex: 1, fontSize: 15, paddingVertical: 12 }}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 16 }}>
          <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "700" }}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export interface LinkRowProps {
  id: string;
  title: string;
  detail?: string;
  onOpen: (id: string) => void;
}

/** A row that opens another screen. */
export function LinkRow({ id, title, detail, onOpen }: LinkRowProps) {
  return (
    <Pressable accessibilityRole="button" onPress={() => onOpen(id)} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, borderBottomWidth: 1, borderBottomColor: line }}>
      <Text style={{ ...font, flex: 1, fontWeight: "600", paddingVertical: 16 }}>{title}</Text>
      {detail ? <Text style={{ color: quiet, fontSize: 15 }}>{detail}</Text> : null}
      <View style={{ width: 8, height: 8, marginRight: 4, borderRightWidth: 1.7, borderTopWidth: 1.7, borderColor: quiet, transform: [{ rotate: "45deg" }] }} />
    </Pressable>
  );
}

export interface FormProps { children?: ReactNode }
/** Stacks fields, or a button over a quieter one. */
export function Form({ children }: FormProps) {
  return <View style={{ gap: 20 }}>{children}</View>;
}

export interface FormFieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  /** Red outline. The reason goes in the button. */
  invalid?: boolean;
  disabled?: boolean;
  multiline?: boolean;
}

export function FormField({ label, value, onChangeText, invalid, disabled, multiline }: FormFieldProps) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: ink, fontSize: 14, fontWeight: "600" }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        editable={!disabled}
        multiline={multiline}
        onChangeText={onChangeText}
        style={{ ...font, height: multiline ? 96 : 46, borderWidth: 1, borderColor: invalid ? red : "#C9CDD5", borderRadius: 10, paddingHorizontal: 14, paddingVertical: multiline ? 12 : 0, textAlignVertical: multiline ? "top" : "center" }}
        value={value}
      />
    </View>
  );
}

export interface StepperProps {
  label: string;
  value: string;
  lessLabel: string;
  moreLabel: string;
  onLess: () => void;
  onMore: () => void;
  /** At the lowest it goes. */
  atMinimum?: boolean;
}

export function Stepper({ label, value, lessLabel, moreLabel, onLess, onMore, atMinimum }: StepperProps) {
  const step = (name: string, act: () => void, plus: boolean, dead?: boolean) => (
    <Pressable accessibilityLabel={name} accessibilityRole="button" accessibilityState={{ disabled: !!dead }} disabled={dead} onPress={act} style={{ width: 46, height: 46, alignItems: "center", justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: dead ? line : "#C9CDD5" }}>
      <View style={{ width: 14, height: 1.8, borderRadius: 1, backgroundColor: dead ? "#B4B9C3" : ink }} />
      {plus ? <View style={{ position: "absolute", width: 1.8, height: 14, borderRadius: 1, backgroundColor: ink }} /> : null}
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Text style={{ color: ink, flex: 1, fontSize: 14, fontWeight: "600" }}>{label}</Text>
      {step(lessLabel, onLess, false, atMinimum)}
      <Text accessibilityLiveRegion="polite" style={{ ...font, fontWeight: "600", minWidth: 48, textAlign: "center" }}>{value}</Text>
      {step(moreLabel, onMore, true)}
    </View>
  );
}

export interface ConfirmSheetProps {
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}

/** Asks before something that removes a lot. Tapping outside cancels. */
export function ConfirmSheet({ title, description, confirmLabel, cancelLabel, onConfirm, onCancel, loading }: ConfirmSheetProps) {
  return (
    <View accessibilityViewIsModal style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, justifyContent: "flex-end" }}>
      <Pressable accessible={false} disabled={loading} onPress={onCancel} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#17181C66" }} />
      <View style={{ backgroundColor: "#FFFFFF", borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 22 }}>
        <Text accessibilityRole="header" style={{ color: ink, fontSize: 20, fontWeight: "700" }}>{title}</Text>
        {description ? <Text style={{ color: quiet, fontSize: 15, marginTop: 4 }}>{description}</Text> : null}
        <Pressable accessibilityLabel={confirmLabel} accessibilityRole="button" accessibilityState={{ busy: !!loading }} disabled={loading} onPress={onConfirm} style={{ alignItems: "center", justifyContent: "center", height: 46, marginTop: 20, borderRadius: 10, backgroundColor: red }}>
          {loading ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "600" }}>{confirmLabel}</Text>}
        </Pressable>
        <Button disabled={loading} label={cancelLabel} onPress={onCancel} variant="quiet" />
      </View>
    </View>
  );
}
