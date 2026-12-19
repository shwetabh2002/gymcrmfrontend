import { API_CONFIG } from "@/config/config";
import { requestService } from "../request/requestServcie";

export type PayoutStatus =
  | "PENDING"
  | "PROCESSING"
  | "PAID"
  | "FAILED"
  | "REJECTED"
  | "CANCELLED";

export type WalletSummary = {
  heldBalance: number;
  availableBalance: number;
  pendingPayoutBalance: number;
  lifetimeGross: number;
  lifetimeGatewayFees: number;
  lifetimePlatformFees: number;
  lifetimeInflow: number;
  lifetimeOutflow: number;
  lifetimeReversed: number;
  nextReleaseAt: string | null;
  feesPending: number;
  holdDays: number;
  /** "3 days" in production, "10 minutes" on UAT. */
  holdLabel?: string;
  platformFeePercent: number;
  minPayout: number;
  cooldownHours: number;
  cooldownLabel?: string;
  payoutDriver: "RAZORPAYX" | "MANUAL";
  centralized: boolean;
  profileConfigured: boolean;
  payoutsBlockedUntil: string | null;
  openRequest: {
    id: string;
    status: PayoutStatus;
    amount: number;
    createdAt: string;
  } | null;
  canWithdraw: boolean;
  withdrawBlockers: string[];
};

export type PayoutProfile = {
  method: "UPI" | "BANK";
  accountHolderName: string | null;
  upiMasked: string | null;
  bankAccountLast4: string | null;
  ifscCode: string | null;
  bankName: string | null;
  isActive: boolean;
  payoutsBlockedUntil: string | null;
  lastChangedAt: string | null;
  lastChangedByName: string | null;
};

export type UpsertPayoutProfilePayload = {
  method: "UPI" | "BANK";
  accountHolderName: string;
  upiId?: string;
  bankAccountNumber?: string;
  ifscCode?: string;
  bankName?: string;
  currentPassword: string;
};

export type PayoutTimelineEntry = {
  status: string;
  at: string;
  byName: string | null;
  note: string | null;
};

export type PayoutRequest = {
  id: string;
  _id: string;
  companyId: string;
  companyName?: string | null;
  amount: number;
  status: PayoutStatus;
  payoutMethodSnapshot: string | null;
  payoutTargetSnapshot: string | null;
  accountHolderSnapshot: string | null;
  driver: "RAZORPAYX" | "MANUAL" | null;
  mode: string | null;
  providerRef: string | null;
  providerStatus: string | null;
  utr: string | null;
  payoutFee: number | null;
  payoutTax: number | null;
  attempts: number;
  lastError: string | null;
  failureReason: string | null;
  requestedByName: string | null;
  processedByName: string | null;
  approvedAt: string | null;
  completedAt: string | null;
  timeline: PayoutTimelineEntry[];
  createdAt: string;
  updatedAt: string;
};

export type LedgerRow = {
  id: string;
  type: "CREDIT" | "DEBIT";
  reason: string;
  status: "HELD" | "AVAILABLE" | "REVERSED" | "POSTED";
  amount: number;
  grossAmount: number | null;
  gatewayFee: number | null;
  gatewayTax: number | null;
  platformFee: number | null;
  feeResolved: boolean;
  feeEstimated: boolean;
  availableAt: string | null;
  releasedAt: string | null;
  externalRef: string;
  source: string | null;
  note: string | null;
  memberName: string | null;
  payoutRequestId: string | null;
  createdAt: string;
};

export type Paged<T> = { items: T[]; total: number; page: number; limit: number };

export type AdminWalletRow = {
  companyId: string;
  companyName: string | null;
  heldBalance: number;
  availableBalance: number;
  pendingPayoutBalance: number;
  lifetimeGross: number;
  lifetimeGatewayFees: number;
  lifetimePlatformFees: number;
  lifetimeOutflow: number;
  payoutTarget: string | null;
  payoutsBlockedUntil: string | null;
};

export type WalletAdminOverview = {
  totals: {
    held: number;
    available: number;
    pendingPayout: number;
    owedToGyms: number;
    gross: number;
    gatewayFees: number;
    platformFees: number;
    paidOut: number;
    gyms: number;
  };
  requests: Partial<Record<PayoutStatus, { count: number; amount: number }>>;
  thisMonth: { paid: number; payouts: number; payoutFees: number };
  stuckProcessing: number;
  config: {
    centralized: boolean;
    driver: "RAZORPAYX" | "MANUAL";
    razorpayxConfigured: boolean;
    razorpayxWebhookSecretSet: boolean;
    holdDays: number;
    holdLabel?: string;
    cooldownHours: number;
    minPayout: number;
    platformFeePercent: number;
  };
};

const W = API_CONFIG.WALLET;

export const walletApi = {
  summary: () => requestService.get<WalletSummary>(W.SUMMARY),
  ledger: (page = 1, limit = 25) =>
    requestService.get<Paged<LedgerRow>>(W.LEDGER, { page, limit }),
  payoutProfile: () => requestService.get<PayoutProfile | null>(W.PAYOUT_PROFILE),
  upsertPayoutProfile: (payload: UpsertPayoutProfilePayload) =>
    requestService.post<PayoutProfile, UpsertPayoutProfilePayload>(
      W.PAYOUT_PROFILE,
      payload,
    ),
  withdraw: (amount?: number) =>
    requestService.post<PayoutRequest, { amount?: number }>(W.WITHDRAW, { amount }),
  payoutRequests: () => requestService.get<PayoutRequest[]>(W.PAYOUT_REQUESTS),
  cancel: (id: string) =>
    requestService.post<PayoutRequest, object>(W.CANCEL_REQUEST(id), {}),
};

export const walletAdminApi = {
  overview: () => requestService.get<WalletAdminOverview>(W.ADMIN_OVERVIEW),
  wallets: (page = 1, limit = 50) =>
    requestService.get<Paged<AdminWalletRow>>(W.ADMIN_WALLETS, { page, limit }),
  companyLedger: (companyId: string, page = 1, limit = 25) =>
    requestService.get<Paged<LedgerRow>>(W.ADMIN_COMPANY_LEDGER(companyId), {
      page,
      limit,
    }),
  requests: (status = "ALL", page = 1, limit = 25) =>
    requestService.get<Paged<PayoutRequest>>(W.ADMIN_REQUESTS, {
      status,
      page,
      limit,
    }),
  approve: (id: string) =>
    requestService.post<PayoutRequest, object>(W.ADMIN_APPROVE(id), {}),
  reject: (id: string, reason: string) =>
    requestService.post<PayoutRequest, { reason: string }>(W.ADMIN_REJECT(id), {
      reason,
    }),
  sync: (id: string) =>
    requestService.post<PayoutRequest, object>(W.ADMIN_SYNC(id), {}),
  settle: (id: string, body: { status: "PAID" | "FAILED"; utr?: string; reason?: string }) =>
    requestService.patch<PayoutRequest, typeof body>(W.ADMIN_SETTLE(id), body),
  sweep: () => requestService.post<unknown, object>(W.ADMIN_SWEEP, {}),
};
