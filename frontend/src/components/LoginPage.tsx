import { useState } from "react";
import { Activity, ArrowLeft } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useAuth } from "../contexts/AuthContext";
import { motionTokens } from "../lib/motion-tokens";
import { SurveyCanvas } from "./SurveyCanvas";

interface LoginPageProps {
  onNavigate: (path: string) => void;
}

const BENEFITS = [
  {
    marker: "●",
    title: "Upload once, review calmly",
    detail: "Drop a short video and read a clear screening summary without guesswork.",
  },
  {
    marker: "◆",
    title: "Honest when footage is unclear",
    detail: "Blurry, shaky, or poorly lit clips are marked Uncertain instead of forcing an answer.",
  },
  {
    marker: "▲",
    title: "Nothing kept after screening",
    detail: "Your temporary video file is deleted immediately once your check finishes.",
  },
  {
    marker: "■",
    title: "One tidy screening record",
    detail: "Keep a simple history of past checks whenever you need to look back.",
  },
];

function GoogleEmblem() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45c-.28 1.49-1.12 2.75-2.39 3.6v2.99h3.87c2.26-2.08 3.56-5.15 3.56-8.62Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-2.99c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.3A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.3V6.61H1.28A12 12 0 0 0 0 12c0 1.93.46 3.76 1.28 5.39l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.09C6.23 6.86 8.88 4.75 12 4.75Z"
      />
    </svg>
  );
}

export function LoginPage({ onNavigate }: LoginPageProps) {
  const { isConfigured, signInWithGoogle } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reduce = useReducedMotion();

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    const res = await signInWithGoogle();
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    }
  };

  return (
    <main className="pg-login-page">
      <SurveyCanvas activePinId="rppg" />

      <div className="container pg-login-grid">
        {/* Left Column: Product storytelling & relief-focused reminder */}
        <motion.div
          className="pg-login-story"
          initial={{ opacity: 0.75, y: reduce ? 0 : motionTokens.distance.md }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: motionTokens.duration.slow, ease: motionTokens.easing.smooth }}
        >
          <span className="pg-chip pg-chip--green" style={{ marginBottom: "16px" }}>
            Screening workspace
          </span>

          <h1 className="pg-login-heading">Check a video without second-guessing.</h1>

          <p className="pg-login-lead">
            PulseGuard gives you a calm, honest look at face videos—so you know when a clip looks ordinary, when
            something seems off, and when the footage is too unclear to judge.
          </p>

          <ul className="pg-ruled pg-login-benefits">
            {BENEFITS.map((item) => (
              <li className="pg-ruled-item" key={item.title}>
                <div className="pg-ruled-title" style={{ fontSize: "var(--text-md)" }}>
                  <span aria-hidden="true">{item.marker}</span>
                  <span>{item.title}</span>
                </div>
                <p className="pg-ruled-desc">{item.detail}</p>
              </li>
            ))}
          </ul>

          <p className="pg-login-vision">
            Built for clarity and restraint—calm screening guidance without overclaiming.
          </p>
        </motion.div>

        {/* Right Column: Minimal, vertically centered Google-only authentication card */}
        <motion.div
          className="pg-login-card-wrap"
          initial={{ opacity: 0.75, y: reduce ? 0 : motionTokens.distance.md }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: motionTokens.duration.slow,
            delay: reduce ? 0 : 0.08,
            ease: motionTokens.easing.smooth,
          }}
        >
          <div className="pg-entry-card pg-entry-card--full pg-login-card">
            <div className="pg-entry-head">
              <div className="pg-login-brand">
                <Activity size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>PulseGuard</span>
              </div>
              <h2 className="pg-login-card-title">Welcome back</h2>
              <p className="pg-login-card-sub">Sign in with Google to open your screening workspace.</p>
            </div>

            <div className="pg-notebook-grid pg-login-card-body">
              {!isConfigured && (
                <div className="pg-chip pg-chip--warn" style={{ marginBottom: "16px", display: "block" }}>
                  Supabase credentials are not configured in <code>frontend/.env.local</code> yet. Add{" "}
                  <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to enable Google Sign-In.
                </div>
              )}

              <button
                type="button"
                className="pg-btn pg-btn--google"
                onClick={handleGoogleSignIn}
                disabled={submitting}
              >
                <GoogleEmblem />
                <span>{submitting ? "Connecting to Google..." : "Continue with Google"}</span>
              </button>

              {error && (
                <p role="alert" className="pg-login-error">
                  {error}
                </p>
              )}

              <p className="pg-login-legal">
                By continuing, you agree to the Terms and Privacy Policy.
              </p>

              <div className="pg-login-back-wrap">
                <a
                  href="/"
                  className="pg-login-back-link"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate("/");
                  }}
                >
                  <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Return to the landing page</span>
                </a>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </main>
  );
}
