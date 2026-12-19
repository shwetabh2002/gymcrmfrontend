import { APP_CONFIG, isProductionApp } from "@/config/app.config";

/**
 * Thin strip on every non-production build so nobody mistakes UAT / local for
 * the live system. Payments there run on Razorpay test mode — no real money.
 */
export default function EnvBanner() {
  if (isProductionApp) return null;
  const label = APP_CONFIG.appEnv === "uat" ? "UAT" : APP_CONFIG.appEnv.toUpperCase();
  return (
    <div
      role="status"
      style={{
        background: "#7c3aed",
        color: "#fff",
        fontSize: "0.78rem",
        fontWeight: 600,
        letterSpacing: 0.3,
        textAlign: "center",
        padding: "4px 8px",
        position: "sticky",
        top: 0,
        zIndex: 1000,
      }}
    >
      {label} · Razorpay test mode — payments here are not real money
    </div>
  );
}
