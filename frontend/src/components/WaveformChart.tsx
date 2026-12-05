import { motion, useReducedMotion } from "motion/react";
import { motionTokens } from "../lib/motion-tokens";

interface WaveformChartProps {
  waveforms: Record<string, number[]>;
  visualScores: number[];
}

const TRACE_COLORS: Record<string, string> = {
  forehead: "var(--color-green)",
  left_cheek: "var(--color-accent)",
  right_cheek: "var(--color-water)",
};

function buildPolyline(values: number[], width: number, height: number, minVal: number, maxVal: number): string {
  if (values.length < 2) return "";
  const span = Math.max(maxVal - minVal, 1e-6);
  const stepX = width / (values.length - 1);
  return values
    .map((v, i) => {
      const x = (i * stepX).toFixed(1);
      const y = (height - ((v - minVal) / span) * (height - 16) - 8).toFixed(1);
      return `${x},${y}`;
    })
    .join(" ");
}

export function WaveformChart({ waveforms, visualScores }: WaveformChartProps) {
  const width = 560;
  const height = 140;
  const reduce = useReducedMotion();
  const entries = Object.entries(waveforms).filter(([, vals]) => vals.length > 1);

  return (
    <div className="pg-charts-row">
      <div className="pg-sheet">
        <div className="pg-sheet-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span className="pg-sheet-title" style={{ fontSize: "var(--text-md)" }}>
            Facial rPPG pulse traces
          </span>
          <div style={{ display: "flex", gap: "12px", fontSize: "var(--text-xs)" }}>
            {entries.map(([name]) => (
              <span key={name} style={{ color: TRACE_COLORS[name] ?? "var(--color-ink)", fontWeight: 500 }}>
                {name.replace("_", " ")}
              </span>
            ))}
          </div>
        </div>

        {entries.length > 0 ? (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            style={{ width: "100%", height: "140px", display: "block" }}
            role="img"
            aria-label="Normalized rPPG pulse waveforms across facial regions"
          >
            <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="var(--color-rule)" strokeWidth="1" />
            {entries.map(([name, vals], idx) => {
              const sampled = vals.length > 220 ? vals.filter((_, i) => i % Math.ceil(vals.length / 220) === 0) : vals;
              const minV = Math.min(...sampled);
              const maxV = Math.max(...sampled);
              return (
                <motion.polyline
                  key={name}
                  fill="none"
                  stroke={TRACE_COLORS[name] ?? "var(--color-ink)"}
                  strokeWidth="1.8"
                  points={buildPolyline(sampled, width, height, minV, maxV)}
                  initial={{ pathLength: reduce ? 1 : 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{
                    duration: reduce ? 0.1 : motionTokens.duration.crawl,
                    delay: idx * 0.08,
                    ease: motionTokens.easing.smooth,
                  }}
                />
              );
            })}
          </svg>
        ) : (
          <p className="pg-sheet-sub">No reliable pulse trace could be extracted from tracked skin regions.</p>
        )}
      </div>

      <div className="pg-sheet">
        <div className="pg-sheet-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span className="pg-sheet-title" style={{ fontSize: "var(--text-md)" }}>
            DeepFakesON-Phys frame scores
          </span>
          <span className="pg-sheet-sub pg-mono">0.0 genuine – 1.0 flagged</span>
        </div>

        {visualScores.length > 0 ? (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            style={{ width: "100%", height: "140px", display: "block" }}
            role="img"
            aria-label="Per-frame visual manipulation scores"
          >
            <line
              x1="0"
              y1={height / 2}
              x2={width}
              y2={height / 2}
              stroke="var(--color-muted)"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            <motion.polyline
              fill="none"
              stroke="var(--color-error)"
              strokeWidth="2"
              points={buildPolyline(visualScores, width, height, 0, 1)}
              initial={{ pathLength: reduce ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduce ? 0.1 : motionTokens.duration.slow, ease: motionTokens.easing.smooth }}
            />
          </svg>
        ) : (
          <p className="pg-sheet-sub">No sampled frame scores available.</p>
        )}
      </div>
    </div>
  );
}
