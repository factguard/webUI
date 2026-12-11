import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "./globals.css";
import { FactGuardProvider } from "@/context/FactGuardContext";
import { AppShell } from "@/components/AppShell";

const notoSansKr = Noto_Sans_KR({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans-kr",
  display: "swap",
});

export const metadata: Metadata = {
  title: "서울 팩트가드 | Seoul FactGuard",
  description:
    "Visit Seoul · KASI 공휴일 · ODsay 경로 MCP 연동 기반 서울 여행 일정·운영시간 결정론적 검증 웹앱",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F8FAFC",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className={notoSansKr.variable}>
      <body className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans antialiased">
        <FactGuardProvider>
          <AppShell>{children}</AppShell>
        </FactGuardProvider>
      </body>
    </html>
  );
}
