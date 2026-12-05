import { useEffect, useRef } from "react";

interface SurveyCanvasProps {
  activePinId: string;
  showLabels?: boolean;
}

export function SurveyCanvas({ activePinId, showLabels = true }: SurveyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const styles = getComputedStyle(document.documentElement);
    const contourColor = styles.getPropertyValue("--color-contour").trim() || "#997b62";
    const waterColor = styles.getPropertyValue("--color-water").trim() || "#6f8fa6";
    const hedgeColor = styles.getPropertyValue("--color-hedge").trim() || "#4b8559";
    const accentColor = styles.getPropertyValue("--color-accent").trim() || "#eb6e34";
    const inkColor = styles.getPropertyValue("--color-ink").trim() || "#282420";
    const gridColor = styles.getPropertyValue("--color-grid").trim() || "#e7dfd3";

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      // Faint topographic isoline field (sienna contours representing signal stability & facial ROI field)
      const cx1 = w * 0.68;
      const cy1 = h * 0.48;
      const cx2 = w * 0.48;
      const cy2 = h * 0.34;

      for (let i = 1; i <= 18; i++) {
        const r = i * 26;
        const isMajor = i % 5 === 0;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.12) {
          const wobble =
            Math.sin(a * 3 + i * 0.35) * 14 +
            Math.cos(a * 2 - i * 0.2) * 18 +
            Math.sin(a * 5) * 5;
          const px = cx1 + (r + wobble) * Math.cos(a) * 1.25;
          const py = cy1 + (r + wobble) * Math.sin(a) * 0.85;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = contourColor;
        ctx.globalAlpha = isMajor ? 0.36 : 0.18;
        ctx.lineWidth = isMajor ? 1.3 : 0.8;
        ctx.stroke();
      }

      // Secondary spectral basin in water-slate
      for (let i = 1; i <= 7; i++) {
        ctx.beginPath();
        ctx.ellipse(cx2, cy2, i * 32, i * 19, -0.25, 0, Math.PI * 2);
        ctx.strokeStyle = waterColor;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // Vertical paper fold crease
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.64, 0);
      ctx.lineTo(w * 0.64, h);
      ctx.stroke();

      // Tracked Face Boundary Polygon edged in Tangerine (like Furrow's holding title plan)
      const poly: Array<[number, number]> = [
        [w * 0.49, h * 0.16],
        [w * 0.78, h * 0.14],
        [w * 0.92, h * 0.34],
        [w * 0.88, h * 0.78],
        [w * 0.54, h * 0.84],
        [w * 0.44, h * 0.56],
      ];

      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      poly.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.stroke();

      // Dotted physiological ROI partition line in hedge green
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = hedgeColor;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(w * 0.46, h * 0.42);
      ctx.lineTo(w * 0.9, h * 0.46);
      ctx.stroke();
      ctx.restore();

      // Dashed cross-region coherence route between forehead and cheek pins
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = inkColor;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.53, h * 0.33);
      ctx.quadraticCurveTo(w * 0.61, h * 0.2, w * 0.68, h * 0.25);
      ctx.stroke();
      ctx.restore();

      // Subtle surveyor region labels positioned cleanly away from the pin strip and notebook card
      if (showLabels) {
        ctx.globalAlpha = 0.56;
        ctx.fillStyle = inkColor;
        ctx.font = '500 12px "Red Hat Text", sans-serif';
        ctx.fillText("Forehead ROI · 0.70–4.00 Hz", w * 0.47, h * 0.30);
        ctx.fillText("Cheek POS coherence field", w * 0.44, h * 0.58);
        ctx.fillText(
          activePinId === "visual" ? "36×36 CAN tensor active" : "Laplacian sharpness gate",
          w * 0.48,
          h * 0.90
        );
      }
    };

    draw();
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, [activePinId, showLabels]);

  return <canvas ref={canvasRef} className="pg-survey-canvas" aria-hidden="true" />;
}
