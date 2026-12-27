"use client";

import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { platformApi, type RazorpayWebhookSetup } from "@/services/subscription/subscription.api";
import styles from "../profile/Profile.module.css";

const box: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 8,
  padding: "12px 14px",
};
const muted: React.CSSProperties = { color: "var(--text-2)", fontSize: "0.85rem" };
const mono: React.CSSProperties = {
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSize: "0.85rem",
  wordBreak: "break-all",
};

function copy(text: string) {
  void navigator.clipboard?.writeText(text).then(
    () => toast.success("Copied"),
    () => toast.error("Could not copy"),
  );
}

function Flag({ ok, yes, no }: { ok: boolean; yes: string; no: string }) {
  return (
    <span style={{ color: ok ? "#15803d" : "#b91c1c", fontWeight: 600 }}>
      {ok ? `✓ ${yes}` : `✗ ${no}`}
    </span>
  );
}

function Webhook({ title, w }: { title: string; w: RazorpayWebhookSetup }) {
  return (
    <div style={box}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{title}</div>
      <div style={muted}>{w.where}</div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", margin: "8px 0" }}>
        <code style={mono}>{w.url}</code>
        <button type="button" className={styles.btnSecondary} onClick={() => copy(w.url)}>
          Copy
        </button>
      </div>
      <div style={{ ...muted, marginBottom: 6 }}>
        Secret → <code>{w.secretEnv}</code>{" "}
        <Flag ok={w.secretSet} yes="set" no="not set" />
        {w.enabled === false ? " · not used (manual payouts)" : null}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {w.events.map((e) => (
          <code key={e} style={{ ...mono, background: "var(--surface-2, #f3f4f6)", padding: "2px 6px", borderRadius: 4 }}>
            {e}
          </code>
        ))}
      </div>
      <button
        type="button"
        className={styles.btnSecondary}
        style={{ marginTop: 8 }}
        onClick={() => copy(w.events.join("\n"))}
      >
        Copy events
      </button>
    </div>
  );
}

/** Super admin: exactly what to configure in Razorpay for this server. */
export default function RazorpaySetupPanel() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["platform", "razorpay-setup"],
    queryFn: platformApi.razorpaySetup,
    staleTime: 60_000,
  });

  return (
    <section className={styles.card} style={{ marginTop: 20 }}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>
          <span className={styles.cardTitleBar} />
          Razorpay setup for this server
        </h2>
        {data ? (
          <span
            className={styles.cardBadge}
            style={{ background: data.razorpayMode === "live" ? "#dcfce7" : "#ede9fe" }}
          >
            {data.env} · {data.razorpayMode.toUpperCase()} keys
          </span>
        ) : null}
      </div>

      <div style={{ padding: "12px 22px 18px", display: "grid", gap: 12 }}>
        {isLoading ? <div style={muted}>Loading…</div> : null}
        {isError ? <div style={muted}>Could not load the setup summary.</div> : null}

        {data ? (
          <>
            {[...data.problems.map((p) => ({ p, bad: true })), ...data.warnings.map((p) => ({ p, bad: false }))].map(
              ({ p, bad }) => (
                <div
                  key={p}
                  style={{
                    ...box,
                    borderColor: bad ? "#fca5a5" : "#fcd34d",
                    background: bad ? "#fef2f2" : "#fffbeb",
                    fontSize: "0.88rem",
                  }}
                >
                  {bad ? "Blocking: " : "Warning: "}
                  {p}
                </div>
              ),
            )}

            <div style={{ ...box, display: "grid", gap: 4, fontSize: "0.88rem" }}>
              <div>
                Use the <strong>{data.dashboard}</strong>.
              </div>
              <div>
                API key: <code style={mono}>{data.keys.platformKeyId || "—"}</code>{" "}
                <Flag
                  ok={data.keys.platformKeyMode === data.razorpayMode}
                  yes={`${data.razorpayMode} key`}
                  no={`expected a ${data.razorpayMode} key`}
                />{" "}
                · secret <Flag ok={data.keys.platformKeySecretSet} yes="set" no="not set" />
              </div>
              <div>
                Public API URL: <code style={mono}>{data.backendPublicUrl}</code>{" "}
                <Flag ok={data.reachableFromInternet} yes="reachable" no="localhost — webhooks cannot arrive" />
              </div>
              <div>
                Payouts: {data.keys.razorpayxAccountSet ? "RazorpayX (automatic)" : "Manual (record UTR)"}
              </div>
              <div style={muted}>
                Wallet hold {data.timings.walletHold} · payout-details cooldown {data.timings.payoutDetailsCooldown} ·
                autopay sweep every {data.timings.autopaySweep} · wallet sweep every {data.timings.walletSweep}
              </div>
            </div>

            <Webhook title="Payments webhook (Razorpay)" w={data.paymentsWebhook} />
            <Webhook title="Payouts webhook (RazorpayX)" w={data.payoutsWebhook} />

            <div style={{ ...muted }}>
              Gyms never connect their own Razorpay: every member payment is
              collected on this platform account and credited to the gym wallet.
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
