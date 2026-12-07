import { useEffect, useRef, useState } from "react";
import { Activity, ChevronDown, LogOut } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useAuth } from "../contexts/AuthContext";
import { motionTokens } from "../lib/motion-tokens";

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  const { profile, loading, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    setAvatarBroken(false);
  }, [profile?.avatarUrl]);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleNavAnchor = (hash: string) => {
    if (currentPath !== "/") {
      onNavigate("/");
      requestAnimationFrame(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      });
    } else {
      document.getElementById(hash)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    }
  };

  const showAvatarImg = Boolean(profile?.avatarUrl && !avatarBroken);

  return (
    <header className="pg-nav">
      <div className="container pg-nav-inner">
        <a
          href="/"
          className="pg-wordmark"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("/");
          }}
        >
          <Activity size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>PulseGuard</span>
        </a>

        <nav className="pg-nav-links" aria-label="Primary navigation">
          <a
            href="/#screening-record"
            className="pg-nav-link"
            onClick={(e) => {
              e.preventDefault();
              handleNavAnchor("screening-record");
            }}
          >
            The record
          </a>
          <a
            href="/#field-conditions"
            className="pg-nav-link"
            onClick={(e) => {
              e.preventDefault();
              handleNavAnchor("field-conditions");
            }}
          >
            Field guide
          </a>
          <a
            href="/#evaluation"
            className="pg-nav-link"
            onClick={(e) => {
              e.preventDefault();
              handleNavAnchor("evaluation");
            }}
          >
            Evaluation
          </a>
          <a
            href="/#boundaries"
            className="pg-nav-link"
            onClick={(e) => {
              e.preventDefault();
              handleNavAnchor("boundaries");
            }}
          >
            Boundaries
          </a>
        </nav>

        <div className="pg-nav-actions" ref={containerRef}>
          <span className="pg-nav-note pg-mono">8–30s · ≤ 100 MB</span>

          {loading ? (
            <span className="pg-nav-note">Checking session...</span>
          ) : profile ? (
            <div className="pg-profile-wrap">
              <button
                ref={triggerRef}
                type="button"
                className="pg-profile-btn"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                <span className="pg-avatar" aria-hidden="true">
                  {showAvatarImg ? (
                    <img
                      src={profile.avatarUrl!}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarBroken(true)}
                    />
                  ) : (
                    <span>{profile.initials}</span>
                  )}
                </span>
                <span className="pg-profile-name">{profile.fullName}</span>
                <ChevronDown
                  size={14}
                  strokeWidth={1.75}
                  className={`pg-profile-chevron ${menuOpen ? "pg-profile-chevron--open" : ""}`}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    key="profile-dropdown"
                    role="menu"
                    aria-label="User profile menu"
                    className="pg-profile-menu"
                    initial={{
                      opacity: 0,
                      y: reduce ? 0 : -motionTokens.distance.xs,
                      scale: reduce ? 1 : motionTokens.scale.subtle,
                    }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{
                      opacity: 0,
                      y: reduce ? 0 : -motionTokens.distance.xs,
                      scale: reduce ? 1 : motionTokens.scale.subtle,
                    }}
                    transition={{ duration: motionTokens.duration.fast, ease: motionTokens.easing.smooth }}
                  >
                    <div className="pg-profile-menu-head">
                      <span className="pg-avatar pg-avatar--lg" aria-hidden="true">
                        {showAvatarImg ? (
                          <img
                            src={profile.avatarUrl!}
                            alt=""
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarBroken(true)}
                          />
                        ) : (
                          <span>{profile.initials}</span>
                        )}
                      </span>
                      <div className="pg-profile-menu-identity">
                        <div className="pg-profile-menu-name">{profile.fullName}</div>
                        <div className="pg-profile-menu-email">{profile.email}</div>
                      </div>
                    </div>

                    <div className="pg-menu-divider" role="separator" />

                    <button
                      type="button"
                      role="menuitem"
                      className="pg-menu-logout"
                      onClick={async () => {
                        setMenuOpen(false);
                        await signOut();
                      }}
                    >
                      <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
                      <span>Logout</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <button
              type="button"
              className="pg-btn pg-btn--primary pg-btn--compact"
              onClick={() => onNavigate("/login")}
            >
              Login / Sign-in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
