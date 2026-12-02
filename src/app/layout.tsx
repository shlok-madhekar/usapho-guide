import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import localFont from "next/font/local";
import "katex/dist/katex.min.css";
import "./globals.css";
import { ProgressProvider } from "@/lib/progress";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider, ThemeScript } from "@/lib/theme";
import Tracker from "@/components/Tracker";

const dmSans = localFont({
  src: [
    { path: "../fonts/DMSans-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/DMSans-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/DMSans-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/DMSans-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://usapho.one"),
  title: { default: "USAPhO Guide", template: "%s · USAPhO Guide" },
  description:
    "Notes and problems for the F=ma exam and the US Physics Olympiad.",
  openGraph: { siteName: "USAPhO Guide", type: "website" },
  // X falls back to og:image, but shows it small unless asked for the large card
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className={dmSans.variable}>
        <ThemeProvider>
          <AuthProvider>
            <ProgressProvider>{children}</ProgressProvider>
          </AuthProvider>
        </ThemeProvider>
        {/* Vercel's analytics only exists on Vercel; the Cloudflare build skips it */}
        {process.env.CF_EXPORT !== "1" && <Analytics />}
        <Tracker />
      </body>
    </html>
  );
}
