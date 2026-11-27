import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { ThemeProvider } from "next-themes";
import { SearchBox } from "@/components/search-box";
import { ThemeToggle } from "@/components/theme-toggle";
import { t } from "@/lib/messages";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "vietnamese"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: t("app.name"),
  description: t("app.description"),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
            <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2">
              <Link href="/" className="shrink-0 font-semibold">{t("app.name")}</Link>
              <div className="flex-1"><SearchBox placeholder={t("search.placeholder")} /></div>
              <ThemeToggle label={t("theme.toggle")} />
            </div>
          </header>
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
            {/* Why: cacheComponents is on; pages read the database per request, so they stream inside Suspense. */}
            <Suspense fallback={<p className="text-muted-foreground">…</p>}>{children}</Suspense>
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}
