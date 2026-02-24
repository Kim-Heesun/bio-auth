"use client";

import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-col min-h-dvh bg-[#0a0e1a] relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-120px] left-1/2 -translate-x-1/2 w-[400px] h-[400px] rounded-full bg-blue-600/10 blur-3xl" />
        <div className="absolute bottom-[-80px] right-[-60px] w-[300px] h-[300px] rounded-full bg-blue-500/5 blur-2xl" />
        <div className="absolute top-1/2 left-[-80px] w-[200px] h-[200px] rounded-full bg-indigo-500/5 blur-2xl" />
      </div>

      {/* Grid overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(#3b82f6 1px, transparent 1px), linear-gradient(90deg, #3b82f6 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 pt-14 pb-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center shadow-lg shadow-blue-500/30">
            <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 text-white">
              <path
                d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z"
                fill="currentColor"
              />
            </svg>
          </div>
          <span className="font-semibold text-slate-100 tracking-wide text-sm">
            BioAuth
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs text-slate-400">보안 연결됨</span>
        </div>
      </header>

      {/* Main content */}
      <div className="relative z-10 flex-1 flex flex-col px-6 pt-12">

        {/* Hero section */}
        <div className="flex flex-col items-center text-center mb-14 animate-fade-in-up" style={{ opacity: 0 }}>
          {/* Face scan icon */}
          <div className="relative mb-8">
            <div className="w-28 h-28 rounded-full border-2 border-blue-500/40 flex items-center justify-center animate-pulse-glow">
              <div className="w-24 h-24 rounded-full border border-blue-400/20 flex items-center justify-center">
                <svg
                  viewBox="0 0 80 80"
                  fill="none"
                  className="w-16 h-16"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  {/* Face outline */}
                  <ellipse cx="40" cy="38" rx="20" ry="22" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="4 2" />
                  {/* Eyes */}
                  <circle cx="33" cy="33" r="2.5" fill="#60a5fa" />
                  <circle cx="47" cy="33" r="2.5" fill="#60a5fa" />
                  {/* Nose */}
                  <path d="M40 36 L38 41 L42 41" stroke="#60a5fa" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  {/* Smile */}
                  <path d="M34 44 Q40 49 46 44" stroke="#60a5fa" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                  {/* Corner brackets */}
                  <path d="M16 20 L16 12 L24 12" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M64 20 L64 12 L56 12" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M16 60 L16 68 L24 68" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M64 60 L64 68 L56 68" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" />
                  {/* Scan line */}
                  <line x1="16" y1="40" x2="64" y2="40" stroke="#3b82f6" strokeWidth="0.8" strokeDasharray="2 2" opacity="0.6" />
                </svg>
              </div>
            </div>
            {/* Orbit ring */}
            <div className="absolute inset-0 rounded-full border border-blue-500/10 animate-spin-slow" style={{ transform: 'scale(1.3)' }} />
          </div>

          <h1 className="text-2xl font-bold text-slate-100 mb-3 tracking-tight">
            얼굴 생체 인증
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed max-w-[260px]">
            AI 기반 얼굴 인식으로 빠르고 안전하게<br />본인을 확인하세요
          </p>
        </div>

        {/* Security badges */}
        <div
          className="flex items-center justify-center gap-3 mb-12 animate-fade-in-up delay-200"
          style={{ opacity: 0 }}
        >
          <Badge icon="🔒" label="AES-256" />
          <Badge icon="🛡" label="ISO 인증" />
          <Badge icon="⚡" label="0.3초 인증" />
        </div>

        {/* Action buttons */}
        <div className="flex flex-col gap-4 animate-fade-in-up delay-300" style={{ opacity: 0 }}>
          <Link href="/register" className="block">
            <button className="w-full relative overflow-hidden rounded-2xl bg-blue-500 hover:bg-blue-600 active:scale-[0.98] transition-all duration-150 px-6 py-5 shadow-xl shadow-blue-500/25 cursor-pointer">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center">
                    <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6 text-white">
                      <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" fill="currentColor" />
                      <circle cx="19" cy="6" r="4" fill="white" />
                      <path d="M17.5 6h3M19 4.5v3" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </div>
                  <div className="text-left">
                    <p className="text-white font-semibold text-base">얼굴 등록</p>
                    <p className="text-blue-100/70 text-xs mt-0.5">처음 이용하시나요?</p>
                  </div>
                </div>
                <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-white/60">
                  <path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              {/* Shimmer effect */}
              <div className="absolute inset-0 -skew-x-12 bg-gradient-to-r from-transparent via-white/5 to-transparent translate-x-[-200%] hover:translate-x-[200%] transition-transform duration-700" />
            </button>
          </Link>

          <Link href="/auth" className="block">
            <button className="w-full relative overflow-hidden rounded-2xl bg-[#1a2235] border border-slate-700/50 hover:border-emerald-500/40 hover:bg-[#1f2a42] active:scale-[0.98] transition-all duration-150 px-6 py-5 cursor-pointer">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                    <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6 text-emerald-400">
                      <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z" fill="currentColor" opacity="0.2" />
                      <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                      <path d="M9 12l2 2 4-4" stroke="#10b981" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <div className="text-left">
                    <p className="text-slate-100 font-semibold text-base">인증 시작</p>
                    <p className="text-slate-400 text-xs mt-0.5">얼굴로 본인 확인</p>
                  </div>
                </div>
                <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-slate-500">
                  <path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </button>
          </Link>
        </div>

        {/* Info card */}
        <div
          className="mt-8 rounded-2xl bg-[#1a2235]/60 border border-slate-700/30 p-4 animate-fade-in-up delay-400"
          style={{ opacity: 0 }}
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 w-4 h-4 text-blue-400 flex-shrink-0">
              <svg viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" />
                <path d="M12 8v4M12 16h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              얼굴 데이터는 기기 내에서만 처리되며 외부 서버로 전송되지 않습니다. 개인정보보호법에 따라 안전하게 관리됩니다.
            </p>
          </div>
        </div>
      </div>

      {/* Bottom nav bar */}
      <footer className="relative z-10 px-6 pb-10 pt-4">
        <div className="flex items-center justify-center gap-2">
          <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 text-slate-500">
            <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.5" />
            <path d="M8 11V7a4 4 0 018 0v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <span className="text-xs text-slate-500">256-bit 암호화 보안 적용</span>
        </div>
      </footer>
    </main>
  );
}

function Badge({ icon, label }: { icon: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1a2235] border border-slate-700/40">
      <span className="text-xs">{icon}</span>
      <span className="text-xs text-slate-400 font-medium">{label}</span>
    </div>
  );
}
