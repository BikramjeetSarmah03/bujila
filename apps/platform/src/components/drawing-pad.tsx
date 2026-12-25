import { THEME } from "@bujila/shared";
import type React from "react";
import { useRef, useState } from "react";
import {
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";

interface Props {
  prompt: string;
  expectedLabels: string[];
  onSubmit: (payload: { strokeCount: number; labelsUsed: string[] }) => void;
  submitting?: boolean;
}

export const DrawingPad: React.FC<Props> = ({
  prompt,
  expectedLabels,
  onSubmit,
  submitting = false,
}) => {
  const [paths, setPaths] = useState<string[]>([]);
  const [currentPath, setCurrentPath] = useState<string>("");
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const currentRef = useRef("");

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        const start = `M ${locationX.toFixed(1)} ${locationY.toFixed(1)}`;
        currentRef.current = start;
        setCurrentPath(start);
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        currentRef.current += ` L ${locationX.toFixed(1)} ${locationY.toFixed(1)}`;
        setCurrentPath(currentRef.current);
      },
      onPanResponderRelease: () => {
        if (currentRef.current) {
          setPaths((prev) => [...prev, currentRef.current]);
          currentRef.current = "";
          setCurrentPath("");
        }
      },
    }),
  ).current;

  function toggleLabel(label: string) {
    setSelectedLabels((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label],
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Your Turn to Draw</Text>
      <Text style={styles.prompt}>{prompt}</Text>

      <View style={styles.canvas} {...panResponder.panHandlers}>
        <Svg width="100%" height={200}>
          {paths.map((d, idx) => (
            <Path
              key={idx}
              d={d}
              stroke="#1E293B"
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
            />
          ))}
          {currentPath ? (
            <Path
              d={currentPath}
              stroke="#4F46E5"
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
            />
          ) : null}
        </Svg>
      </View>

      <Text style={styles.labelTitle}>Tap labels to place on your sketch:</Text>
      <View style={styles.chips}>
        {expectedLabels.map((lbl) => {
          const active = selectedLabels.includes(lbl);
          return (
            <TouchableOpacity
              key={lbl}
              onPress={() => toggleLabel(lbl)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {lbl}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          onPress={() => {
            setPaths([]);
            setSelectedLabels([]);
          }}
          style={styles.clearBtn}
        >
          <Text style={styles.clearText}>Clear</Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={submitting || paths.length === 0}
          onPress={() =>
            onSubmit({
              strokeCount: paths.length,
              labelsUsed: selectedLabels,
            })
          }
          style={[
            styles.submitBtn,
            (submitting || paths.length === 0) && { opacity: 0.5 },
          ]}
        >
          <Text style={styles.submitText}>
            {submitting ? "Checking..." : "Check My Sketch"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: THEME.bg,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: THEME.track,
    padding: 16,
    gap: 10,
  },
  title: { fontSize: 17, fontWeight: "800", color: THEME.text },
  prompt: { fontSize: 14, fontWeight: "600", color: THEME.muted },
  canvas: {
    height: 200,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.whiteboard,
    overflow: "hidden",
  },
  labelTitle: { fontSize: 12, fontWeight: "700", color: THEME.muted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.card,
  },
  chipActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primaryEdge,
  },
  chipText: { fontSize: 12, fontWeight: "700", color: THEME.text },
  chipTextActive: { color: THEME.primaryText },
  actions: { flexDirection: "row", gap: 10, marginTop: 4 },
  clearBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: THEME.track,
    backgroundColor: THEME.card,
  },
  clearText: { fontWeight: "800", color: THEME.text },
  submitBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 16,
    borderBottomWidth: 5,
    borderBottomColor: THEME.successEdge,
    backgroundColor: THEME.success,
    alignItems: "center",
  },
  submitText: { fontWeight: "800", color: THEME.primaryText },
});
