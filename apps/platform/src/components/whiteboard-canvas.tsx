import { THEME, type WhiteboardBlock, getBlockProgress } from "@bujila/shared";
import type React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, {
  Rect,
  Circle,
  Line,
  Path,
  Text as SvgText,
  G,
} from "react-native-svg";

function describeFractionSlice(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const startRad = ((startDeg - 90) * Math.PI) / 180;
  const endRad = ((endDeg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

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
      <Svg viewBox="0 0 1000 600" width="100%" height={265}>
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
            case "kanaRow":
              return (
                <G key={block.id} opacity={progress}>
                  {block.items.map((item, idx) => {
                    const cellW = 140;
                    const startX =
                      500 - (block.items.length * cellW) / 2 + idx * cellW;
                    return (
                      <G key={`${block.id}-${item}`}>
                        <Rect
                          x={startX + 10}
                          y={210}
                          width={120}
                          height={150}
                          rx={24}
                          fill="#FFFFFF"
                          stroke={block.color}
                          strokeWidth={4}
                        />
                        <SvgText
                          x={startX + 70}
                          y={305}
                          textAnchor="middle"
                          fontSize={64}
                          fontWeight="800"
                          fill="#1E293B"
                        >
                          {item}
                        </SvgText>
                      </G>
                    );
                  })}
                </G>
              );
            case "strokeOrder":
              return (
                <G key={block.id} opacity={progress}>
                  <Rect
                    x={310}
                    y={155}
                    width={380}
                    height={260}
                    rx={28}
                    fill="#FFFFFF"
                    stroke={block.color}
                    strokeWidth={4}
                  />
                  <Line
                    x1={500}
                    y1={155}
                    x2={500}
                    y2={415}
                    stroke="#CBD5E1"
                    strokeWidth={2}
                    strokeDasharray="8,8"
                  />
                  <Line
                    x1={310}
                    y1={285}
                    x2={690}
                    y2={285}
                    stroke="#CBD5E1"
                    strokeWidth={2}
                    strokeDasharray="8,8"
                  />
                  <SvgText
                    x={500}
                    y={330}
                    textAnchor="middle"
                    fontSize={140}
                    fontWeight="800"
                    fill="#0F172A"
                  >
                    {block.kana}
                  </SvgText>
                  <SvgText
                    x={500}
                    y={465}
                    textAnchor="middle"
                    fontSize={24}
                    fontWeight="700"
                    fill={block.color}
                  >
                    {`${block.romaji ? `${block.romaji} • ` : ""}${block.strokeCount} strokes${block.meaning ? ` • ${block.meaning}` : ""}`}
                  </SvgText>
                </G>
              );
            case "fractionCircle": {
              const stepDeg = block.unequal ? 110 : 360 / block.parts;
              return (
                <G key={block.id} opacity={progress}>
                  {block.parts === 1 ? (
                    <Circle
                      cx={block.cx}
                      cy={block.cy}
                      r={block.radius}
                      fill={block.shaded > 0 ? "#FDE68A" : "#FFFBEB"}
                      stroke={block.color}
                      strokeWidth={5}
                    />
                  ) : (
                    Array.from({ length: block.parts }).map((_, i) => {
                      const startDeg = i * stepDeg;
                      const endDeg =
                        i === block.parts - 1 ? 360 : (i + 1) * stepDeg;
                      return (
                        <Path
                          key={`${block.id}-slice-${i}`}
                          d={describeFractionSlice(
                            block.cx,
                            block.cy,
                            block.radius,
                            startDeg,
                            endDeg,
                          )}
                          fill={i < block.shaded ? "#F59E0B" : "#FEF3C7"}
                          stroke={block.color}
                          strokeWidth={4}
                        />
                      );
                    })
                  )}
                  {block.label ? (
                    <SvgText
                      x={block.cx}
                      y={block.cy + block.radius + 45}
                      textAnchor="middle"
                      fontSize={26}
                      fontWeight="700"
                      fill="#1E293B"
                    >
                      {block.label}
                    </SvgText>
                  ) : null}
                </G>
              );
            }
            case "fractionStrips":
              return (
                <G key={block.id} opacity={progress}>
                  {block.denominators.map((denom, rowIdx) => {
                    const y = 140 + rowIdx * 95;
                    const totalW = 720;
                    const segW = totalW / denom;
                    return (
                      <G key={`${block.id}-row-${denom}`}>
                        {Array.from({ length: denom }).map((_, colIdx) => (
                          <G key={`${block.id}-r${denom}-c${colIdx}`}>
                            <Rect
                              x={140 + colIdx * segW}
                              y={y}
                              width={segW - 4}
                              height={64}
                              rx={12}
                              fill={colIdx === 0 ? "#F59E0B" : "#E0E7FF"}
                              stroke={block.color}
                              strokeWidth={3}
                            />
                            <SvgText
                              x={140 + colIdx * segW + (segW - 4) / 2}
                              y={y + 40}
                              textAnchor="middle"
                              fontSize={24}
                              fontWeight="800"
                              fill={colIdx === 0 ? "#FFFFFF" : "#1E293B"}
                            >
                              {`1/${denom}`}
                            </SvgText>
                          </G>
                        ))}
                      </G>
                    );
                  })}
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
