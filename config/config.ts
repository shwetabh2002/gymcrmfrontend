// @/config/config — all API route constants
// Centralised so any endpoint change is a one-line edit

export const API_CONFIG = {
  AUTH: {
    ADMIN_LOGIN: "/auth/admin/login",
    ADMIN_LOGOUT: "/auth/logout",
    REFRESH_TOKEN: "/auth/refresh",
  },

  COMPANIES: {
    BASE: "/companies",
    SIGNUP: "/companies/signup",
    ONBOARD: "/companies/onboard",
    SELECT: (id: string) => `/companies/${id}/select`,
    CLEAR_ACTIVE: "/companies/active/clear",
    COUNTRY: (id: string) => `/companies/${id}/country`,
  },

  LOCATIONS: {
    BASE: "/locations",
    BY_ID: (id: string) => `/locations/${id}`,
    SELECT: (id: string) => `/locations/${id}/select`,
    CLEAR_ACTIVE: "/locations/active/clear",
  },

  MEMBERS: {
    BASE: "/members",
    BY_ID: (id: string) => `/members/${id}`,
    PHOTO: (id: string) => `/members/${id}/photo`,
    CHECKOUT: "/members/checkout",
    CHECKOUT_BY_ID: (sessionId: string) => `/members/checkout/${sessionId}`,
    CHECKOUT_RESEND: (sessionId: string) =>
      `/members/checkout/${sessionId}/resend`,
    CHECKOUT_CANCEL: (sessionId: string) =>
      `/members/checkout/${sessionId}/cancel`,
  },

  PLANS: {
    BASE: "/subscription-plans",
    BY_ID: (id: string) => `/subscription-plans/${id}`,
  },

  MEMBER_SUBSCRIPTIONS: {
    BASE: "/member-subscriptions",
    BY_ID: (id: string) => `/member-subscriptions/${id}`,
    BY_MEMBER: (memberId: string) => `/member-subscriptions/member/${memberId}`,
    ADD_PAYMENT: (id: string) => `/member-subscriptions/${id}/payment`,
  },

  PAYMENTS: {
    BASE: "/payments",
    BY_ID: (id: string) => `/payments/${id}`,
    BY_MEMBER: (memberId: string) => `/payments/member/${memberId}`,
    BY_SUBSCRIPTION: (subscriptionId: string) =>
      `/payments/subscription/${subscriptionId}`,
    PROOF: (id: string) => `/payments/${id}/proof`,
    PROVIDER: "/payment-provider",
    PROVIDER_CONNECT: "/payment-provider/razorpay/connect",
    PROVIDER_DISCONNECT: "/payment-provider/razorpay/disconnect",
    AUTOPAY_RUN: "/autopay/run",
    AUTOPAY_MANDATE: (subscriptionId: string) =>
      `/autopay/mandate/${subscriptionId}`,
    AUTOPAY_MANDATE_CANCEL: (subscriptionId: string) =>
      `/autopay/mandate/${subscriptionId}/cancel`,
  },

  WALLET: {
    SUMMARY: "/wallet/summary",
    LEDGER: "/wallet/ledger",
    PAYOUT_PROFILE: "/wallet/payout-profile",
    WITHDRAW: "/wallet/withdraw",
    PAYOUT_REQUESTS: "/wallet/payout-requests",
    CANCEL_REQUEST: (id: string) => `/wallet/payout-requests/${id}/cancel`,
    ADMIN_OVERVIEW: "/wallet/admin/overview",
    ADMIN_WALLETS: "/wallet/admin/wallets",
    ADMIN_COMPANY_LEDGER: (companyId: string) =>
      `/wallet/admin/companies/${companyId}/ledger`,
    ADMIN_REQUESTS: "/wallet/admin/payout-requests",
    ADMIN_APPROVE: (id: string) => `/wallet/admin/payout-requests/${id}/approve`,
    ADMIN_REJECT: (id: string) => `/wallet/admin/payout-requests/${id}/reject`,
    ADMIN_SYNC: (id: string) => `/wallet/admin/payout-requests/${id}/sync`,
    ADMIN_SETTLE: (id: string) => `/wallet/admin/payout-requests/${id}`,
    ADMIN_SWEEP: "/wallet/admin/sweep",
  },

  INVOICES: {
    BASE: "/invoices",
    BY_ID: (id: string) => `/invoices/${id}`,
    BY_MEMBER: (memberId: string) => `/invoices/member/${memberId}`,
    BY_SUBSCRIPTION: (subscriptionId: string) =>
      `/invoices/subscription/${subscriptionId}`,
  },

  ANALYTICS: {
    DASHBOARD: "/analytics/dashboard",
    MEMBERS: "/analytics/members",
    REVENUE: "/analytics/revenue",
    SUBSCRIPTIONS: "/analytics/subscriptions",
    PAYMENT_TRENDS: "/analytics/payment-trends",
  },

  RENEWALS: {
    QUEUE: "/renewals/queue",
    QUEUE_COUNTS: "/renewals/queue/counts",
    FOLLOW_UP: (subscriptionId: string) =>
      `/renewals/${subscriptionId}/follow-up`,
  },

  DUES: {
    QUEUE: "/dues/queue",
    REMINDER: (subscriptionId: string) => `/dues/${subscriptionId}/reminder`,
  },

  EMPLOYEES: {
    BASE: "/employees",
    BY_ID: (id: string) => `/employees/${id}`,
    PHOTO: (id: string) => `/employees/${id}/photo`,
  },

  GYM_SETTINGS: {
    BASE: "/gym-settings",
    UPLOAD: "/gym-settings/upload",
  },

  WHATSAPP: {
    STATUS: "/whatsapp",
    CLOUD: "/whatsapp/cloud",
    CLICK_TO_CHAT: "/whatsapp/click-to-chat",
    DISCONNECT: "/whatsapp/disconnect",
    MESSAGES: "/whatsapp/messages",
  },

  SUBSCRIPTION: {
    BASE: "/subscription",
    PLANS: "/subscription/plans",
    INVOICES: "/subscription/invoices",
    PLAN: "/subscription/plan",
    CUSTOM_INQUIRY: "/subscription/custom-inquiry",
    MANDATE: "/subscription/mandate",
    VERIFY_CHECKOUT: "/subscription/verify-checkout",
    CANCEL: "/subscription/cancel",
    RESUME: "/subscription/resume",
  },

  PLATFORM: {
    OVERVIEW: "/platform/overview",
    COMPANIES: "/platform/companies",
    COMPANY_INVOICES: (companyId: string) =>
      `/platform/companies/${companyId}/invoices`,
    EXTEND_TRIAL: (companyId: string) =>
      `/platform/companies/${companyId}/extend-trial`,
    ACTIVITY: "/platform/activity",
    PLANS: "/platform/plans",
    INQUIRIES: "/platform/inquiries",
    INQUIRY: (id: string) => `/platform/inquiries/${id}`,
    RUN_BILLING: "/platform/billing/run",
    RAZORPAY_SETUP: "/platform/razorpay-setup",
  },

  ACTIVITY_LOGS: {
    BASE: "/activity-logs",
    STATUS: "/activity-logs/status",
  },

  EMAIL_TEMPLATES: {
    BASE: "/email-templates",
    BY_TYPE: (type: string) => `/email-templates/${type}`,
    PREVIEW: (type: string) => `/email-templates/${type}/preview`,
    RESET: (type: string) => `/email-templates/${type}/reset`,
  },
} as const;
