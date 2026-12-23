import { APP_CONFIG, isProductionApp } from "@/config/app.config";

/**
 * Small fixed pill on every non-production build so nobody mistakes UAT / local for
 * the live system. Payments there run on Razorpay test mode — no real money.
 */
export default function EnvBanner() {
  if (isProductionApp) return null;
  const label = APP_CONFIG.appEnv === "uat" ? "UAT" : APP_CONFIG.appEnv.toUpperCase();
  return (
    <div
      role="status"
      style={{
        position: "fixed",
        left: "50%",
        bottom: 10,
        transform: "translateX(-50%)",
        zIndex: 2000,
        pointerEvents: "none",
        maxWidth: "calc(100vw - 24px)",
        background: "#7c3aed",
        color: "#fff",
        fontSize: "0.72rem",
        fontWeight: 700,
        letterSpacing: 0.3,
        padding: "4px 12px",
        borderRadius: 999,
        boxShadow: "0 4px 14px rgba(124, 58, 237, 0.35)",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        opacity: 0.92,
      }}
    >
      {label} · Razorpay test mode · not real money
    </div>
  );
}
