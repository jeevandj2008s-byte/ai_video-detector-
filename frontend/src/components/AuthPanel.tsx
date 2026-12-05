import { useEffect, useState, type FormEvent } from "react";
import { Lock, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useAuth } from "../contexts/AuthContext";
import { motionTokens, springs } from "../lib/motion-tokens";

interface AuthPanelProps {
  open: boolean;
  onClose: () => void;
}

export function AuthPanel({ open, onClose }: AuthPanelProps) {
  const { isConfigured, signInWithEmail, signUpWithEmail, signInWithProvider } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);

    const fn = mode === "signin" ? signInWithEmail : signUpWithEmail;
    const res = await fn(email.trim(), password);
    setSubmitting(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    if (mode === "signup") {
      setMessage("Check your inbox to confirm your Supabase account.");
    } else {
      onClose();
    }
  };

  const handleOAuth = async (provider: "github" | "google") => {
    setError(null);
    const res = await signInWithProvider(provider);
    if (res.error) setError(res.error);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="auth-backdrop"
          className="pg-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: motionTokens.duration.fast }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key="auth-modal"
            className="pg-modal"
            initial={{ opacity: 0, scale: reduce ? 1 : motionTokens.scale.subtle, y: reduce ? 0 : motionTokens.distance.sm }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: reduce ? 1 : motionTokens.scale.subtle, y: reduce ? 0 : motionTokens.distance.xs }}
            transition={reduce ? { duration: motionTokens.duration.fast } : springs.snappy}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <Lock size={16} strokeWidth={1.5} aria-hidden="true" />
                <h3 id="auth-title" style={{ margin: 0, fontWeight: 500 }}>
                  {mode === "signin" ? "Sign in to PulseGuard" : "Create screening account"}
                </h3>
              </div>
              <button type="button" className="pg-btn" onClick={onClose} aria-label="Close authentication dialog">
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>

            {!isConfigured && (
              <p style={{ color: "var(--color-signal-warn)", fontSize: "var(--text-sm)", marginBottom: "16px" }}>
                Supabase keys are not set in <code>frontend/.env.local</code>. Add <code>VITE_SUPABASE_URL</code> and{" "}
                <code>VITE_SUPABASE_ANON_KEY</code> to enable live authentication.
              </p>
            )}

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label
                  htmlFor="pg-email"
                  style={{ display: "block", fontSize: "var(--text-sm)", color: "var(--color-muted)", marginBottom: "6px" }}
                >
                  Email address
                </label>
                <input
                  id="pg-email"
                  type="email"
                  required
                  autoFocus
                  className="pg-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="analyst@organization.org"
                />
              </div>

              <div>
                <label
                  htmlFor="pg-password"
                  style={{ display: "block", fontSize: "var(--text-sm)", color: "var(--color-muted)", marginBottom: "6px" }}
                >
                  Password
                </label>
                <input
                  id="pg-password"
                  type="password"
                  required
                  minLength={6}
                  className="pg-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                />
              </div>

              {error && (
                <p role="alert" style={{ color: "var(--color-signal-manipulated)", fontSize: "var(--text-sm)" }}>
                  {error}
                </p>
              )}
              {message && (
                <p style={{ color: "var(--color-signal-pulse)", fontSize: "var(--text-sm)" }}>{message}</p>
              )}

              <button type="submit" className="pg-btn pg-btn--primary" disabled={submitting || !isConfigured}>
                {submitting ? "Authenticating..." : mode === "signin" ? "Sign in" : "Create account"}
              </button>
            </form>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginTop: "12px" }}>
              <button
                type="button"
                className="pg-btn pg-btn--secondary"
                disabled={!isConfigured}
                onClick={() => handleOAuth("github")}
              >
                Continue with GitHub
              </button>
              <button
                type="button"
                className="pg-btn pg-btn--secondary"
                disabled={!isConfigured}
                onClick={() => handleOAuth("google")}
              >
                Continue with Google
              </button>
            </div>

            <div
              style={{
                marginTop: "16px",
                paddingTop: "12px",
                borderTop: "1px solid var(--color-rule)",
                fontSize: "var(--text-sm)",
                color: "var(--color-muted)",
              }}
            >
              {mode === "signin" ? (
                <>
                  Need an account?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("signup")}
                    style={{ background: "none", border: "none", color: "var(--color-accent)", cursor: "pointer", padding: 0 }}
                  >
                    Create one
                  </button>
                </>
              ) : (
                <>
                  Already registered?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("signin")}
                    style={{ background: "none", border: "none", color: "var(--color-accent)", cursor: "pointer", padding: 0 }}
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
