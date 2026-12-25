import { THEME, type WhiteboardBlock, getBlockProgress } from "@bujila/shared";
import type React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Rect, Circle, Line, Text as SvgText, G } from "react-native-svg";

interface Props {
  blocks: WhiteboardBlock[];
  currentMs: number;
  textOnlyMode?: boolean;
}

export const WhiteboardCanvas: React.FC<Props> = ({
  blocks,
  currentMs,
  textOnlyMode = false,
}) => {
  if (textOnlyMode) {
    return (
      <View style={styles.textOnlyBox}>
        <Text style={styles.textOnlyHeader}>
          Whiteboard Summary (Text Mode)
        </Text>
        {blocks.map((b) => (
          <Text key={b.id} style={styles.textOnlyItem}>
            •{" "}
            {"text" in b ? b.text : "label" in b && b.label ? b.label : b.type}
          </Text>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Svg viewBox="0 0 1000 600" width="100%" height={230}>
        <Rect x={0} y={0} width={1000} height={600} fill="#FFFDF8" rx={16} />
        {blocks.map((block) => {
          const progress = getBlockProgress(block, currentMs);
          if (progress <= 0) return null;

          switch (block.type) {
            case "highlight":
              return (
                <Rect
                  key={block.id}
                  x={block.x}
                  y={block.y}
                  width={block.width * progress}
                  height={block.height}
                  rx={10}
                  fill={block.fill}
                />
              );
            case "title":
              return (
                <SvgText
                  key={block.id}
                  x={block.x}
                  y={block.y}
                  fontSize={block.fontSize}
                  fontWeight="700"
                  fill={block.color}
                  opacity={progress}
                >
                  {block.text}
                </SvgText>
              );
            case "text":
              return (
                <SvgText
                  key={block.id}
                  x={block.x}
                  y={block.y}
                  fontSize={block.fontSize}
                  fontWeight="500"
                  fill={block.color}
                  opacity={progress}
                >
                  {block.text}
                </SvgText>
              );
            case "formula":
              return (
                <G key={block.id} opacity={progress}>
                  <Rect
                    x={block.x}
                    y={block.y}
                    width={440}
                    height={64}
                    rx={12}
                    fill={block.boxColor}
                    stroke={block.color}
                    strokeWidth={2}
                  />
                  <SvgText
                    x={block.x + 22}
                    y={block.y + 42}
                    fontSize={26}
                    fontWeight="700"
                    fill={block.color}
                  >
                    {block.text}
                  </SvgText>
                </G>
              );
            case "callout":
              return (
                <G key={block.id} opacity={progress}>
                  <Rect
                    x={block.x}
                    y={block.y}
                    width={440}
                    height={62}
                    rx={12}
                    fill="#EEF2FF"
                    stroke={block.color}
                    strokeWidth={2}
                  />
                  <SvgText
                    x={block.x + 18}
                    y={block.y + 39}
                    fontSize={22}
                    fontWeight="600"
                    fill={block.color}
                  >
                    {block.text}
                  </SvgText>
                </G>
              );
            case "arrow": {
              const dx = block.from.x + (block.to.x - block.from.x) * progress;
              const dy = block.from.y + (block.to.y - block.from.y) * progress;
              return (
                <G key={block.id}>
                  <Line
                    x1={block.from.x}
                    y1={block.from.y}
                    x2={dx}
                    y2={dy}
                    stroke={block.color}
                    strokeWidth={4}
                  />
                  {block.label && progress > 0.6 ? (
                    <SvgText
                      x={(block.from.x + block.to.x) / 2 - 40}
                      y={block.from.y - 14}
                      fontSize={18}
                      fontWeight="600"
                      fill={block.color}
                    >
                      {block.label}
                    </SvgText>
                  ) : null}
                </G>
              );
            }
            case "diagram":
              return (
                <G key={block.id} opacity={progress}>
                  <Rect
                    x={block.x}
                    y={block.y}
                    width={block.width}
                    height={block.height}
                    rx={16}
                    fill="#F0F9FF"
                    stroke={block.color}
                    strokeWidth={3}
                  />
                  {block.shape === "beaker" ? (
                    <Rect
                      x={block.x + 12}
                      y={block.y + block.height * 0.38}
                      width={block.width - 24}
                      height={block.height * 0.56}
                      rx={8}
                      fill="#BAE6FD"
                    />
                  ) : null}
                  {block.shape === "molecule_grid"
                    ? [0, 1, 2].map((r) =>
                        [0, 1, 2].map((col) => (
                          <Circle
                            key={`${r}-${col}`}
                            cx={block.x + 48 + col * 58}
                            cy={block.y + 48 + r * 48}
                            r={13}
                            fill={block.color}
                          />
                        )),
                      )
                    : null}
                  {block.label ? (
                    <SvgText
                      x={block.x + block.width / 2}
                      y={block.y + block.height + 28}
                      textAnchor="middle"
                      fontSize={18}
                      fontWeight="600"
                      fill="#334155"
                    >
                      {block.label}
                    </SvgText>
                  ) : null}
                </G>
              );
          }
        })}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 22,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.whiteboard,
    overflow: "hidden",
  },
  textOnlyBox: {
    borderRadius: 22,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.card,
    padding: 16,
    gap: 6,
  },
  textOnlyHeader: {
    fontWeight: "800",
    fontSize: 14,
    color: THEME.text,
  },
  textOnlyItem: {
    fontSize: 14,
    fontWeight: "600",
    color: THEME.text,
  },
});
