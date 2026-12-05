import { motion, useReducedMotion } from "motion/react";
import { motionTokens } from "../lib/motion-tokens";

interface WaveformChartProps {
  waveforms: Record<string, number[]>;
  visualScores: number[];
}

const TRACE_COLORS: Record<string, string> = {
  forehead: "var(--color-signal-pulse)",
  left_cheek: "var(--color-accent)",
  right_cheek: "var(--color-ink-2)",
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
  const width = 640;
  const height = 160;
  const reduce = useReducedMotion();

  const entries = Object.entries(waveforms).filter(([, vals]) => vals.length > 1);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      <div className="pg-well">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "12px" }}>
          <h3 style={{ margin: 0, fontWeight: 500, fontSize: "var(--text-md)" }}>Facial rPPG pulse traces</h3>
          <div style={{ display: "flex", gap: "16px", fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
            {entries.map(([name]) => (
              <span key={name} style={{ color: TRACE_COLORS[name] ?? "var(--color-ink)" }}>
                {name.replace("_", " ")}
              </span>
            ))}
          </div>
        </div>

        {entries.length > 0 ? (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            style={{ width: "100%", height: "160px", display: "block" }}
            role="img"
            aria-label="Normalized rPPG pulse waveforms across facial regions"
          >
            <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="var(--color-rule)" strokeWidth="1" />
            {entries.map(([name, vals], idx) => {
              const sampled = vals.length > 240 ? vals.filter((_, i) => i % Math.ceil(vals.length / 240) === 0) : vals;
              const minV = Math.min(...sampled);
              const maxV = Math.max(...sampled);
              return (
                <motion.polyline
                  key={name}
                  fill="none"
                  stroke={TRACE_COLORS[name] ?? "var(--color-ink)"}
                  strokeWidth="1.75"
                  points={buildPolyline(sampled, width, height, minV, maxV)}
                  initial={{ pathLength: reduce ? 1 : 0, opacity: reduce ? 1 : 0.4 }}
                  animate={{ pathLength: 1, opacity: 1 }}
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
          <p style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)" }}>
            No reliable pulse trace could be extracted from tracked skin regions.
          </p>
        )}
      </div>

      <div className="pg-well">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "12px" }}>
          <h3 style={{ margin: 0, fontWeight: 500, fontSize: "var(--text-md)" }}>Visual &amp; DeepFakesON-Phys frame scores</h3>
          <span style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>0.0 genuine — 1.0 manipulated</span>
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
              stroke="var(--color-rule-2)"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            <motion.polyline
              fill="none"
              stroke="var(--color-signal-manipulated)"
              strokeWidth="1.9"
              points={buildPolyline(visualScores, width, height, 0, 1)}
              initial={{ pathLength: reduce ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduce ? 0.1 : motionTokens.duration.slow, ease: motionTokens.easing.smooth }}
            />
          </svg>
        ) : (
          <p style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)" }}>No sampled frame scores available.</p>
        )}
      </div>
    </div>
  );
}
