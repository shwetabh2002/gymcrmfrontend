import type { Metadata } from "next";
import "./globals.css";
import Providers from "./providers";
import EnvBanner from "./(app)/components/EnvBanner";

export const metadata: Metadata = {
  title: "GymFlow",
  description:
    "Gym membership software — renewals, payments, and members in one place.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <EnvBanner />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}