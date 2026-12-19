"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { formatMoney } from "@/config/countries";
import {
  walletAdminApi,
  type AdminWalletRow,
  type PayoutRequest,
} from "@/services/wallet/wallet.api";
import {
  apiErrorMessage,
  LedgerTable,
  PayoutTimeline,
  StatusPill,
} from "../settings/WalletSettings";
import styles from "../profile/Profile.module.css";

type Action = {
  kind: "approve" | "reject" | "sync" | "paid" | "failed" | "sweep";
  r?: PayoutRequest;
  reason?: string;
  utr?: string;
};

const FILTERS = ["PENDING", "PROCESSING", "PAID", "FAILED", "REJECTED", "CANCELLED", "ALL"] as const;

const box: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 8,
  padding: "12px 14px",
};
const muted: React.CSSProperties = { color: "var(--text-2)", fontSize: "0.85rem" };
const fmtDate = (v?: string | null) =>
  v
    ? new Date(v).toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

/**
 * Settlement desk for the platform: what we owe gyms, the payout queue, and
 * every gym's wallet. Approve sends the money (RazorpayX) or, in manual mode,
 * moves the request to "send it from the bank, then record the UTR".
 */
export default function PayoutsPanel() {
  const qc = useQueryClient();
  const money = (n: number) => formatMoney(n, "IN");
  const [filter, setFilter] = useState<string>("PENDING");
  const [open, setOpen] = useState<string | null>(null);
  const [utr, setUtr] = useState<Record<string, string>>({});
  const [ledgerGym, setLedgerGym] = useState<AdminWalletRow | null>(null);

  const { data: overview } = useQuery({
    queryKey: ["wallet-admin", "overview"],
    queryFn: walletAdminApi.overview,
    refetchInterval: 60_000,
  });
  const { data: requests, isLoading } = useQuery({
    queryKey: ["wallet-admin", "requests", filter],
    queryFn: () => walletAdminApi.requests(filter, 1, 50),
    refetchInterval: 30_000,
  });
  const { data: wallets } = useQuery({
    queryKey: ["wallet-admin", "wallets"],
    queryFn: () => walletAdminApi.wallets(1, 100),
  });
  const { data: gymLedger } = useQuery({
    queryKey: ["wallet-admin", "ledger", ledgerGym?.companyId],
    queryFn: () => walletAdminApi.companyLedger(ledgerGym!.companyId, 1, 30),
    enabled: !!ledgerGym,
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["wallet-admin"] });
  const act = useMutation({
    mutationFn: async (a: Action): Promise<PayoutRequest | null> => {
      switch (a.kind) {
        case "approve":
          return walletAdminApi.approve(a.r!.id);
        case "reject":
          return walletAdminApi.reject(a.r!.id, a.reason || "");
        case "sync":
          return walletAdminApi.sync(a.r!.id);
        case "paid":
          return walletAdminApi.settle(a.r!.id, { status: "PAID", utr: a.utr });
        case "failed":
          return walletAdminApi.settle(a.r!.id, { status: "FAILED", reason: a.reason });
        case "sweep":
          await walletAdminApi.sweep();
          return null;
      }
    },
    onSuccess: async (res, a) => {
      if (a.kind === "approve" && res?.status === "PENDING" && res?.lastError) {
        toast.error(`Payout refused: ${res.lastError}`);
      } else if (res?.lastError && res?.status === "PROCESSING") {
        toast(`Still processing: ${res.lastError}`);
      } else {
        toast.success(
          a.kind === "sweep" ? "Sweep ran" : `Request ${res?.status?.toLowerCase() || "updated"}`,
        );
      }
      await refresh();
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Action failed")),
  });

  const cfg = overview?.config;
  const t = overview?.totals;
  const stats = [
    { label: "Owed to gyms", value: money(t?.owedToGyms ?? 0), hint: "held + available + in payout", tone: "var(--text-1)" },
    { label: "On hold", value: money(t?.held ?? 0), hint: `${cfg?.holdLabel ?? `${cfg?.holdDays ?? 3} days`} hold`, tone: "#b26a00" },
    { label: "Withdrawable", value: money(t?.available ?? 0), hint: `${t?.gyms ?? 0} gyms`, tone: "#1b7f43" },
    {
      label: "Awaiting approval",
      value: String(overview?.requests?.PENDING?.count ?? 0),
      hint: money(overview?.requests?.PENDING?.amount ?? 0),
      tone: "#b26a00",
    },
    {
      label: "Paid this month",
      value: money(overview?.thisMonth.paid ?? 0),
      hint: `${overview?.thisMonth.payouts ?? 0} payouts · fees ${money(overview?.thisMonth.payoutFees ?? 0)}`,
      tone: "#1b4fd8",
    },
    {
      label: "Platform fees earned",
      value: money(t?.platformFees ?? 0),
      hint: `${cfg?.platformFeePercent ?? 0}% per payment`,
      tone: "var(--text-1)",
    },
  ];

  const warnings: string[] = [];
  if (cfg && !cfg.centralized) warnings.push("Member payments are not centralized — wallets only fill when MEMBER_PAYMENTS_CENTRALIZED=true.");
  if (cfg?.driver === "MANUAL")
    warnings.push("Manual payouts: approving does not send money. Transfer from the bank, then record the UTR here. Set RAZORPAYX_ACCOUNT_NUMBER for automatic payouts.");
  if (cfg?.razorpayxConfigured && !cfg.razorpayxWebhookSecretSet)
    warnings.push("RAZORPAYX_WEBHOOK_SECRET is missing — payout results will only arrive through the 15-minute sync.");
  if (overview?.stuckProcessing)
    warnings.push(`${overview.stuckProcessing} payout(s) stuck in PROCESSING for over 2 hours — use Sync, or check the RazorpayX dashboard.`);

  return (
    <section className={styles.card} style={{ marginTop: 20 }}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>
          <span className={styles.cardTitleBar} />
          Gym settlements
        </h2>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span className={styles.cardBadge}>{cfg?.driver === "RAZORPAYX" ? "RazorpayX auto" : "Manual"}</span>
          <button
            type="button"
            className={styles.btnSecondary}
            disabled={act.isPending}
            onClick={() => act.mutate({ kind: "sweep" })}
          >
            Release & sync now
          </button>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gap: 14,
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          padding: "12px 22px 0",
        }}
      >
        {stats.map((s) => (
          <div key={s.label} style={box}>
            <p style={{ margin: 0, fontSize: "0.72rem", color: "var(--text-2)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              {s.label}
            </p>
            <p style={{ margin: "4px 0 0", fontSize: "1.3rem", fontWeight: 700, color: s.tone }}>{s.value}</p>
            <span style={muted}>{s.hint}</span>
          </div>
        ))}
      </div>

      {warnings.length ? (
        <ul style={{ margin: "12px 22px 0", padding: "10px 14px 10px 30px", border: "1px solid #b26a00", borderRadius: 8, color: "#b26a00", fontSize: "0.85rem" }}>
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}

      {/* Queue */}
      <div style={{ padding: "16px 22px 0" }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              className={filter === f ? styles.btnPrimary : styles.btnSecondary}
              onClick={() => setFilter(f)}
            >
              {f}
              {f !== "ALL" && overview?.requests?.[f as keyof typeof overview.requests]?.count
                ? ` (${overview.requests[f as keyof typeof overview.requests]!.count})`
                : ""}
            </button>
          ))}
        </div>
        {isLoading ? (
          <p style={muted}>Loading…</p>
        ) : !requests?.items.length ? (
          <p style={muted}>No {filter === "ALL" ? "" : filter.toLowerCase()} requests.</p>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {requests.items.map((r) => {
              const manualOpen = r.status === "PROCESSING" && (r.driver === "MANUAL" || !r.driver) && !r.providerRef;
              const xOpen = r.status === "PROCESSING" && r.driver === "RAZORPAYX";
              return (
                <div key={r.id} style={box}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                    <div>
                      <p style={{ margin: 0, fontWeight: 700 }}>
                        {r.companyName || r.companyId} · {money(r.amount)} <StatusPill status={r.status} />
                      </p>
                      <span style={muted}>
                        {fmtDate(r.createdAt)} by {r.requestedByName || "—"} · to {r.payoutTargetSnapshot || "—"}
                        {r.accountHolderSnapshot ? ` (${r.accountHolderSnapshot})` : ""}
                        {r.mode ? ` · ${r.mode}` : ""}
                        {r.providerRef ? ` · ${r.providerRef}` : ""}
                        {r.providerStatus ? ` (${r.providerStatus})` : ""}
                        {r.utr ? ` · UTR ${r.utr}` : ""}
                        {r.payoutFee != null ? ` · fee ${money((r.payoutFee || 0) + (r.payoutTax || 0))}` : ""}
                      </span>
                      {r.lastError ? (
                        <p style={{ margin: "4px 0 0", color: "#b3261e", fontSize: "0.85rem" }}>
                          {r.lastError}
                          {r.attempts ? ` (attempt ${r.attempts})` : ""}
                        </p>
                      ) : null}
                      {r.failureReason ? (
                        <p style={{ margin: "4px 0 0", color: "#b3261e", fontSize: "0.85rem" }}>{r.failureReason}</p>
                      ) : null}
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", flexWrap: "wrap" }}>
                      {r.status === "PENDING" ? (
                        <>
                          <button
                            type="button"
                            className={styles.btnPrimary}
                            disabled={act.isPending}
                            onClick={() => {
                              const msg =
                                cfg?.driver === "RAZORPAYX"
                                  ? `Send ${money(r.amount)} to ${r.companyName} now via RazorpayX?`
                                  : `Approve ${money(r.amount)} for ${r.companyName}? You then transfer it from the bank and record the UTR.`;
                              if (window.confirm(msg)) act.mutate({ kind: "approve", r });
                            }}
                          >
                            {cfg?.driver === "RAZORPAYX" ? "Approve & pay" : "Approve"}
                          </button>
                          <button
                            type="button"
                            className={styles.btnSecondary}
                            disabled={act.isPending}
                            onClick={() => {
                              const reason = window.prompt("Reason for rejecting (shown to the gym)");
                              if (reason && reason.trim()) act.mutate({ kind: "reject", r, reason: reason.trim() });
                            }}
                          >
                            Reject
                          </button>
                        </>
                      ) : null}
                      {xOpen ? (
                        <button
                          type="button"
                          className={styles.btnSecondary}
                          disabled={act.isPending}
                          onClick={() => act.mutate({ kind: "sync", r })}
                        >
                          {r.providerRef ? "Sync status" : "Retry send"}
                        </button>
                      ) : null}
                      <button type="button" className={styles.btnSecondary} onClick={() => setOpen(open === r.id ? null : r.id)}>
                        {open === r.id ? "Hide" : "Timeline"}
                      </button>
                    </div>
                  </div>
                  {manualOpen ? (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10, alignItems: "center" }}>
                      <input
                        className={styles.input}
                        style={{ maxWidth: 240 }}
                        placeholder="Bank UTR / reference"
                        value={utr[r.id] || ""}
                        onChange={(e) => setUtr((u) => ({ ...u, [r.id]: e.target.value }))}
                      />
                      <button
                        type="button"
                        className={styles.btnPrimary}
                        disabled={act.isPending || !(utr[r.id] || "").trim()}
                        onClick={() => act.mutate({ kind: "paid", r, utr: utr[r.id].trim() })}
                      >
                        Mark paid
                      </button>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        disabled={act.isPending}
                        onClick={() => {
                          const reason = window.prompt("Why did the transfer fail? Money goes back to the gym's balance.");
                          if (reason && reason.trim()) act.mutate({ kind: "failed", r, reason: reason.trim() });
                        }}
                      >
                        Mark failed
                      </button>
                    </div>
                  ) : null}
                  {open === r.id ? <PayoutTimeline request={r} /> : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Wallets */}
      <div style={{ padding: "18px 22px 22px" }}>
        <label className={styles.formLabel}>Gym wallets</label>
        {!wallets?.items.length ? (
          <p style={muted}>No gym has received an online payment yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
              <thead>
                <tr>
                  {["Gym", "On hold", "Available", "In payout", "Collected", "Paid out", "Payout to", ""].map((h) => (
                    <th
                      key={h}
                      style={{
                        textAlign: "left",
                        padding: "6px 8px",
                        fontSize: "0.72rem",
                        textTransform: "uppercase",
                        color: "var(--text-2)",
                        borderBottom: "1px solid var(--border)",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {wallets.items.map((w) => (
                  <tr key={w.companyId}>
                    {[
                      w.companyName || w.companyId,
                      money(w.heldBalance),
                      money(w.availableBalance),
                      money(w.pendingPayoutBalance),
                      money(w.lifetimeGross),
                      money(w.lifetimeOutflow),
                      w.payoutTarget || "Not set",
                    ].map((v, i) => (
                      <td key={i} style={{ padding: 8, borderBottom: "1px solid var(--border)" }}>
                        {v}
                        {i === 6 && w.payoutsBlockedUntil && new Date(w.payoutsBlockedUntil) > new Date() ? (
                          <div style={{ color: "#b26a00", fontSize: "0.75rem" }}>
                            changed recently · open {fmtDate(w.payoutsBlockedUntil)}
                          </div>
                        ) : null}
                      </td>
                    ))}
                    <td style={{ padding: 8, borderBottom: "1px solid var(--border)" }}>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={() => setLedgerGym(ledgerGym?.companyId === w.companyId ? null : w)}
                      >
                        {ledgerGym?.companyId === w.companyId ? "Hide" : "Statement"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {ledgerGym ? (
          <div style={{ marginTop: 14 }}>
            <label className={styles.formLabel}>Statement · {ledgerGym.companyName}</label>
            <LedgerTable rows={gymLedger?.items || []} formatMoney={money} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
