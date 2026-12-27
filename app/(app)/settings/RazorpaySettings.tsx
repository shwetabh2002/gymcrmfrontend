"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/context/AuthContext";
import { paymentProviderApi } from "@/services/payments/provider.api";
import styles from "../profile/Profile.module.css";
import ComingSoonCard from "./ComingSoonCard";
import { useGymSettings } from "@/services/gym-settings/gym-settings.hooks";
import { subscriptionApi } from "@/services/subscription/subscription.api";

export default function RazorpaySettings() {
  const { user } = useAuth();
  const isSuper = user?.role === "SUPER_ADMIN";
  const companyId = user?.companyId ?? null;
  const { data: gymSettings, isLoading: gymLoading } = useGymSettings(
    !!companyId,
  );
  const { data: sub } = useQuery({
    queryKey: ["subscription", companyId],
    queryFn: subscriptionApi.mine,
    enabled: !!companyId,
  });
  const unlocked =
    gymSettings?.razorpayEntitled === true ||
    gymSettings?.featureRazorpayUnlocked === true ||
    gymSettings?.featureAutopayUnlocked === true ||
    (sub?.features ?? []).includes("AUTOPAY");

  const {
    data: status,
    isLoading: loading,
    error: queryError,
  } = useQuery({
    queryKey: ["payment-provider", companyId],
    queryFn: paymentProviderApi.getStatus,
    enabled: !!companyId && unlocked,
  });

  if (gymLoading) {
    return (
      <section className={styles.card} style={{ marginTop: 20 }}>
        <p style={{ padding: 16, color: "var(--text-3)" }}>Loading…</p>
      </section>
    );
  }

  if (!unlocked) {
    return (
      <ComingSoonCard
        title="Online payments"
        description={
          isSuper
            ? "Online payments are locked for this gym. Unlock them in Platform unlocks above."
            : "Online payments are not enabled for this gym yet. Ask the platform admin to unlock them. You never need to connect your own Razorpay."
        }
      />
    );
  }

  const ready = !!status?.centralizedReady || !!status?.connected;
  const displayError =
    (queryError as any)?.response?.data?.message ||
    (queryError ? "Failed to load payment provider" : "");

  return (
    <section className={styles.card} style={{ marginTop: 20 }}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>
          <span className={styles.cardTitleBar} />
          Online payments
        </h2>
        <span className={styles.cardBadge}>
          {ready ? "Platform managed" : "Not ready"}
        </span>
      </div>
      <p
        className={styles.pageDesc}
        style={{ margin: "0", padding: "12px 22px 0" }}
      >
        {ready
          ? "Members pay online (QR / payment link, and UPI Autopay if it is on) into the platform Razorpay account. Each payment is credited to this gym's wallet, held briefly while Razorpay settles it, and then you can withdraw it to your bank / UPI from Wallet & Withdrawals. Nothing to connect on your side."
          : isSuper
            ? "Platform Razorpay keys are missing on the server (PLATFORM_RAZORPAY_KEY_ID / PLATFORM_RAZORPAY_KEY_SECRET). Online member payments cannot start until they are set."
            : "Online payments are not set up on the platform yet. Ask the platform admin."}
      </p>

      {loading ? (
        <p style={{ padding: "16px 22px", color: "var(--text-2)" }}>Loading…</p>
      ) : (
        <div className={styles.formGrid}>
          {displayError ? (
            <p style={{ color: "#f87171", gridColumn: "1 / -1" }}>
              {displayError}
            </p>
          ) : null}

          <div>
            <label className={styles.formLabel}>Collection mode</label>
            <p style={{ color: "var(--text-1)" }}>Platform-managed</p>
          </div>
          <div>
            <label className={styles.formLabel}>Status</label>
            <p style={{ color: "var(--text-1)" }}>
              {ready ? "Ready" : "Waiting for platform setup"}
            </p>
          </div>

          {ready ? (
            <div style={{ gridColumn: "1 / -1" }}>
              <label className={styles.formLabel}>UPI Autopay mandates</label>
              <p style={{ color: "var(--text-1)", margin: "0 0 4px" }}>
                {gymSettings?.autopayEnabled
                  ? "On — members approve a UPI mandate once, renewals are then debited automatically and credited to this gym wallet."
                  : "Off for this gym. Turn it on in the UPI Autopay card below if you want recurring renewals."}
              </p>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
