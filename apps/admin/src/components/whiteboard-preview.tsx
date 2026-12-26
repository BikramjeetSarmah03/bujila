import { type WhiteboardBlock, getBlockProgress } from "@bujila/shared";
import type React from "react";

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
}

export const WhiteboardPreview: React.FC<Props> = ({ blocks, currentMs }) => {
  return (
    <div className="rounded-[20px] border-2 border-[var(--bujila-track)] bg-white shadow-inner overflow-hidden">
      <svg viewBox="0 0 1000 600" className="w-full h-auto block bg-[#FFFDF8]">
        <defs>
          <pattern
            id="grid"
            width="40"
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="0.75"
            />
          </pattern>
        </defs>
        <rect width="1000" height="600" fill="url(#grid)" />

        {blocks.map((block) => {
          const progress = getBlockProgress(block, currentMs);
          if (progress <= 0) return null;

          switch (block.type) {
            case "highlight":
              return (
                <rect
                  key={block.id}
                  x={block.x}
                  y={block.y}
                  width={block.width * progress}
                  height={block.height}
                  rx={8}
                  fill={block.fill}
                />
              );
            case "title":
              return (
                <text
                  key={block.id}
                  x={block.x}
                  y={block.y}
                  fontSize={block.fontSize}
                  fontWeight="700"
                  fill={block.color}
                  opacity={progress}
                >
                  {block.text}
                </text>
              );
            case "text":
              return (
                <text
                  key={block.id}
                  x={block.x}
                  y={block.y}
                  fontSize={block.fontSize}
                  fontWeight="500"
                  fill={block.color}
                  opacity={progress}
                >
                  {block.text}
                </text>
              );
            case "formula":
              return (
                <g key={block.id} opacity={progress}>
                  <rect
                    x={block.x}
                    y={block.y}
                    width={430}
                    height={64}
                    rx={12}
                    fill={block.boxColor}
                    stroke={block.color}
                    strokeWidth={2}
                  />
                  <text
                    x={block.x + 24}
                    y={block.y + 42}
                    fontSize={28}
                    fontWeight="700"
                    fill={block.color}
                  >
                    {block.text}
                  </text>
                </g>
              );
            case "callout":
              return (
                <g key={block.id} opacity={progress}>
                  <rect
                    x={block.x}
                    y={block.y}
                    width={430}
                    height={64}
                    rx={12}
                    fill="#F3F0FF"
                    stroke={block.color}
                    strokeWidth={2}
                  />
                  <text
                    x={block.x + 20}
                    y={block.y + 40}
                    fontSize={22}
                    fontWeight="600"
                    fill={block.color}
                  >
                    {block.text}
                  </text>
                </g>
              );
            case "arrow": {
              const dx = block.from.x + (block.to.x - block.from.x) * progress;
              const dy = block.from.y + (block.to.y - block.from.y) * progress;
              return (
                <g key={block.id}>
                  <line
                    x1={block.from.x}
                    y1={block.from.y}
                    x2={dx}
                    y2={dy}
                    stroke={block.color}
                    strokeWidth={4}
                    strokeLinecap="round"
                  />
                  {block.label && progress > 0.6 && (
                    <text
                      x={(block.from.x + block.to.x) / 2 - 45}
                      y={block.from.y - 14}
                      fontSize={18}
                      fontWeight="600"
                      fill={block.color}
                    >
                      {block.label}
                    </text>
                  )}
                </g>
              );
            }
            case "diagram":
              return (
                <g key={block.id} opacity={progress}>
                  <rect
                    x={block.x}
                    y={block.y}
                    width={block.width}
                    height={block.height}
                    rx={16}
                    fill="#F0F9FF"
                    stroke={block.color}
                    strokeWidth={3}
                  />
                  {block.shape === "beaker" && (
                    <rect
                      x={block.x + 12}
                      y={block.y + block.height * 0.38}
                      width={block.width - 24}
                      height={block.height * 0.56}
                      rx={8}
                      fill="#BAE6FD"
                    />
                  )}
                  {block.shape === "molecule_grid" &&
                    [0, 1, 2].map((r) =>
                      [0, 1, 2].map((col) => (
                        <circle
                          key={`${r}-${col}`}
                          cx={block.x + 48 + col * 58}
                          cy={block.y + 48 + r * 48}
                          r={14}
                          fill={block.color}
                        />
                      )),
                    )}
                  {block.label && (
                    <text
                      x={block.x + block.width / 2}
                      y={block.y + block.height + 28}
                      textAnchor="middle"
                      fontSize={18}
                      fontWeight="600"
                      fill="#1E1650"
                    >
                      {block.label}
                    </text>
                  )}
                </g>
              );
            case "kanaRow":
              return (
                <g key={block.id} opacity={progress}>
                  {block.items.map((item, idx) => {
                    const cellW = 140;
                    const startX =
                      500 - (block.items.length * cellW) / 2 + idx * cellW;
                    return (
                      <g key={`${block.id}-${item}`}>
                        <rect
                          x={startX + 10}
                          y={210}
                          width={120}
                          height={150}
                          rx={24}
                          fill="#FFFFFF"
                          stroke={block.color}
                          strokeWidth={4}
                        />
                        <text
                          x={startX + 70}
                          y={305}
                          textAnchor="middle"
                          fontSize={64}
                          fontWeight="800"
                          fill="#1E293B"
                        >
                          {item}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            case "strokeOrder":
              return (
                <g key={block.id} opacity={progress}>
                  <rect
                    x={310}
                    y={155}
                    width={380}
                    height={260}
                    rx={28}
                    fill="#FFFFFF"
                    stroke={block.color}
                    strokeWidth={4}
                  />
                  <line
                    x1={500}
                    y1={155}
                    x2={500}
                    y2={415}
                    stroke="#CBD5E1"
                    strokeWidth={2}
                    strokeDasharray="8 8"
                  />
                  <line
                    x1={310}
                    y1={285}
                    x2={690}
                    y2={285}
                    stroke="#CBD5E1"
                    strokeWidth={2}
                    strokeDasharray="8 8"
                  />
                  <text
                    x={500}
                    y={330}
                    textAnchor="middle"
                    fontSize={140}
                    fontWeight="800"
                    fill="#0F172A"
                  >
                    {block.kana}
                  </text>
                  <text
                    x={500}
                    y={465}
                    textAnchor="middle"
                    fontSize={24}
                    fontWeight="700"
                    fill={block.color}
                  >
                    {`${block.romaji ? `${block.romaji} • ` : ""}${block.strokeCount} strokes${block.meaning ? ` • ${block.meaning}` : ""}`}
                  </text>
                </g>
              );
            case "fractionCircle": {
              const stepDeg = block.unequal ? 110 : 360 / block.parts;
              return (
                <g key={block.id} opacity={progress}>
                  {block.parts === 1 ? (
                    <circle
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
                        <path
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
                  {block.label && (
                    <text
                      x={block.cx}
                      y={block.cy + block.radius + 45}
                      textAnchor="middle"
                      fontSize={26}
                      fontWeight="700"
                      fill="#1E293B"
                    >
                      {block.label}
                    </text>
                  )}
                </g>
              );
            }
            case "fractionStrips":
              return (
                <g key={block.id} opacity={progress}>
                  {block.denominators.map((denom, rowIdx) => {
                    const y = 140 + rowIdx * 95;
                    const totalW = 720;
                    const segW = totalW / denom;
                    return (
                      <g key={`${block.id}-row-${denom}`}>
                        {Array.from({ length: denom }).map((_, colIdx) => (
                          <g key={`${block.id}-r${denom}-c${colIdx}`}>
                            <rect
                              x={140 + colIdx * segW}
                              y={y}
                              width={segW - 4}
                              height={64}
                              rx={12}
                              fill={colIdx === 0 ? "#F59E0B" : "#E0E7FF"}
                              stroke={block.color}
                              strokeWidth={3}
                            />
                            <text
                              x={140 + colIdx * segW + (segW - 4) / 2}
                              y={y + 40}
                              textAnchor="middle"
                              fontSize={24}
                              fontWeight="800"
                              fill={colIdx === 0 ? "#FFFFFF" : "#1E293B"}
                            >
                              {`1/${denom}`}
                            </text>
                          </g>
                        ))}
                      </g>
                    );
                  })}
                </g>
              );
          }
        })}
      </svg>
    </div>
  );
};
