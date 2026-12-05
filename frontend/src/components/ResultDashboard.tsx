import { AlertTriangle, ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { motionTokens } from "../lib/motion-tokens";
import type { AnalysisResponse } from "../types/pulseguard";
import { WaveformChart } from "./WaveformChart";

interface ResultDashboardProps {
  result: AnalysisResponse;
}

export function ResultDashboard({ result }: ResultDashboardProps) {
  const reduce = useReducedMotion();
  const scorePct = (result.score * 100).toFixed(1);
  const visualPct = (result.visual_score * 100).toFixed(1);
  const qualityPct = (result.quality_weight * 100).toFixed(1);
  const bpmReliable = result.physiology.median_bpm !== null && result.quality_weight >= 0.4;

  const verdictColor =
    result.label === "Likely Manipulated"
      ? "var(--color-signal-manipulated)"
      : result.label === "No Strong Manipulation Signal"
      ? "var(--color-signal-pulse)"
      : "var(--color-signal-warn)";

  const VerdictIcon =
    result.label === "Likely Manipulated"
      ? ShieldAlert
      : result.label === "No Strong Manipulation Signal"
      ? ShieldCheck
      : ShieldQuestion;

  return (
    <motion.section
      id="results"
      className="pg-section pg-section--band"
      initial={{ opacity: 0, y: reduce ? 0 : motionTokens.distance.md }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
    >
      <div className="container">
        <div className="pg-section-head">
          <h2>Screening assessment</h2>
          <p>{result.explanation}</p>
        </div>

        <div className="pg-results-grid">
          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            <div className="pg-well pg-well--raised">
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px", color: verdictColor }}>
                <VerdictIcon size={20} strokeWidth={1.5} aria-hidden="true" />
                <span style={{ fontWeight: 500, fontSize: "var(--text-md)" }}>{result.label}</span>
              </div>

              <div className="pg-fig" style={{ color: verdictColor }}>
                {scorePct}%
              </div>
              <div style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", marginTop: "6px" }}>
                Combined manipulation score · Confidence: {result.confidence}
              </div>

              <div className="pg-meter" aria-hidden="true">
                <motion.span
                  className="pg-meter-fill"
                  style={{ background: verdictColor }}
                  initial={{ scaleX: reduce ? result.score : 0 }}
                  animate={{ scaleX: Math.min(1, Math.max(0.02, result.score)) }}
                  transition={{ duration: motionTokens.duration.slow, ease: motionTokens.easing.smooth }}
                />
              </div>

              <div className="pg-kv-list" style={{ marginTop: "20px" }}>
                <div className="pg-kv-row">
                  <span className="pg-kv-label">Visual branch ({result.visual.model_id})</span>
                  <span className="pg-kv-value">{visualPct}%</span>
                </div>
                <div className="pg-kv-row">
                  <span className="pg-kv-label">rPPG quality gate weight</span>
                  <span className="pg-kv-value">{qualityPct}%</span>
                </div>
                <div className="pg-kv-row">
                  <span className="pg-kv-label">Estimated heart rate</span>
                  <span className="pg-kv-value">
                    {bpmReliable ? `${Math.round(result.physiology.median_bpm!)} BPM` : "Unreliable"}
                  </span>
                </div>
                <div className="pg-kv-row">
                  <span className="pg-kv-label">Cross-region coherence</span>
                  <span className="pg-kv-value">{result.physiology.mean_coherence.toFixed(2)}</span>
                </div>
                <div className="pg-kv-row">
                  <span className="pg-kv-label">Mean spectral SNR</span>
                  <span className="pg-kv-value">{result.physiology.mean_snr_db.toFixed(1)} dB</span>
                </div>
                <div className="pg-kv-row">
                  <span className="pg-kv-label">Face coverage / FPS</span>
                  <span className="pg-kv-value">
                    {result.physiology.face_coverage_pct ?? 0}% · {result.video.fps.toFixed(1)} fps
                  </span>
                </div>
              </div>
            </div>

            {result.quality.warnings.length > 0 && (
              <div className="pg-well" style={{ borderLeft: "2px solid var(--color-signal-warn)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--color-signal-warn)", marginBottom: "8px" }}>
                  <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span style={{ fontWeight: 500, fontSize: "var(--text-sm)" }}>Video quality warnings</span>
                </div>
                <ul style={{ margin: 0, paddingLeft: "18px", color: "var(--color-muted)", fontSize: "var(--text-sm)" }}>
                  {result.quality.warnings.map((w) => (
                    <li key={w} style={{ marginBottom: "4px" }}>
                      {w}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>{result.disclaimer}</p>
          </div>

          <WaveformChart waveforms={result.waveforms} visualScores={result.visual.scores} />
        </div>
      </div>
    </motion.section>
  );
}
