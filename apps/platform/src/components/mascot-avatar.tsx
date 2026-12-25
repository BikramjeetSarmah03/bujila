import { THEME } from "@bujila/shared";
import {
  Image,
  type ImageSourcePropType,
  StyleSheet,
  Text,
  View,
} from "react-native";

interface Props {
  character: "guru" | "pip";
  status: "speaking" | "listening" | "thinking" | "paused";
  subtitle?: string;
}

const BUJILA_POSE_BY_STATUS: Record<Props["status"], ImageSourcePropType> = {
  speaking: require("@bujila/assets/mascot/bujila/poses/bujila-speaking.png"),
  listening: require("@bujila/assets/mascot/bujila/poses/bujila-curious.png"),
  thinking: require("@bujila/assets/mascot/bujila/poses/bujila-thinking.png"),
  paused: require("@bujila/assets/mascot/bujila/poses/bujila-teaching-chalk.png"),
};

export const MascotAvatar: React.FC<Props> = ({
  character,
  status,
  subtitle,
}) => {
  const isBujila = character === "guru";
  const bg = isBujila ? THEME.card : "#FEF3C7";
  const accent = isBujila ? THEME.primary : THEME.yellowEdge;
  const border = isBujila ? THEME.track : "#FCD34D";
  const label = isBujila ? "Bujila • AI Teacher" : "Pip • Curious Classmate";
  const statusText =
    status === "speaking"
      ? "Speaking & pointing..."
      : status === "listening"
        ? "Listening to you..."
        : status === "thinking"
          ? "Thinking..."
          : "Paused";

  return (
    <View style={[styles.row, { backgroundColor: bg, borderColor: border }]}>
      {isBujila ? (
        <Image
          source={BUJILA_POSE_BY_STATUS[status]}
          style={styles.mascotImg}
          resizeMode="contain"
        />
      ) : (
        <View style={[styles.avatar, { backgroundColor: accent }]}>
          <Text style={styles.avatarText}>P</Text>
        </View>
      )}
      <View style={styles.info}>
        <Text style={[styles.name, { color: accent }]}>{label}</Text>
        <Text style={styles.status}>{subtitle ?? statusText}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 20,
    borderWidth: 2,
    gap: 12,
  },
  mascotImg: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: THEME.bg,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 16,
  },
  info: { flex: 1 },
  name: { fontWeight: "800", fontSize: 13 },
  status: { fontSize: 13, fontWeight: "600", color: THEME.text, marginTop: 2 },
});
