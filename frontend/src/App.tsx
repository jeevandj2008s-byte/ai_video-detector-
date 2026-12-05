import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Activity, FileVideo, LogOut, Shield, Upload, UserCheck } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { AuthPanel } from "./components/AuthPanel";
import { ResultDashboard } from "./components/ResultDashboard";
import { SignalExplorer } from "./components/SignalExplorer";
import { useAuth } from "./contexts/AuthContext";
import { motionTokens } from "./lib/motion-tokens";
import { supabase } from "./lib/supabase";
import type { AnalysisResponse } from "./types/pulseguard";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "";
const ALLOWED_EXT = [".mp4", ".mov", ".avi", ".webm", ".mkv"];
const MAX_MB = 100;

export default function App() {
  const { user, session, isConfigured, signOut } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const reduce = useReducedMotion();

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
      setError("Select a face video before starting analysis.");
      return;
    }
    if (isConfigured && !session) {
      setAuthOpen(true);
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
      <header className="pg-nav">
        <div className="container pg-nav-inner">
          <a href="#top" className="pg-wordmark">
            <Activity size={18} strokeWidth={1.5} color="var(--color-accent)" aria-hidden="true" />
            <span>PulseGuard</span>
          </a>

          <nav className="pg-nav-links" aria-label="Primary navigation">
            <a href="#architecture" className="pg-nav-link">
              Architecture
            </a>
            <a href="#how-it-works" className="pg-nav-link">
              Method
            </a>
            <a href="#privacy" className="pg-nav-link">
              Privacy &amp; limits
            </a>
            {user ? (
              <div style={{ display: "inline-flex", alignItems: "center", gap: "12px" }}>
                <span
                  style={{
                    fontSize: "var(--text-sm)",
                    color: "var(--color-ink-2)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <UserCheck size={15} strokeWidth={1.5} aria-hidden="true" />
                  {user.email ?? "Signed in"}
                </span>
                <button type="button" className="pg-btn pg-btn--secondary" onClick={signOut}>
                  <LogOut size={15} strokeWidth={1.5} aria-hidden="true" />
                  Sign out
                </button>
              </div>
            ) : (
              <button type="button" className="pg-btn pg-btn--secondary" onClick={() => setAuthOpen(true)}>
                Sign in
              </button>
            )}
          </nav>
        </div>
      </header>

      <main id="top">
        <section className="pg-hero">
          <div className="container pg-hero-grid">
            <motion.div
              initial={{ opacity: 0.7, y: reduce ? 0 : motionTokens.distance.sm }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: motionTokens.duration.slow, ease: motionTokens.easing.smooth }}
            >
              <h1>See what the eye misses.</h1>
              <p className="pg-hero-lead">
                Screen face videos using physiological pulse consistency and DeepFakesON-Phys visual evidence. When
                signal quality drops, PulseGuard says so.
              </p>

              <div className="pg-actions">
                <button
                  type="button"
                  className="pg-btn pg-btn--primary"
                  onClick={handleAnalyze}
                  disabled={analyzing || !selectedFile}
                >
                  {analyzing ? "Analysing clip..." : "Analyse a video"}
                </button>
                <button
                  type="button"
                  className="pg-btn pg-btn--secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose file
                </button>
              </div>

              <div className="pg-workbench">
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
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={handleDrop}
                  aria-label="Upload a face video for hybrid screening"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".mp4,.mov,.avi,.webm,.mkv"
                    onChange={handleFileChange}
                    style={{ display: "none" }}
                  />

                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    {selectedFile ? (
                      <FileVideo size={22} strokeWidth={1.5} color="var(--color-accent)" aria-hidden="true" />
                    ) : (
                      <Upload size={22} strokeWidth={1.5} color="var(--color-muted)" aria-hidden="true" />
                    )}
                    <div>
                      <div style={{ fontWeight: 500 }}>
                        {selectedFile ? selectedFile.name : "Drop a face video or browse"}
                      </div>
                      <div style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
                        {selectedFile
                          ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · ready for screening`
                          : "MP4, MOV, AVI, WebM or MKV · 8 to 30 seconds · max 100 MB"}
                      </div>
                    </div>
                  </div>

                  <div className="pg-meta-row">
                    <span>Physiological: POS rPPG</span>
                    <span>Visual: DeepFakesON-Phys</span>
                  </div>
                </div>

                {error && (
                  <p role="alert" style={{ color: "var(--color-signal-manipulated)", fontSize: "var(--text-sm)", marginTop: "10px" }}>
                    {error}
                  </p>
                )}
              </div>
            </motion.div>

            <div className="pg-scan-stage">
              <div className="pg-scan-viewport">
                <img
                  src="/images/hero-portrait.jpg"
                  alt="Studio portrait illustrating forehead and cheek physiological rPPG tracking regions"
                  fetchPriority="high"
                />

                {!reduce && (
                  <motion.div
                    className="pg-scan-line"
                    aria-hidden="true"
                    initial={{ y: 20 }}
                    animate={{ y: [20, 320, 20] }}
                    transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}

                <motion.div
                  className="pg-roi-reticle"
                  aria-hidden="true"
                  style={{ top: "17%", left: "58%" }}
                  animate={reduce ? undefined : { opacity: [0.65, 1, 0.65] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                >
                  Forehead ROI
                </motion.div>

                <motion.div
                  className="pg-roi-reticle"
                  aria-hidden="true"
                  style={{ top: "48%", left: "59%" }}
                  animate={reduce ? undefined : { opacity: [0.6, 1, 0.6] }}
                  transition={{ duration: 2.8, delay: 0.7, repeat: Infinity, ease: "easeInOut" }}
                >
                  Cheek ROI
                </motion.div>
              </div>

              <div className="pg-scan-readout">
                <div style={{ fontSize: "var(--text-sm)", color: "var(--color-ink)", fontWeight: 500, marginBottom: "8px" }}>
                  Dual-channel telemetry
                </div>
                <div className="pg-kv-list">
                  <div className="pg-kv-row">
                    <span className="pg-kv-label">Bandpass spectrum</span>
                    <span className="pg-kv-value">0.70 – 4.00 Hz</span>
                  </div>
                  <div className="pg-kv-row" style={{ borderBottom: "none", paddingBottom: 0 }}>
                    <span className="pg-kv-label">CNN frame tensor</span>
                    <span className="pg-kv-value">36 × 36 Raw + Diff</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {result && <ResultDashboard result={result} />}

        <SignalExplorer />

        <section id="how-it-works" className="pg-section">
          <div className="container">
            <div className="pg-section-head">
              <h2>Three-stage screening pipeline</h2>
              <p>
                Every uploaded clip moves through frame-rate accurate decoding, dual-branch scoring, and quality-aware
                fusion.
              </p>
            </div>

            <motion.ol
              className="pg-steps"
              initial={{ opacity: 0.9, y: reduce ? 0 : motionTokens.distance.sm }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
            >
              <li className="pg-step-item">
                <div className="pg-step-num">01</div>
                <h3>Track facial skin regions</h3>
                <p>
                  Reads the video&apos;s true frame rate up to 30 seconds and extracts forehead and cheek RGB traces from
                  the prominent face.
                </p>
              </li>
              <li className="pg-step-item">
                <div className="pg-step-num">02</div>
                <h3>Measure pulse &amp; spatial cues</h3>
                <p>
                  Computes Plane-Orthogonal-to-Skin (POS) waveforms alongside DeepFakesON-Phys spatial-temporal
                  manipulation scores.
                </p>
              </li>
              <li className="pg-step-item">
                <div className="pg-step-num">03</div>
                <h3>Report honest uncertainty</h3>
                <p>
                  Returns Likely Manipulated, No Strong Manipulation Signal, or Uncertain when blur, motion, or short
                  duration degrades evidence.
                </p>
              </li>
            </motion.ol>
          </div>
        </section>

        <section id="privacy" className="pg-section">
          <div className="container">
            <div className="pg-section-head">
              <h2>Privacy and screening boundaries</h2>
              <p>
                PulseGuard is an experimental screening system. It must not be treated as forensic proof, legal
                verification, or medical advice.
              </p>
            </div>

            <div className="pg-kv-list">
              <div className="pg-kv-row">
                <span className="pg-kv-label">Temporary upload handling</span>
                <span className="pg-kv-value">Deleted immediately in a server finally block after inference</span>
              </div>
              <div className="pg-kv-row">
                <span className="pg-kv-label">Biometric storage</span>
                <span className="pg-kv-value">No raw frames or facial embeddings are ever persisted</span>
              </div>
              <div className="pg-kv-row">
                <span className="pg-kv-label">Authentic-proof boundary</span>
                <span className="pg-kv-value">
                  A low score does not prove authenticity; a missing pulse does not prove fakery
                </span>
              </div>
              <div className="pg-kv-row">
                <span className="pg-kv-label">Authentication</span>
                <span className="pg-kv-value">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <Shield size={14} strokeWidth={1.5} aria-hidden="true" />
                    Supabase Auth + Postgres Row Level Security
                  </span>
                </span>
              </div>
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
            <span>PulseGuard · Research MVP built on BiDAlab/DeepFakesON-Phys &amp; POS rPPG</span>
            <span>Not for forensic, legal, or medical diagnostic use.</span>
          </div>
        </div>
      </footer>

      <AuthPanel open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  );
}
