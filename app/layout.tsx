import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "@/styles/globals.css";
import { DirectionProvider } from "@/components/foundations/direction/direction";
import { Toaster } from "@/components/base/toast/toast";
import { AppShell } from "@/components/orderable/app-shell";
import { getPendingOrderCount } from "@/lib/data";
import { isWebAppConfigured } from "@/lib/env";
import { getServerSession } from "@/lib/session";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Orderable · WhatsApp orders, organized",
  description: "Turn messy WhatsApp conversations into organized, actionable orders.",
  icons: {
    icon: "/brand/logos/svg/orderable-symbol-blue.svg",
    shortcut: "/brand/logos/svg/orderable-symbol-blue.svg",
  },
};

const themeInitScript = `
  try {
    if (window.localStorage.getItem("boardui:theme") === "dark") {
      document.documentElement.classList.add("dark");
    }
  } catch {}
`;

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = isWebAppConfigured() ? await getServerSession() : null;
  const pendingCount = session ? await getPendingOrderCount(session.user.id).catch(() => 0) : 0;

  return (
    <html lang="en-US" dir="ltr" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <DirectionProvider locale="en-US">
          <AppShell user={session?.user ?? null} pendingCount={pendingCount}>
            {children}
          </AppShell>
          <Toaster />
        </DirectionProvider>
      </body>
    </html>
  );
}
