import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { motionTokens, springs } from "../lib/motion-tokens";

interface BranchSpec {
  id: "rppg" | "visual" | "quality";
  tab: string;
  title: string;
  summary: string;
  image: string;
  imageAlt: string;
  caption: string;
  metrics: Array<{ label: string; value: string }>;
}

const BRANCHES: BranchSpec[] = [
  {
    id: "rppg",
    tab: "Physiological rPPG",
    title: "Subtle cardiac colour modulation across tracked skin",
    summary:
      "PulseGuard tracks the prominent face and isolates forehead, left cheek, and right cheek polygons. Plane-Orthogonal-to-Skin (POS) projection and 0.70–4.00 Hz bandpass filtering recover pulse waveforms without assuming a fixed 30 FPS rate.",
    image: "/images/hero-portrait.jpg",
    imageAlt: "Studio portrait demonstrating facial skin regions used for remote photoplethysmography",
    caption: "Forehead and cheek ROI tracking isolates blood-volume pulse oscillations across consecutive frames.",
    metrics: [
      { label: "Bandpass window", value: "0.70 – 4.00 Hz (42 – 240 BPM)" },
      { label: "Projection method", value: "POS + 5s overlapping window stability" },
      { label: "Consistency signal", value: "Cross-region coherence & spectral SNR" },
    ],
  },
  {
    id: "visual",
    tab: "DeepFakesON-Phys",
    title: "Spatial-temporal Convolutional Attention Network",
    summary:
      "Integrated directly from BiDAlab/DeepFakesON-Phys, the visual-temporal adapter constructs 36×36 standardised appearance frames alongside inter-frame temporal difference tensors to detect synthesis and boundary artefacts.",
    image: "/images/optical-sensor.jpg",
    imageAlt: "Precision optical camera lens and prism sensor in low-key laboratory lighting",
    caption: "Temporal difference frames capture subtle frame-to-frame synthesis instabilities missed by single-frame detectors.",
    metrics: [
      { label: "Model architecture", value: "Convolutional Attention Network (CAN)" },
      { label: "Input representation", value: "36×36 RawFrames + DeepFrames difference" },
      { label: "Frame aggregation", value: "70% trimmed mean + 30% peak suspicious tail" },
    ],
  },
  {
    id: "quality",
    tab: "Quality gate",
    title: "Honest uncertainty when input signals degrade",
    summary:
      "Heavy video compression, camera shake, dim lighting, small faces (< 120 px), or clips shorter than 10 seconds overwhelm delicate physiological pulse traces. The quality gate attenuates rPPG weight so poor evidence returns Uncertain.",
    image: "/images/lab-workstation.jpg",
    imageAlt: "Calibrated dark video analysis workstation with prime lens and optical colour reference cards",
    caption: "Quality-gated screening refuses forced binary claims when sharpness, motion, or coverage falls below threshold.",
    metrics: [
      { label: "Sharpness floor", value: "Laplacian variance ≥ 150 (full weight)" },
      { label: "Face resolution", value: "≥ 120 px width & ≥ 80% frame coverage" },
      { label: "Uncertainty gate", value: "Quality weight < 0.20 forces Uncertain" },
    ],
  },
];

export function SignalExplorer() {
  const [activeId, setActiveId] = useState<BranchSpec["id"]>("rppg");
  const reduce = useReducedMotion();
  const active = BRANCHES.find((b) => b.id === activeId) ?? BRANCHES[0];

  return (
    <section id="architecture" className="pg-section">
      <div className="container">
        <div className="pg-section-head">
          <h2>Inside the hybrid screening architecture</h2>
          <p>
            Inspect each detection stage—from physiological skin-colour extraction to DeepFakesON-Phys inference and the
            quality gate.
          </p>
        </div>

        <div className="pg-tab-strip" role="tablist" aria-label="Detection branches">
          {BRANCHES.map((branch) => {
            const isActive = branch.id === activeId;
            return (
              <button
                key={branch.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`pg-tab-btn ${isActive ? "pg-tab-btn--active" : ""}`}
                onClick={() => setActiveId(branch.id)}
              >
                {isActive && (
                  <motion.span
                    layoutId="pg-explorer-tab"
                    className="pg-tab-indicator"
                    transition={reduce ? { duration: 0.1 } : springs.snappy}
                  />
                )}
                {branch.tab}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            className="pg-explorer-grid"
            initial={{ opacity: 0, y: reduce ? 0 : motionTokens.distance.sm }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduce ? 0 : -motionTokens.distance.xs }}
            transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
          >
            <div>
              <h3 style={{ fontWeight: 500, fontSize: "var(--text-title)", marginBottom: "12px" }}>{active.title}</h3>
              <p style={{ color: "var(--color-muted)", marginBottom: "24px", maxWidth: "52ch" }}>{active.summary}</p>

              <div className="pg-kv-list">
                {active.metrics.map((m) => (
                  <div className="pg-kv-row" key={m.label}>
                    <span className="pg-kv-label">{m.label}</span>
                    <span className="pg-kv-value">{m.value}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="pg-photo-frame">
                <img src={active.image} alt={active.imageAlt} loading="lazy" />
              </div>
              <p className="pg-photo-caption">{active.caption}</p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
