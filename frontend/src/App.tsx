import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { ChevronLeft, ChevronRight, Shield } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { InspectionRecord } from "./components/InspectionRecord";
import { LoginPage } from "./components/LoginPage";
import { Navbar } from "./components/Navbar";
import { SurveyCanvas } from "./components/SurveyCanvas";
import { useAuth } from "./contexts/AuthContext";
import { motionTokens, springs } from "./lib/motion-tokens";
import { supabase } from "./lib/supabase";
import type { AnalysisResponse } from "./types/pulseguard";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "";
const ALLOWED_EXT = [".mp4", ".mov", ".avi", ".webm", ".mkv"];
const MAX_MB = 100;

interface PinRecord {
  id: string;
  marker: string;
  title: string;
  timestamp: string;
  headlineFigure: string;
  unitLabel: string;
  cells: Array<{ label: string; value: string; mono?: boolean }>;
  badge: string;
  badgeTone: "green" | "warn";
}

const HERO_PINS: PinRecord[] = [
  {
    id: "rppg",
    marker: "●",
    title: "Forehead & Cheek POS",
    timestamp: "00:08 – 00:30",
    headlineFigure: "0.70–4.00",
    unitLabel: "Hz bandpass",
    cells: [
      { label: "Regions", value: "Forehead + cheeks" },
      { label: "Method", value: "POS + FFT SNR" },
      { label: "Coherence", value: "Cross-ROI", mono: true },
      { label: "Window", value: "5s overlap", mono: true },
    ],
    badge: "Physiological branch",
    badgeTone: "green",
  },
  {
    id: "visual",
    marker: "◆",
    title: "DeepFakesON-Phys CAN",
    timestamp: "36×36 tensor",
    headlineFigure: "Raw + Diff",
    unitLabel: "Spatial-temporal",
    cells: [
      { label: "Foundation", value: "BiDAlab / 2020" },
      { label: "Input", value: "36×36 face crop", mono: true },
      { label: "Temporal", value: "(Ct − Ct-1)/(Ct + Ct-1)", mono: true },
      { label: "Fusion", value: "Trimmed + top 20%" },
    ],
    badge: "Visual branch",
    badgeTone: "warn",
  },
  {
    id: "quality",
    marker: "▲",
    title: "Quality Gate",
    timestamp: "Pre-fusion",
    headlineFigure: "≥ 120 px",
    unitLabel: "Min face width",
    cells: [
      { label: "Sharpness", value: "Laplacian ≥ 150", mono: true },
      { label: "Coverage", value: "≥ 80% frames", mono: true },
      { label: "Motion", value: "≤ 0.02 index", mono: true },
      { label: "Fallback", value: "Uncertain (< 0.20)" },
    ],
    badge: "Honest uncertainty",
    badgeTone: "green",
  },
];

