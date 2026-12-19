"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useAuth } from "@/lib/context/AuthContext";
import styles from "../profile/Profile.module.css";
import {
  walletApi,
  type LedgerRow,
  type PayoutRequest,
  type UpsertPayoutProfilePayload,
} from "@/services/wallet/wallet.api";
import { useBranding } from "@/lib/context/BrandingContext";

type Method = "UPI" | "BANK";

type ApiError = { response?: { data?: { message?: string | string[] } } };
export const apiErrorMessage = (err: unknown, fallback: string) => {
  const m = (err as ApiError)?.response?.data?.message;
  return Array.isArray(m) ? m.join(", ") : m || fallback;
};

export const PAYOUT_STATUS_TONE: Record<string, string> = {
  PENDING: "#b26a00",
  PROCESSING: "#1b4fd8",
  PAID: "#1b7f43",
  FAILED: "#b3261e",
  REJECTED: "#b3261e",
  CANCELLED: "#6b7280",
  HELD: "#b26a00",
  AVAILABLE: "#1b7f43",
  REVERSED: "#b3261e",
  POSTED: "#6b7280",
};

const LEDGER_REASON: Record<string, string> = {
  member_payment: "Member payment",
  payment_void: "Payment voided",
  payout_request: "Withdrawal requested",
  payout_reversal: "Withdrawal returned",
};

export function StatusPill({ status }: { status: string }) {
  const tone = PAYOUT_STATUS_TONE[status] || "#6b7280";
  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: 999,
        fontSize: "0.72rem",
        fontWeight: 700,
        letterSpacing: "0.03em",
        color: tone,
        border: `1px solid ${tone}`,
      }}
    >
      {status}
    </span>
  );
}

const fmtDate = (v?: string | null) =>
  v
    ? new Date(v).toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

export function PayoutTimeline({ request }: { request: PayoutRequest }) {
  return (
    <ol style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: "0.82rem", color: "var(--text-2)" }}>
      {request.timeline.map((t, i) => (
        <li key={i} style={{ marginBottom: 2 }}>
          <strong style={{ color: "var(--text-1)" }}>{t.status}</strong> · {fmtDate(t.at)}
          {t.byName ? ` · ${t.byName}` : ""}
          {t.note ? ` — ${t.note}` : ""}
        </li>
      ))}
    </ol>
  );
}

const box: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 8,
  padding: "12px 14px",
};
const statLabel: React.CSSProperties = {
  margin: 0,
  fontSize: "0.72rem",
  color: "var(--text-2)",
  textTransform: "uppercase",
  letterSpacing: "0.05em",
};
const statValue: React.CSSProperties = { margin: "4px 0 0", fontSize: "1.35rem", fontWeight: 700 };
const muted: React.CSSProperties = { color: "var(--text-2)", fontSize: "0.85rem" };

/**
 * The gym's wallet: money members paid online (collected on the platform),
 * held for the settlement window, then withdrawable to the gym's bank / UPI.
 *
 * Anyone with payments access can look. Only the gym ADMIN can change payout
 * details or withdraw — the API enforces the same.
 */
