import type { Metadata } from "next";
import { brand } from "@/config/brand";
import { Header } from "@/components/ui/Header";
import { Footer } from "@/components/ui/Footer";
import { ConsentBanner } from "@/components/user/ConsentBanner";
import "./globals.css";

export const metadata: Metadata = {
  title: `${brand.name} — ${brand.tagline}`,
  description: brand.description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body className="flex flex-col min-h-screen antialiased bg-bg text-text selection:bg-accent selection:text-accent-ink">
        <Header />
        <main className="flex-1 flex flex-col">{children}</main>
        <Footer />
        <ConsentBanner />
      </body>
    </html>
  );
}
