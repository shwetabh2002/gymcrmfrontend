"use client";

import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/lib/context/AuthContext";
import CompanySwitcher from "./CompanySwitcher";
import styles from "./Header.module.css";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard":     "Dashboard",
  "/users":         "Members",
  "/employees":     "Employees",
  "/locations":     "Locations",
  "/companies":     "Companies",
  "/platform":      "Platform",
  "/renewals":      "Expiry Follow-ups",
  "/dues":          "Partial dues",
  "/billing":       "Memberships & Payments",
  "/subscriptions": "Memberships & Payments",
  "/plans":         "Plans",
  "/payments":      "Memberships & Payments",
  "/invoices":      "Invoices",
  "/payment-settings": "Payment settings",
  "/settings/subscription": "Plan & billing",
  "/settings":      "Gym settings",
  "/activity-logs": "Activity log",
  "/profile":       "Profile",
};

export default function Header({ onMenu }: { onMenu?: () => void }) {
  const { logout, user } = useAuth();
  const router     = useRouter();
  const pathname   = usePathname();

  const pageTitle = PAGE_TITLES[pathname] ?? "Workspace";
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.menuBtn}
          onClick={onMenu}
          aria-label="Open menu"
        >
          ☰
        </button>
        <span className={styles.crumb}>Workspace</span>
        <span className={`${styles.slash} ${styles.crumb}`}>/</span>
        <span className={styles.page}>{pageTitle}</span>
      </div>
      <div className={styles.right}>
        {isSuperAdmin ? (
          <CompanySwitcher variant="header" />
        ) : (
          <div className={styles.status}>
            <span className={styles.statusDot} />
            Systems operational
          </div>
        )}
        <button
          className={styles.logoutBtn}
          onClick={handleLogout}
          aria-label="Logout"
          title="Logout"
        >
          <span className={styles.logoutIcon}>↩</span>
          <span className={styles.logoutText}>Logout</span>
        </button>
      </div>
    </header>
  );
}