export default function App() {
  const { user, session, loading, isConfigured } = useAuth();
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== "undefined" ? window.location.pathname : "/"
  );
  const [pinIndex, setPinIndex] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = (path: string) => {
    if (path === currentPath) return;
    window.history.pushState({}, "", path);
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  useEffect(() => {
    if (!loading && user && currentPath === "/login") {
      navigate("/");
    }
  }, [loading, user, currentPath]);

  const activePin = HERO_PINS[pinIndex];

  const validateAndSelect = (file: File | undefined) => {
    setError(null);
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!ALLOWED_EXT.some((ext) => lower.endsWith(ext))) {
      setError("Unsupported format. Upload MP4, MOV, AVI, WebM, or MKV.");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`Video exceeds the ${MAX_MB} MB limit.`);
      return;
    }
    setSelectedFile(file);
    const target = document.getElementById("screening-record");
    if (target) target.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    validateAndSelect(e.target.files?.[0]);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    validateAndSelect(e.dataTransfer.files?.[0]);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) {
      fileInputRef.current?.click();
      return;
    }
    if (loading) {
      return;
    }
    if (isConfigured && !session) {
      navigate("/login");
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const headers: Record<string, string> = {};
      if (session?.access_token) {
        headers["Authorization"] = `Bearer ${session.access_token}`;
      }

      const response = await fetch(`${API_BASE}/api/analyze`, {
        method: "POST",
        headers,
        body: formData,
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.detail || `Analysis failed with status ${response.status}`);
      }

      const data = (await response.json()) as AnalysisResponse;
      setResult(data);

      if (supabase && user) {
        await supabase.from("screening_runs").insert({
          user_id: user.id,
          label: data.label,
          score: data.score,
          confidence: data.confidence,
          visual_score: data.visual_score,
          quality_weight: data.quality_weight,
          median_bpm: data.physiology.median_bpm,
          visual_model_id: data.visual.model_id,
          duration_seconds: data.video.duration,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze video.");
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <>
      <Navbar currentPath={currentPath} onNavigate={navigate} />

      {currentPath === "/login" ? (
        <LoginPage onNavigate={navigate} />
      ) : (
        <>
          <main id="top">
            {/* Furrow Map Hero */}
            <section className="pg-hero">
              <SurveyCanvas activePinId={activePin.id} />

              <div className="container pg-hero-grid">
                <motion.div
                  initial={{ opacity: 0.8, y: reduce ? 0 : motionTokens.distance.sm }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: motionTokens.duration.slow, ease: motionTokens.easing.smooth }}
                >
                  <h1>See what the eye misses.</h1>
                  <p className="pg-hero-lead">
                    Facial pulse consistency and DeepFakesON-Phys spatial-temporal evidence, logged per clip and gated
                    by signal quality.
                  </p>

                  <div className="pg-hero-actions">
                    <button
                      type="button"
                      className="pg-btn pg-btn--primary"
                      onClick={() => (selectedFile ? handleAnalyze() : fileInputRef.current?.click())}
                      disabled={analyzing}
                    >
                      {analyzing ? "Screening clip..." : selectedFile ? "Analyse selected clip" : "Analyse a video"}
                    </button>
                    <a href="#screening-record" className="pg-btn">
                      See the record
                    </a>
                  </div>

                  <div className="pg-hero-caption pg-mono">
                    {selectedFile
                      ? `Selected: ${selectedFile.name} (${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)`
                      : "MP4, MOV, AVI, WebM or MKV · Temporary files deleted after inference"}
                  </div>
                </motion.div>

                {/* Right: Pinned Detection Field & Open Waterproof Notebook Card */}
                <div className="pg-map-stage">
                  <div className="pg-map-pins" role="tablist" aria-label="Pipeline survey pins">
                    {HERO_PINS.map((pin, idx) => {
                      const isActive = idx === pinIndex;
                      return (
                        <button
                          key={pin.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          className={`pg-pin-btn ${isActive ? "pg-pin-btn--active" : ""}`}
                          onClick={() => setPinIndex(idx)}
                        >
                          <span className="pg-pin-dot" aria-hidden="true" />
                          <span>{pin.title}</span>
                        </button>
                      );
                    })}
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activePin.id}
                      className="pg-entry-card"
                      initial={{ opacity: 0, y: reduce ? 0 : motionTokens.distance.sm }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: reduce ? 0 : -motionTokens.distance.xs }}
                      transition={reduce ? { duration: 0.1 } : springs.snappy}
                    >
                      <div className="pg-entry-head">
                        <div className="pg-entry-head-meta">
                          <span>
                            {activePin.marker} {activePin.title}
                          </span>
                          <span className="pg-mono">{activePin.timestamp}</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
                          <span className="pg-entry-figure">{activePin.headlineFigure}</span>
                          <span style={{ fontSize: "var(--text-xs)", color: "var(--color-paper-3)" }}>
                            {activePin.unitLabel}
                          </span>
                        </div>
                      </div>

                      <div className="pg-notebook-grid">
                        <div className="pg-entry-cells">
                          {activePin.cells.map((cell) => (
                            <div className="pg-entry-cell" key={cell.label}>
                              <div className="pg-cell-label">{cell.label}</div>
                              <div className={`pg-cell-val ${cell.mono ? "pg-mono" : ""}`}>{cell.value}</div>
                            </div>
                          ))}
                        </div>

                        <div className="pg-entry-foot">
                          <button
                            type="button"
                            className="pg-btn pg-btn--compact"
                            aria-label="Previous pipeline pin"
                            onClick={() => setPinIndex((pinIndex - 1 + HERO_PINS.length) % HERO_PINS.length)}
                          >
                            <ChevronLeft size={15} strokeWidth={1.75} />
                          </button>

                          <span
                            className={`pg-chip ${activePin.badgeTone === "green" ? "pg-chip--green" : "pg-chip--warn"}`}
                          >
                            {activePin.badge}
                          </span>

                          <button
                            type="button"
                            className="pg-btn pg-btn--compact"
                            aria-label="Next pipeline pin"
                            onClick={() => setPinIndex((pinIndex + 1) % HERO_PINS.length)}
                          >
                            <ChevronRight size={15} strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </section>

            {/* Section 2: Ready when the clip arrives (Furrow Fieldbook Workbench + Sheet) */}
            <section id="screening-record" className="pg-section">
              <div className="container pg-split">
                <div>
                  <div className="pg-section-head">
                    <h2>Ready when the clip arrives</h2>
                    <p>
                      The three signals PulseGuard logs per clip, fused only when facial tracking and sharpness stay in
                      range.
                    </p>
                  </div>

                  <ul className="pg-ruled">
                    <li className="pg-ruled-item">
                      <button type="button" className="pg-ruled-btn" onClick={() => setPinIndex(0)}>
                        <div className="pg-ruled-title">
                          <span aria-hidden="true">●</span>
                          <span>Physiological rPPG</span>
                        </div>
                        <p className="pg-ruled-desc">
                          Forehead and cheek POS waveforms filtered 0.70–4.00 Hz, with cross-region coherence and
                          spectral SNR.
                        </p>
                      </button>
                    </li>
                    <li className="pg-ruled-item">
                      <button type="button" className="pg-ruled-btn" onClick={() => setPinIndex(1)}>
                        <div className="pg-ruled-title">
                          <span aria-hidden="true">◆</span>
                          <span>DeepFakesON-Phys CAN</span>
                        </div>
                        <p className="pg-ruled-desc">
                          Convolutional Attention Network combining 36×36 normalised appearance frames and temporal frame
                          differences.
                        </p>
                      </button>
                    </li>
                    <li className="pg-ruled-item">
                      <button type="button" className="pg-ruled-btn" onClick={() => setPinIndex(2)}>
                        <div className="pg-ruled-title">
                          <span aria-hidden="true">▲</span>
                          <span>Quality gate &amp; fusion</span>
                        </div>
                        <p className="pg-ruled-desc">
                          Attenuates pulse weight under blur, motion, or small faces (&lt; 120 px) and returns Uncertain
                          rather than forcing a claim.
                        </p>
                      </button>
                    </li>
                  </ul>
                </div>

                <InspectionRecord
                  selectedFile={selectedFile}
                  dragActive={dragActive}
                  analyzing={analyzing}
                  error={error}
                  result={result}
                  fileInputRef={fileInputRef}
                  onFileChange={handleFileChange}
                  onDrop={handleDrop}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onAnalyze={handleAnalyze}
                />
              </div>
            </section>

            {/* Section 3: Real-life Capture Conditions & PDF Evaluation Protocol */}
            <section id="field-conditions" className="pg-section">
              <div className="container">
                <div className="pg-section-head">
                  <h2>Recording conditions in plain daylight</h2>
                  <p>
                    Physiological pulse extraction is fragile under compression and motion. Controlled real clips come
                    first, validated against reference oximetry before any deepfake screening claim.
                  </p>
                </div>

                <div className="pg-photo-grid">
                  <div className="pg-photo-card">
                    <figure>
                      <div className="pg-photo-frame">
                        <img
                          src="/images/natural-rppg-subject.jpg"
                          alt="Front-facing subject seated in even window daylight showing clear forehead and cheek skin"
                          loading="lazy"
                        />
                      </div>
                      <figcaption className="pg-photo-caption">
                        <strong style={{ color: "var(--color-ink)", fontWeight: 500 }}>Recommended input clip:</strong>{" "}
                        one prominent front-facing subject, 10–30 seconds, steady camera, even daylight, minimal
                        re-encoding.
                      </figcaption>
                    </figure>
                  </div>

                  <div className="pg-photo-card">
                    <figure>
                      <div className="pg-photo-frame">
                        <img
                          src="/images/natural-lab-bench.jpg"
                          alt="Daylight evaluation desk with calibrated display, open field notebook, colour reference chart, and camera tripod"
                          loading="lazy"
                        />
                      </div>
                      <figcaption className="pg-photo-caption">
                        <strong style={{ color: "var(--color-ink)", fontWeight: 500 }}>
                          Physiological validation:
                        </strong>{" "}
                        benchmark POS and CHROM heart-rate MAE, RMSE, and SNR on UBFC-rPPG and PURE via rPPG-Toolbox.
                      </figcaption>
                    </figure>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 4: PDF Evaluation & Required Ablations + Boundaries */}
            <section id="evaluation" className="pg-section">
              <div className="container pg-split">
                <div>
                  <div className="pg-section-head">
                    <h2>Leakage-safe evaluation &amp; ablations</h2>
                    <p>
                      DeepFakesON-Phys reported &gt;98% AUC on Celeb-DF and DFDC, but those scores are not
                      PulseGuard&apos;s accuracy until subject- and source-separated evaluation completes.
                    </p>
                  </div>
                </div>

                <div className="pg-sheet">
                  <div className="pg-sheet-head">
                    <div className="pg-sheet-title">Required ablation matrix (Build Guide § 20.3)</div>
                    <div className="pg-sheet-sub pg-mono">Subject-separated &amp; cross-dataset splits</div>
                  </div>
                  <table className="pg-table">
                    <thead>
                      <tr>
                        <th>Experiment</th>
                        <th>Purpose</th>
                        <th>Leakage control</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Visual only</td>
                        <td>Baseline spatial-temporal detector</td>
                        <td>Identity split</td>
                      </tr>
                      <tr>
                        <td>rPPG only</td>
                        <td>Measures physiological contribution</td>
                        <td>Codec equalised</td>
                      </tr>
                      <tr>
                        <td>Visual + rPPG</td>
                        <td>Tests whether fusion improves ROC-AUC</td>
                        <td>Source paired</td>
                      </tr>
                      <tr>
                        <td>Visual + rPPG (no gate)</td>
                        <td>Measures quality gate value on blur/motion</td>
                        <td>Cross-dataset</td>
                      </tr>
                      <tr>
                        <td>Visual + quality gate</td>
                        <td>Verifies gains are not from quality alone</td>
                        <td>No filename leaks</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <section id="boundaries" className="pg-section">
              <div className="container pg-split">
                <div className="pg-section-head">
                  <h2>What PulseGuard must not claim</h2>
                  <p>
                    Outputs are screening results, never forensic proof, legal evidence, identity authentication, or
                    medical advice.
                  </p>
                </div>

                <div className="pg-sheet">
                  <div className="pg-sheet-head">
                    <div className="pg-sheet-title">Safety, privacy &amp; honest limits (§ 1.2 &amp; § 21)</div>
                    <div className="pg-sheet-sub" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <Shield size={13} strokeWidth={1.75} aria-hidden="true" />
                      <span>Supabase Google Auth + Postgres Row Level Security</span>
                    </div>
                  </div>
                  <table className="pg-table">
                    <tbody>
                      <tr>
                        <td className="pg-table-section">Low manipulation score</td>
                        <td>Never proves a clip is authentic; modern generators can preserve pulse cues.</td>
                      </tr>
                      <tr>
                        <td className="pg-table-section">Missing pulse signal</td>
                        <td>Never proves a clip is fake; compression, motion, and lighting mask rPPG.</td>
                      </tr>
                      <tr>
                        <td className="pg-table-section">Confidence level</td>
                        <td>Not a calibrated probability until post-hoc calibration on out-of-fold splits.</td>
                      </tr>
                      <tr>
                        <td className="pg-table-section">Temporary uploads</td>
                        <td>Written to a random temporary path and deleted in a server finally block.</td>
                      </tr>
                      <tr>
                        <td className="pg-table-section">Biometric data</td>
                        <td>No video frames or facial embeddings are logged or persisted in Supabase.</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </main>

          <footer className="pg-footer">
            <div className="container">
              <div className="pg-footer-statement">
                Two detection channels. Quality-aware scoring. An honest uncertainty result.
              </div>
              <div className="pg-footer-meta">
                <span>
                  PulseGuard Research MVP · Built on BiDAlab/DeepFakesON-Phys (Hernandez-Ortega et al., 2020),
                  rPPG-Toolbox, and POS (Wang et al., 2017)
                </span>
                <span className="pg-mono">Screening result only — not forensic or medical proof</span>
              </div>
            </div>
          </footer>
        </>
      )}
    </>
  );
}
