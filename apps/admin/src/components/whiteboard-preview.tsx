import { type WhiteboardBlock, getBlockProgress } from "@bujila/shared";
import type React from "react";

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
          }
        })}
      </svg>
    </div>
  );
};
