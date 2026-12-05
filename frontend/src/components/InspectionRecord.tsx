import type { ChangeEvent, DragEvent, RefObject } from "react";
import { FileVideo, Upload } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { motionTokens } from "../lib/motion-tokens";
import type { AnalysisResponse } from "../types/pulseguard";
import { WaveformChart } from "./WaveformChart";

interface InspectionRecordProps {
  selectedFile: File | null;
  dragActive: boolean;
  analyzing: boolean;
  error: string | null;
  result: AnalysisResponse | null;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onDrop: (e: DragEvent<HTMLDivElement>) => void;
  onDragOver: (e: DragEvent<HTMLDivElement>) => void;
  onDragLeave: () => void;
  onAnalyze: () => void;
}

export function InspectionRecord({
  selectedFile,
  dragActive,
  analyzing,
  error,
  result,
  fileInputRef,
  onFileChange,
  onDrop,
  onDragOver,
  onDragLeave,
  onAnalyze,
}: InspectionRecordProps) {
  const reduce = useReducedMotion();

  const statusChipClass = !result
    ? "pg-chip pg-chip--warn"
    : result.label === "Likely Manipulated"
    ? "pg-chip pg-chip--bad"
    : result.label === "No Strong Manipulation Signal"
    ? "pg-chip pg-chip--green"
    : "pg-chip pg-chip--warn";

  const bpmText =
    result && result.physiology.median_bpm !== null && result.quality_weight >= 0.4
      ? `${Math.round(result.physiology.median_bpm)} BPM`
      : result
      ? "Unreliable"
      : "0.70–4.00 Hz";

  return (
    <div>
      <div className="pg-notebook-grid pg-workbench-mat">
        {/* Left: Waterproof Screening Notebook Card */}
        <div className="pg-entry-card pg-entry-card--full">
          <div className="pg-entry-head">
            <div className="pg-entry-head-meta">
              <span>● Screening clip</span>
              <span className="pg-mono">{result ? result.confidence : "MP4 / MOV / WebM"}</span>
            </div>
            <div className="pg-entry-figure">
              {result ? `${(result.score * 100).toFixed(1)}%` : selectedFile ? "Ready" : "08–30s"}
            </div>
          </div>

          <div className="pg-entry-cells">
            <div className="pg-entry-cell">
              <div className="pg-cell-label">Physiological POS</div>
              <div className="pg-cell-val pg-mono">{bpmText}</div>
            </div>
            <div className="pg-entry-cell">
              <div className="pg-cell-label">DeepFakesON-Phys</div>
              <div className="pg-cell-val pg-mono">
                {result ? `${(result.visual_score * 100).toFixed(1)}%` : "36×36 CAN"}
              </div>
            </div>
            <div className="pg-entry-cell">
              <div className="pg-cell-label">Quality gate</div>
              <div className="pg-cell-val pg-mono">
                {result ? `${(result.quality_weight * 100).toFixed(0)}% wt` : "≥ 0.40 wt"}
              </div>
            </div>
            <div className="pg-entry-cell">
              <div className="pg-cell-label">Face coverage</div>
              <div className="pg-cell-val pg-mono">
                {result ? `${result.physiology.face_coverage_pct ?? 0}%` : "≥ 70%"}
              </div>
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            className={`pg-dropzone ${dragActive ? "pg-dropzone--active" : ""}`}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            aria-label="Upload a face video for hybrid screening"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp4,.mov,.avi,.webm,.mkv"
              onChange={onFileChange}
              style={{ display: "none" }}
            />
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              {selectedFile ? (
                <FileVideo size={18} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
              )}
              <div>
                <div style={{ fontSize: "var(--text-sm)", fontWeight: 500 }}>
                  {selectedFile ? selectedFile.name : "Drop face video or click to browse"}
                </div>
                <div className="pg-mono" style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
                  {selectedFile
                    ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
                    : "Max 100 MB · up to 900 frames"}
                </div>
              </div>
            </div>
          </div>

          {error && (
            <p role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-xs)", paddingInline: "16px" }}>
              {error}
            </p>
          )}

          <div style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div className={statusChipClass} style={{ alignSelf: "flex-start" }}>
              {result ? result.label : "Awaiting clip upload"}
            </div>
            <button
              type="button"
              className="pg-btn pg-btn--primary"
              style={{ width: "100%" }}
              onClick={onAnalyze}
              disabled={analyzing || !selectedFile}
            >
              {analyzing ? "Running POS + DeepFakesON-Phys..." : "Save & run screening"}
            </button>
          </div>
        </div>

        {/* Right: Flat Letter-Folded Inspection Record Sheet */}
        <motion.div
          className="pg-sheet"
          initial={{ opacity: 0.9, y: reduce ? 0 : motionTokens.distance.xs }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
        >
          <div>
            <div className="pg-sheet-head">
              <div className="pg-sheet-title">Screening record</div>
              <div className="pg-sheet-sub pg-mono">
                {result
                  ? `${result.visual.model_id} · ${result.video.frames_processed} frames @ ${result.video.fps.toFixed(1)} fps`
                  : "PulseGuard hybrid specification · Guide v1.0"}
              </div>
            </div>

            {result ? (
              <>
                <p style={{ fontSize: "var(--text-sm)", marginBlock: "12px", color: "var(--color-ink)" }}>
                  {result.explanation}
                </p>

                <table className="pg-table">
                  <thead>
                    <tr>
                      <th>Channel / Metric</th>
                      <th>Measured</th>
                      <th>Gate / Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Combined fusion score</td>
                      <td className="pg-mono">{(result.score * 100).toFixed(1)}%</td>
                      <td>{result.confidence} confidence</td>
                    </tr>
                    <tr>
                      <td>Visual / CAN branch</td>
                      <td className="pg-mono">{(result.visual_score * 100).toFixed(1)}%</td>
                      <td>{result.visual.scores.length} samples</td>
                    </tr>
                    <tr>
                      <td>Cross-region coherence</td>
                      <td className="pg-mono">{result.physiology.mean_coherence.toFixed(2)}</td>
                      <td>Forehead &amp; cheeks</td>
                    </tr>
                    <tr>
                      <td>Mean spectral SNR</td>
                      <td className="pg-mono">{result.physiology.mean_snr_db.toFixed(1)} dB</td>
                      <td>Window σ {result.physiology.window_bpm_std.toFixed(1)} BPM</td>
                    </tr>
                    <tr>
                      <td>Sharpness / Face width</td>
                      <td className="pg-mono">
                        {result.quality.metrics.sharpness ?? "-"} / {result.quality.metrics.face_width ?? "-"} px
                      </td>
                      <td>Motion {result.quality.metrics.motion_index ?? "-"}</td>
                    </tr>
                  </tbody>
                </table>

                {result.quality.warnings.length > 0 && (
                  <div style={{ marginTop: "12px", fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
                    <strong>Quality warnings:</strong> {result.quality.warnings.join(" ")}
                  </div>
                )}
              </>
            ) : (
              <table className="pg-table" style={{ marginTop: "8px" }}>
                <thead>
                  <tr>
                    <th>Parameter</th>
                    <th>Limit / Value</th>
                    <th>Module</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={3} className="pg-table-section">
                      Video &amp; face extraction
                    </td>
                  </tr>
                  <tr>
                    <td>Supported containers</td>
                    <td className="pg-mono">MP4 MOV AVI WebM</td>
                    <td className="pg-mono">video_io.py</td>
                  </tr>
                  <tr>
                    <td>Duration &amp; size cap</td>
                    <td className="pg-mono">8–30s · ≤ 100 MB</td>
                    <td className="pg-mono">config.py</td>
                  </tr>
                  <tr>
                    <td colSpan={3} className="pg-table-section">
                      Physiological &amp; visual branches
                    </td>
                  </tr>
                  <tr>
                    <td>POS rPPG bandpass</td>
                    <td className="pg-mono">0.70–4.00 Hz</td>
                    <td className="pg-mono">rppg_pos.py</td>
                  </tr>
                  <tr>
                    <td>DeepFakesON-Phys CAN</td>
                    <td className="pg-mono">36×36 Raw + Diff</td>
                    <td className="pg-mono">deepfakes_on_phys.py</td>
                  </tr>
                  <tr>
                    <td colSpan={3} className="pg-table-section">
                      Quality gate &amp; fusion
                    </td>
                  </tr>
                  <tr>
                    <td>Uncertain fallback</td>
                    <td className="pg-mono">weight &lt; 0.20</td>
                    <td className="pg-mono">fusion.py</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingTop: "10px",
              borderTop: "2px solid var(--color-ink)",
              fontSize: "var(--text-xs)",
            }}
          >
            <span className={statusChipClass}>
              {result ? "Screening complete" : "Screening ready"}
            </span>
            <span className="pg-mono" style={{ color: "var(--color-muted)" }}>
              Temp files deleted on exit
            </span>
          </div>
        </motion.div>
      </div>

      {result && <WaveformChart waveforms={result.waveforms} visualScores={result.visual.scores} />}
    </div>
  );
}