export default function WalletSettings() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isAdmin = user?.role === "ADMIN";
  const { formatMoney } = useBranding();

  const [editing, setEditing] = useState(false);
  const [method, setMethod] = useState<Method>("UPI");
  const [holder, setHolder] = useState("");
  const [upiId, setUpiId] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [bankName, setBankName] = useState("");
  const [password, setPassword] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [ledgerPage, setLedgerPage] = useState(1);
  const [openTimeline, setOpenTimeline] = useState<string | null>(null);

  const key = user?.companyId;
  const { data: summary } = useQuery({
    queryKey: ["wallet-summary", key],
    queryFn: walletApi.summary,
    enabled: !!key,
    refetchInterval: 60_000,
  });
  const { data: profile } = useQuery({
    queryKey: ["wallet-profile", key],
    queryFn: walletApi.payoutProfile,
    enabled: !!key,
  });
  const { data: requests } = useQuery({
    queryKey: ["wallet-payout-requests", key],
    queryFn: walletApi.payoutRequests,
    enabled: !!key,
    refetchInterval: 60_000,
  });
  const { data: ledger } = useQuery({
    queryKey: ["wallet-ledger", key, ledgerPage],
    queryFn: () => walletApi.ledger(ledgerPage, 15),
    enabled: !!key,
  });

  const showForm = editing || !profile;
  const startEditing = () => {
    if (profile) {
      setMethod(profile.method);
      setHolder(profile.accountHolderName || "");
      setIfscCode(profile.ifscCode || "");
      setBankName(profile.bankName || "");
    }
    setEditing(true);
  };

  const refreshAll = () =>
    Promise.all(
      ["wallet-summary", "wallet-profile", "wallet-payout-requests", "wallet-ledger"].map((k) =>
        qc.invalidateQueries({ queryKey: [k, key] }),
      ),
    );
  const errMsg = apiErrorMessage;

  const upsertMutation = useMutation({
    mutationFn: (payload: UpsertPayoutProfilePayload) => walletApi.upsertPayoutProfile(payload),
    onSuccess: async () => {
      toast.success("Payout details saved");
      setPassword("");
      setUpiId("");
      setBankAccountNumber("");
      setEditing(false);
      await refreshAll();
    },
    onError: (err: unknown) => toast.error(errMsg(err, "Could not save payout details")),
  });
  const withdrawMutation = useMutation({
    mutationFn: (amount?: number) => walletApi.withdraw(amount),
    onSuccess: async () => {
      toast.success("Withdrawal requested — the platform team will approve it");
      setWithdrawAmount("");
      await refreshAll();
    },
    onError: (err: unknown) => toast.error(errMsg(err, "Withdrawal failed")),
  });
  const cancelMutation = useMutation({
    mutationFn: (id: string) => walletApi.cancel(id),
    onSuccess: async () => {
      toast.success("Request cancelled, money is back in your balance");
      await refreshAll();
    },
    onError: (err: unknown) => toast.error(errMsg(err, "Could not cancel")),
  });

  const submitProfile = () => {
    if (!holder.trim()) return toast.error("Account holder name is required");
    if (method === "UPI" && !upiId.trim()) return toast.error("Enter the UPI ID");
    if (method === "BANK" && (!bankAccountNumber.trim() || !ifscCode.trim()))
      return toast.error("Enter account number and IFSC");
    if (!password) return toast.error("Enter your login password to confirm");
    upsertMutation.mutate({
      method,
      accountHolderName: holder.trim(),
      upiId: method === "UPI" ? upiId.trim() : undefined,
      bankAccountNumber: method === "BANK" ? bankAccountNumber.trim() : undefined,
      ifscCode: method === "BANK" ? ifscCode.trim() : undefined,
      bankName: method === "BANK" ? bankName.trim() || undefined : undefined,
      currentPassword: password,
    });
  };

  const submitWithdraw = () => {
    if (!withdrawAmount) return withdrawMutation.mutate(undefined);
    const amount = Number(withdrawAmount);
    if (!Number.isFinite(amount) || amount <= 0) return toast.error("Enter a valid amount");
    withdrawMutation.mutate(amount);
  };

  if (summary && !summary.centralized) {
    return (
      <section className={styles.card} style={{ marginTop: 20 }}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>
            <span className={styles.cardTitleBar} />
            Wallet & Withdrawals
          </h2>
        </div>
        <p className={styles.pageDesc} style={{ margin: 0, padding: "12px 22px 22px" }}>
          Online payments go straight to your own Razorpay account, so there is nothing
          held here for you.
        </p>
      </section>
    );
  }

  const stats = [
    {
      label: "On hold",
      value: summary?.heldBalance ?? 0,
      hint: summary?.nextReleaseAt
        ? `Next release ${fmtDate(summary.nextReleaseAt)}`
        : `${summary?.holdLabel ?? `${summary?.holdDays ?? 3} days`} settlement hold`,
      tone: "#b26a00",
    },
    {
      label: "Available to withdraw",
      value: summary?.availableBalance ?? 0,
      hint: `Minimum ${formatMoney(summary?.minPayout ?? 100)}`,
      tone: "#1b7f43",
    },
    {
      label: "Withdrawal in progress",
      value: summary?.pendingPayoutBalance ?? 0,
      hint: summary?.openRequest ? summary.openRequest.status : "None",
      tone: "#1b4fd8",
    },
    {
      label: "Paid out to you",
      value: summary?.lifetimeOutflow ?? 0,
      hint: "All time",
      tone: "var(--text-1)",
    },
  ];

  return (
    <section className={styles.card} style={{ marginTop: 20 }}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>
          <span className={styles.cardTitleBar} />
          Wallet & Withdrawals
        </h2>
        <span className={styles.cardBadge}>
          {summary?.payoutDriver === "RAZORPAYX" ? "Auto payout" : "Bank transfer"}
        </span>
      </div>
      <p className={styles.pageDesc} style={{ margin: 0, padding: "12px 22px 0" }}>
        Members&apos; online payments are collected by the platform and kept separately for
        your gym. Each payment is credited after Razorpay&apos;s fee
        {summary?.platformFeePercent ? ` and a ${summary.platformFeePercent}% platform fee` : ""},
        held for {summary?.holdLabel ?? `${summary?.holdDays ?? 3} days`} while Razorpay settles it, then becomes
        available to withdraw to your bank or UPI.
      </p>

      {/* Balances */}
      <div
        style={{
          display: "grid",
          gap: 14,
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          padding: "14px 22px 0",
        }}
      >
        {stats.map((s) => (
          <div key={s.label} style={box}>
            <p style={statLabel}>{s.label}</p>
            <p style={{ ...statValue, color: s.tone }}>{formatMoney(s.value)}</p>
            <span style={muted}>{s.hint}</span>
          </div>
        ))}
      </div>
      <p style={{ ...muted, padding: "8px 22px 0", margin: 0 }}>
        Collected {formatMoney(summary?.lifetimeGross ?? 0)} · Razorpay fees{" "}
        {formatMoney(summary?.lifetimeGatewayFees ?? 0)}
        {summary?.lifetimePlatformFees
          ? ` · Platform fees ${formatMoney(summary.lifetimePlatformFees)}`
          : ""}
        {summary?.lifetimeReversed
          ? ` · Voided ${formatMoney(summary.lifetimeReversed)}`
          : ""}
        {summary?.feesPending ? ` · ${summary.feesPending} payment(s) waiting for Razorpay fee` : ""}
      </p>

      {/* Payout details */}
      <div style={{ padding: "18px 22px 0" }}>
        <label className={styles.formLabel}>Payout details</label>
        {!showForm && profile ? (
          <div style={{ ...box, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div>
              <p style={{ margin: 0, fontWeight: 700 }}>
                {profile.method === "UPI"
                  ? `UPI · ${profile.upiMasked || "—"}`
                  : `Bank · A/c ••••${profile.bankAccountLast4 || "????"} · ${profile.ifscCode || ""}`}
              </p>
              <span style={muted}>
                {profile.accountHolderName}
                {profile.bankName ? ` · ${profile.bankName}` : ""}
                {profile.lastChangedAt
                  ? ` · changed ${fmtDate(profile.lastChangedAt)}${
                      profile.lastChangedByName ? ` by ${profile.lastChangedByName}` : ""
                    }`
                  : ""}
              </span>
              {profile.payoutsBlockedUntil &&
              new Date(profile.payoutsBlockedUntil) > new Date() ? (
                <p style={{ margin: "6px 0 0", color: "#b26a00", fontSize: "0.85rem" }}>
                  For safety, withdrawals open {fmtDate(profile.payoutsBlockedUntil)} (
                  {summary?.cooldownLabel ?? `${summary?.cooldownHours ?? 24} hours`} after a change).
                </p>
              ) : null}
            </div>
            {isAdmin ? (
              <button type="button" className={styles.btnSecondary} onClick={startEditing}>
                Change
              </button>
            ) : null}
          </div>
        ) : isAdmin ? (
          <div style={box}>
            <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
              {(["UPI", "BANK"] as Method[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={method === m ? styles.btnPrimary : styles.btnSecondary}
                  onClick={() => setMethod(m)}
                >
                  {m === "UPI" ? "UPI" : "Bank account"}
                </button>
              ))}
            </div>
            <div
              style={{
                display: "grid",
                gap: 12,
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              }}
            >
              <div>
                <label className={styles.formLabel}>Account holder name</label>
                <input className={styles.input} value={holder} onChange={(e) => setHolder(e.target.value)} />
              </div>
              {method === "UPI" ? (
                <div>
                  <label className={styles.formLabel}>UPI ID</label>
                  <input
                    className={styles.input}
                    placeholder={profile?.upiMasked || "gymname@okhdfcbank"}
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className={styles.formLabel}>Account number</label>
                    <input
                      className={styles.input}
                      inputMode="numeric"
                      placeholder={
                        profile?.bankAccountLast4 ? `••••${profile.bankAccountLast4}` : ""
                      }
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, ""))}
                    />
                  </div>
                  <div>
                    <label className={styles.formLabel}>IFSC</label>
                    <input
                      className={styles.input}
                      value={ifscCode}
                      onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                    />
                  </div>
                  <div>
                    <label className={styles.formLabel}>Bank name (optional)</label>
                    <input className={styles.input} value={bankName} onChange={(e) => setBankName(e.target.value)} />
                  </div>
                </>
              )}
              <div>
                <label className={styles.formLabel}>Your login password</label>
                <input
                  className={styles.input}
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>
            <p style={{ ...muted, margin: "10px 0 0" }}>
              Details are stored encrypted. Changing them pauses withdrawals for{" "}
              {summary?.cooldownLabel ?? `${summary?.cooldownHours ?? 24} hours`}, cancels any pending request and emails
              every admin of this gym.
            </p>
            <div className={styles.formActions} style={{ padding: 0, marginTop: 12 }}>
              {profile ? (
                <button type="button" className={styles.btnSecondary} onClick={() => setEditing(false)}>
                  Cancel
                </button>
              ) : null}
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={submitProfile}
                disabled={upsertMutation.isPending}
              >
                {upsertMutation.isPending ? "Saving…" : "Save payout details"}
              </button>
            </div>
          </div>
        ) : (
          <p style={muted}>Not set yet. The gym owner (admin) adds payout details.</p>
        )}
      </div>

      {/* Withdraw */}
      <div style={{ padding: "18px 22px 0" }}>
        <label className={styles.formLabel}>Withdraw</label>
        {summary?.openRequest ? (
          <p style={{ ...muted, margin: "0 0 8px" }}>
            Request of {formatMoney(summary.openRequest.amount)} is{" "}
            <StatusPill status={summary.openRequest.status} />. You can raise the next one when it
            finishes.
          </p>
        ) : null}
        {!summary?.canWithdraw && summary?.withdrawBlockers?.length && !summary.openRequest ? (
          <ul style={{ ...muted, margin: "0 0 8px", paddingLeft: 18 }}>
            {summary.withdrawBlockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        ) : null}
        {isAdmin ? (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <input
              className={styles.input}
              style={{ maxWidth: 260 }}
              inputMode="decimal"
              placeholder={`Full balance (${formatMoney(summary?.availableBalance ?? 0)})`}
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              disabled={!summary?.canWithdraw}
            />
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={submitWithdraw}
              disabled={withdrawMutation.isPending || !summary?.canWithdraw}
            >
              {withdrawMutation.isPending ? "Requesting…" : "Request withdrawal"}
            </button>
          </div>
        ) : (
          <p style={muted}>Only the gym admin can withdraw.</p>
        )}
      </div>

      {/* Requests */}
      <div style={{ padding: "18px 22px 0" }}>
        <label className={styles.formLabel}>Withdrawal requests</label>
        {!requests?.length ? (
          <p style={muted}>No withdrawals yet.</p>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {requests.map((r) => (
              <div key={r.id} style={box}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <div>
                    <p style={{ margin: 0, fontWeight: 700 }}>
                      {formatMoney(r.amount)} <StatusPill status={r.status} />
                    </p>
                    <span style={muted}>
                      {fmtDate(r.createdAt)} · to {r.payoutTargetSnapshot || "—"}
                      {r.utr ? ` · UTR ${r.utr}` : ""}
                      {r.failureReason ? ` · ${r.failureReason}` : ""}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      onClick={() => setOpenTimeline(openTimeline === r.id ? null : r.id)}
                    >
                      {openTimeline === r.id ? "Hide" : "Track"}
                    </button>
                    {isAdmin && r.status === "PENDING" ? (
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        disabled={cancelMutation.isPending}
                        onClick={() => cancelMutation.mutate(r.id)}
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </div>
                {openTimeline === r.id ? <PayoutTimeline request={r} /> : null}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Statement */}
      <div style={{ padding: "18px 22px 22px" }}>
        <label className={styles.formLabel}>Statement</label>
        <LedgerTable rows={ledger?.items || []} formatMoney={formatMoney} />
        {ledger && ledger.total > ledger.limit ? (
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
            <button
              type="button"
              className={styles.btnSecondary}
              disabled={ledgerPage <= 1}
              onClick={() => setLedgerPage((p) => p - 1)}
            >
              Newer
            </button>
            <span style={muted}>
              Page {ledgerPage} of {Math.ceil(ledger.total / ledger.limit)}
            </span>
            <button
              type="button"
              className={styles.btnSecondary}
              disabled={ledgerPage * ledger.limit >= ledger.total}
              onClick={() => setLedgerPage((p) => p + 1)}
            >
              Older
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function LedgerTable({
  rows,
  formatMoney,
}: {
  rows: LedgerRow[];
  formatMoney: (n: number) => string;
}) {
  if (!rows.length) return <p style={muted}>No entries yet.</p>;
  const th: React.CSSProperties = {
    textAlign: "left",
    padding: "6px 8px",
    fontSize: "0.72rem",
    textTransform: "uppercase",
    color: "var(--text-2)",
    borderBottom: "1px solid var(--border)",
  };
  const td: React.CSSProperties = {
    padding: "8px",
    fontSize: "0.85rem",
    borderBottom: "1px solid var(--border)",
    verticalAlign: "top",
  };
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={th}>Date</th>
            <th style={th}>Entry</th>
            <th style={th}>Fees</th>
            <th style={{ ...th, textAlign: "right" }}>Amount</th>
            <th style={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const fees = (r.gatewayFee || 0) + (r.gatewayTax || 0);
            return (
              <tr key={r.id}>
                <td style={td}>{fmtDate(r.createdAt)}</td>
                <td style={td}>
                  {LEDGER_REASON[r.reason] || r.reason}
                  {r.memberName ? ` · ${r.memberName}` : ""}
                  {r.note ? <div style={muted}>{r.note}</div> : null}
                </td>
                <td style={td}>
                  {r.type === "CREDIT" && r.grossAmount != null ? (
                    <span style={muted}>
                      {formatMoney(r.grossAmount)} − {r.feeResolved ? formatMoney(fees) : "fee pending"}
                      {r.feeEstimated ? " (est.)" : ""}
                      {r.platformFee ? ` − ${formatMoney(r.platformFee)} platform` : ""}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td
                  style={{
                    ...td,
                    textAlign: "right",
                    fontWeight: 700,
                    color: r.type === "CREDIT" ? "#1b7f43" : "#b3261e",
                  }}
                >
                  {r.type === "CREDIT" ? "+" : "−"}
                  {formatMoney(r.amount)}
                </td>
                <td style={td}>
                  <StatusPill status={r.status} />
                  {r.status === "HELD" && r.availableAt ? (
                    <div style={muted}>until {fmtDate(r.availableAt)}</div>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
