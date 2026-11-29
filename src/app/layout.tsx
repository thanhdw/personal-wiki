import type { Metadata } from "next";
import { Be_Vietnam_Pro, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { ThemeProvider } from "next-themes";
import { SearchBox } from "@/components/search-box";
import { ThemeToggle } from "@/components/theme-toggle";
import { t } from "@/lib/messages";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({ variable: "--font-be-vietnam-pro", subsets: ["latin", "vietnamese"], weight: ["400", "500", "600", "700"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: t("app.name"),
  description: t("app.description"),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" suppressHydrationWarning className={`${beVietnamPro.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
            <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
              <Link href="/" className="shrink-0 text-lg font-semibold tracking-tight">{t("app.name")}</Link>
              <div className="flex-1"><SearchBox label={t("search.label")} placeholder={t("search.placeholder")} /></div>
              <ThemeToggle label={t("theme.toggle")} />
            </div>
          </header>
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
            {/* Why: cacheComponents is on; each data segment has loading.tsx so its page streams behind a skeleton. */}
            {children}
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}
