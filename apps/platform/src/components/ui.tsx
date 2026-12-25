import { RADII, THEME } from "@bujila/shared";
import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  TouchableOpacity,
  View,
  type ViewStyle,
} from "react-native";

type ButtonVariant = "primary" | "success" | "warning" | "outline" | "danger";

export function ChunkyButton({
  title,
  onPress,
  variant = "primary",
  disabled = false,
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}) {
  const palette = {
    primary: {
      bg: THEME.primary,
      edge: THEME.primaryEdge,
      text: THEME.primaryText,
      border: THEME.primary,
    },
    success: {
      bg: THEME.success,
      edge: THEME.successEdge,
      text: THEME.primaryText,
      border: THEME.success,
    },
    warning: {
      bg: THEME.yellow,
      edge: THEME.yellowEdge,
      text: THEME.text,
      border: THEME.yellow,
    },
    outline: {
      bg: THEME.bg,
      edge: THEME.track,
      text: THEME.text,
      border: THEME.track,
    },
    danger: {
      bg: THEME.danger,
      edge: "#9F1239",
      text: THEME.primaryText,
      border: THEME.danger,
    },
  }[variant];

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.btn,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderBottomColor: palette.edge,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      <View style={styles.btnInner}>
        {icon}
        <Text style={[styles.btnText, { color: palette.text }]}>{title}</Text>
      </View>
    </TouchableOpacity>
  );
}

export function BujilaCard({
  children,
  lavender = false,
  style,
}: {
  children: React.ReactNode;
  lavender?: boolean;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: lavender ? THEME.card : THEME.bg },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function BujilaPill({
  label,
  tone = "default",
}: {
  label: string;
  tone?: "default" | "success" | "xp" | "streak";
}) {
  const map = {
    default: { bg: THEME.card, text: THEME.primary, border: THEME.track },
    success: { bg: "#DCFCE7", text: THEME.successEdge, border: "#86EFAC" },
    xp: { bg: "#FEF3C7", text: THEME.yellowEdge, border: "#FDE68A" },
    streak: { bg: THEME.dangerBg, text: THEME.coral, border: "#FECDD3" },
  }[tone];

  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: map.bg, borderColor: map.border },
      ]}
    >
      <Text style={[styles.pillText, { color: map.text }]}>{label}</Text>
    </View>
  );
}

export function BujilaInput(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={THEME.muted}
      {...props}
      style={[styles.input, props.style]}
    />
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: RADII.button,
    borderWidth: 2,
    borderBottomWidth: 6,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  btnInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  btnText: {
    fontWeight: "800",
    fontSize: 15,
  },
  card: {
    borderRadius: RADII.card,
    borderWidth: 2,
    borderColor: THEME.track,
    padding: 16,
    gap: 10,
  },
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1.5,
  },
  pillText: {
    fontSize: 11,
    fontWeight: "800",
  },
  input: {
    backgroundColor: THEME.bg,
    borderWidth: 2,
    borderColor: THEME.track,
    borderRadius: RADII.input,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: "600",
    color: THEME.text,
  },
});
