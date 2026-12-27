"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { subscriptionApi } from "@/services/subscription/subscription.api";
import { useAuth } from "@/lib/context/AuthContext";
import { canEditGymSettings } from "@/lib/rbac";

/**
 * Tells a gym where it stands with us, on every screen.
 *
 * Shown for the whole trial (days left + pay CTA), when payment fails, and
 * once the account is read-only. Silent only while the subscription is healthy ACTIVE.
 */
export default function SubscriptionBanner() {
  const { user, isAuthenticated } = useAuth();

  const { data } = useQuery({
    queryKey: ["subscription", "banner"],
    queryFn: subscriptionApi.mine,
    enabled: Boolean(isAuthenticated && user?.companyId),
    // Cheap and quiet: this only needs to be roughly current.
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  if (!data) return null;

  // Paying for the gym's plan is the owner's job. Other staff only need to
  // know when the account is read-only, and who can fix it.
  const canManage =
    user?.role === "SUPER_ADMIN" ||
    canEditGymSettings(user?.role, user?.permissions);
  const tone = resolveTone(data);
  if (!tone) return null;
  const readOnly = data.status === "READ_ONLY" || data.status === "CANCELLED";
  if (!canManage && !readOnly) return null;

  return (
    <div
      role="status"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        flexWrap: "wrap",
        padding: "10px 18px",
        borderRadius: 8,
        margin: "0 0 16px",
        background: tone.background,
        color: tone.color,
        border: `1px solid ${tone.border}`,
        fontSize: "0.9rem",
      }}
    >
      <span style={{ fontWeight: 600 }}>{tone.title}</span>
      <span style={{ opacity: 0.9 }}>
        {canManage ? tone.detail : "Ask your gym owner to renew the plan."}
      </span>
      {canManage ? (
      <Link
        href="/settings/subscription"
        style={{
          marginLeft: "auto",
          padding: "5px 14px",
          borderRadius: 6,
          background: tone.color,
          color: tone.background,
          fontWeight: 600,
          fontSize: "0.85rem",
          textDecoration: "none",
          whiteSpace: "nowrap",
        }}
      >
        {tone.cta}
      </Link>
      ) : null}
    </div>
  );
}

type Tone = {
  title: string;
  detail: string;
  cta: string;
  background: string;
  color: string;
  border: string;
};

/** Null means "nothing worth interrupting them for". */
function resolveTone(data: {
  status: string;
  trialDaysLeft: number | null;
  planName: string;
  lastFailureReason: string | null;
}): Tone | null {
  if (data.status === "READ_ONLY" || data.status === "CANCELLED") {
    return {
      title:
        data.status === "CANCELLED"
          ? "Subscription cancelled"
          : "Your trial has ended",
      detail:
        "Your data is safe and still readable. Pay for your GymFlow plan to add members and take payments again.",
      cta: "Set up billing",
      background: "#fdeaea",
      color: "#b3261e",
      border: "#f5c2c0",
    };
  }

  if (data.status === "PAST_DUE") {
    return {
      title: "GymFlow plan payment could not be collected",
      detail:
        data.lastFailureReason ||
        "We will retry shortly. Pay once or set up plan Autopay to avoid interruption.",
      cta: "Fix payment",
      background: "#fff4e0",
      color: "#b26a00",
      border: "#f2d9a8",
    };
  }

  if (data.status === "TRIALING") {
    const days = data.trialDaysLeft ?? 0;
    const urgent = days <= 5;
    return {
      title:
        days <= 0
          ? "Your trial ends today"
          : `Free trial · ${days} day${days === 1 ? "" : "s"} left`,
      detail: urgent
        ? `${data.planName} plan for your gym. Pay for it now (once, or with plan Autopay) so nothing stops when the trial ends.`
        : `${data.planName} plan for your gym. Pay for it anytime before the trial ends — once, or with plan Autopay.`,
      cta: "View plan & pay",
      background: urgent ? "#fff4e0" : "#eef4ff",
      color: urgent ? "#b26a00" : "#1b4fd8",
      border: urgent ? "#f2d9a8" : "#cddcfb",
    };
  }

  if (data.status === "ACTIVE") {
    return null;
  }

  return null;
}
