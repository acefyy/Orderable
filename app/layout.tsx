import type { Metadata } from "next";
import "@/styles/globals.css";
import { DirectionProvider } from "@/components/foundations/direction/direction";
import { AppShell } from "@/components/orderable/app-shell";
import { isDatabaseConfigured } from "@/lib/db";

export const metadata: Metadata = {
  title: "Orderable · WhatsApp orders, organized",
  description: "Turn messy WhatsApp conversations into organized, actionable orders.",
  icons: {
    icon: "/brand/favicon.svg",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-US" dir="ltr">
      <body>
        <DirectionProvider locale="en-US">
          <AppShell demoMode={!isDatabaseConfigured}>{children}</AppShell>
        </DirectionProvider>
      </body>
    </html>
  );
}
