import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BioAuth — 생체 인증",
  description: "안전한 얼굴 생체 인증 서비스",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0a0e1a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="dark">
      <body className="min-h-dvh bg-[#0a0e1a] text-slate-100 antialiased">
        <div className="mx-auto max-w-md min-h-dvh relative overflow-hidden">
          {children}
        </div>
      </body>
    </html>
  );
}
