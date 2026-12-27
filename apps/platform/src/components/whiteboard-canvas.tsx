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

const GRAPH_PALETTE = [
  "#4F46E5",
  "#F59E0B",
  "#10B981",
  "#EF4444",
  "#0284C7",
  "#EC4899",
];

function renderGraphBlock(
  block: Extract<WhiteboardBlock, { type: "graph" }>,
  progress: number,
) {
  const { chartType, title, xLabel, yLabel, labels, series } = block;

  if (chartType === "pie") {
    const values = series[0]?.values ?? [];
    const total = values.reduce((acc, v) => acc + Math.max(0, v), 0) || 1;
    const cx = 340;
    const cy = 325;
    const radius = 175;
    let currentDeg = 0;

    return (
      <G key={block.id} opacity={progress}>
        {title ? (
          <SvgText
            x={500}
            y={54}
            textAnchor="middle"
            fontSize={28}
            fontWeight="800"
            fill="#1E293B"
          >
            {title}
          </SvgText>
        ) : null}
        {values.map((val, idx) => {
          const sliceDeg = (Math.max(0, val) / total) * 360;
          const startDeg = currentDeg;
          const endDeg =
            idx === values.length - 1 ? 360 : currentDeg + sliceDeg;
          currentDeg = endDeg;
          const fill = GRAPH_PALETTE[idx % GRAPH_PALETTE.length];
          const pct = Math.round((Math.max(0, val) / total) * 100);
          return (
            <G key={`${block.id}-pie-${idx}`}>
              <Path
                d={describeFractionSlice(cx, cy, radius, startDeg, endDeg)}
                fill={fill}
                stroke="#FFFDF8"
                strokeWidth={4}
              />
              <Rect
                x={575}
                y={155 + idx * 46}
                width={24}
                height={24}
                rx={6}
                fill={fill}
              />
              <SvgText
                x={612}
                y={175 + idx * 46}
                fontSize={22}
                fontWeight="700"
                fill="#1E293B"
              >
                {`${String(labels[idx] ?? idx + 1)} (${pct}%)`}
              </SvgText>
            </G>
          );
        })}
      </G>
    );
  }

  const plotLeft = 125;
  const plotRight = 935;
  const plotTop = 125;
  const plotBottom = 485;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const allValues =
    chartType === "stacked_bar"
      ? labels.map((_, idx) =>
          series.reduce((sum, s) => sum + Math.max(0, s.values[idx] ?? 0), 0),
        )
      : series.flatMap((s) => s.values);
  const rawMax = Math.max(...allValues, 1);
  const rawMin = chartType === "stacked_bar" ? 0 : Math.min(...allValues, 0);
  const range = rawMax - rawMin || 1;
  const toY = (v: number) => plotBottom - ((v - rawMin) / range) * (plotH - 20);
  const zeroY = toY(Math.max(0, rawMin));

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const n = Math.max(labels.length, 1);

  return (
    <G key={block.id} opacity={progress}>
      {title ? (
        <SvgText
          x={500}
          y={48}
          textAnchor="middle"
          fontSize={28}
          fontWeight="800"
          fill="#1E293B"
        >
          {title}
        </SvgText>
      ) : null}

      {/* Legend */}
      <G>
        {series.slice(0, 4).map((s, sIdx) => {
          const lx = 140 + sIdx * 210;
          const color = s.color ?? GRAPH_PALETTE[sIdx % GRAPH_PALETTE.length];
          return (
            <G key={`${block.id}-leg-${sIdx}`}>
              <Rect x={lx} y={70} width={20} height={20} rx={5} fill={color} />
              <SvgText
                x={lx + 28}
                y={87}
                fontSize={19}
                fontWeight="700"
                fill="#334155"
              >
                {s.name.slice(0, 18)}
              </SvgText>
            </G>
          );
        })}
      </G>

      {/* Plot Backdrop */}
      <Rect
        x={plotLeft}
        y={plotTop}
        width={plotW}
        height={plotH}
        rx={12}
        fill="#F8FAFC"
      />

      {/* Gridlines + Y ticks */}
      {gridTicks.map((t, idx) => {
        const val = rawMin + t * range;
        const gy = toY(val);
        return (
          <G key={`${block.id}-grid-${idx}`}>
            <Line
              x1={plotLeft}
              y1={gy}
              x2={plotRight}
              y2={gy}
              stroke="#E2E8F0"
              strokeWidth={2}
              strokeDasharray="6 6"
            />
            <SvgText
              x={plotLeft - 12}
              y={gy + 6}
              textAnchor="end"
              fontSize={18}
              fontWeight="600"
              fill="#64748B"
            >
              {Number.isInteger(val) ? String(val) : val.toFixed(1)}
            </SvgText>
          </G>
        );
      })}

      {/* Axes */}
      <Line
        x1={plotLeft}
        y1={plotTop}
        x2={plotLeft}
        y2={plotBottom}
        stroke="#475569"
        strokeWidth={3}
      />
      <Line
        x1={plotLeft}
        y1={plotBottom}
        x2={plotRight}
        y2={plotBottom}
        stroke="#475569"
        strokeWidth={3}
      />

      {/* Bar & Stacked Bar */}
      {(chartType === "bar" || chartType === "stacked_bar") &&
        labels.map((_, idx) => {
          const groupW = plotW / n;
          const groupX = plotLeft + idx * groupW;
          if (chartType === "stacked_bar") {
            const barW = Math.min(64, groupW * 0.58);
            const barX = groupX + (groupW - barW) / 2;
            let acc = 0;
            return series.map((s, sIdx) => {
              const val = Math.max(0, s.values[idx] ?? 0);
              const topY = toY(acc + val);
              const botY = toY(acc);
              acc += val;
              const color =
                s.color ?? GRAPH_PALETTE[sIdx % GRAPH_PALETTE.length];
              return (
                <Rect
                  key={`${block.id}-sb-${idx}-${sIdx}`}
                  x={barX}
                  y={topY}
                  width={barW}
                  height={Math.max(2, (botY - topY) * progress)}
                  rx={4}
                  fill={color}
                />
              );
            });
          }

          const sCount = series.length;
          const barW = Math.min(48, (groupW * 0.72) / sCount);
          const startX = groupX + (groupW - barW * sCount) / 2;
          return series.map((s, sIdx) => {
            const val = s.values[idx] ?? 0;
            const valY = toY(val);
            const topY = Math.min(valY, zeroY);
            const barH = Math.max(3, Math.abs(zeroY - valY) * progress);
            const barX = startX + sIdx * barW;
            const actualW = Math.max(8, barW - 4);
            const color = s.color ?? GRAPH_PALETTE[sIdx % GRAPH_PALETTE.length];
            return (
              <G key={`${block.id}-b-${idx}-${sIdx}`}>
                <Rect
                  x={barX}
                  y={topY}
                  width={actualW}
                  height={barH}
                  rx={8}
                  fill={color}
                />
                {progress > 0.7 ? (
                  <SvgText
                    x={barX + actualW / 2}
                    y={Math.max(plotTop + 18, topY - 8)}
                    textAnchor="middle"
                    fontSize={16}
                    fontWeight="800"
                    fill="#1E293B"
                  >
                    {Number.isInteger(val) ? String(val) : val.toFixed(1)}
                  </SvgText>
                ) : null}
              </G>
            );
          });
        })}

      {/* Line, Area & Scatter */}
      {(chartType === "line" ||
        chartType === "area" ||
        chartType === "scatter") &&
        series.map((s, sIdx) => {
          const color = s.color ?? GRAPH_PALETTE[sIdx % GRAPH_PALETTE.length];
          const pts = labels.map((_, idx) => {
            const px =
              n === 1
                ? plotLeft + plotW / 2
                : plotLeft + (idx / (n - 1)) * (plotW - 40) + 20;
            const py = toY(s.values[idx] ?? 0);
            return { px, py };
          });
          const linePath = pts
            .map((p, i) => `${i === 0 ? "M" : "L"} ${p.px} ${p.py}`)
            .join(" ");
          const areaPath =
            pts.length > 0
              ? `${linePath} L ${pts[pts.length - 1].px} ${zeroY} L ${pts[0].px} ${zeroY} Z`
              : "";

          return (
            <G key={`${block.id}-ls-${sIdx}`}>
              {chartType === "area" && areaPath ? (
                <Path d={areaPath} fill={color} opacity={0.22} />
              ) : null}
              {chartType !== "scatter" && linePath ? (
                <Path
                  d={linePath}
                  fill="none"
                  stroke={color}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
              {pts.map((p, idx) => (
                <Circle
                  key={`${block.id}-pt-${sIdx}-${idx}`}
                  cx={p.px}
                  cy={p.py}
                  r={chartType === "scatter" ? 10 : 7}
                  fill={color}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              ))}
            </G>
          );
        })}

      {/* X-axis category labels */}
      {labels.map((lbl, idx) => {
        const lx =
          chartType === "line" ||
          chartType === "area" ||
          chartType === "scatter"
            ? n === 1
              ? plotLeft + plotW / 2
              : plotLeft + (idx / (n - 1)) * (plotW - 40) + 20
            : plotLeft + (idx + 0.5) * (plotW / n);
        return (
          <SvgText
            key={`${block.id}-xl-${idx}`}
            x={lx}
            y={plotBottom + 32}
            textAnchor="middle"
            fontSize={18}
            fontWeight="700"
            fill="#334155"
          >
            {String(lbl).slice(0, 11)}
          </SvgText>
        );
      })}

      {/* Axis Titles */}
      {xLabel ? (
        <SvgText
          x={(plotLeft + plotRight) / 2}
          y={570}
          textAnchor="middle"
          fontSize={20}
          fontWeight="700"
          fill="#475569"
        >
          {xLabel}
        </SvgText>
      ) : null}
      {yLabel ? (
        <SvgText
          x={28}
          y={plotTop + plotH / 2}
          textAnchor="middle"
          fontSize={20}
          fontWeight="700"
          fill="#475569"
          transform={`rotate(-90 28 ${plotTop + plotH / 2})`}
        >
          {yLabel}
        </SvgText>
      ) : null}
    </G>
  );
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
            case "graph":
              return renderGraphBlock(block, progress);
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
