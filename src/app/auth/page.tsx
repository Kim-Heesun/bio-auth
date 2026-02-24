"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import type { FaceData } from "@/components/FaceCamera";
import {
  fetchAllEnrollments,
  findBestMatch,
  type MatchResult,
  AUTH_PASS_THRESHOLD,
} from "@/lib/supabase";

const FaceCamera = dynamic(() => import("@/components/FaceCamera"), { ssr: false });

type Step = "ready" | "scanning" | "verifying" | "success" | "fail";
const REQUIRED_DETECT_SECS = 1.5;

export default function AuthPage() {
  const [step,        setStep]       = useState<Step>("ready");
  const [faceData,    setFaceData]   = useState<FaceData | null>(null);
  const [elapsed,     setElapsed]    = useState(0);
  const [dots,        setDots]       = useState(0);
  const [matchResult, setMatchResult]= useState<MatchResult | null>(null);
  const [verifyError, setVerifyError]= useState("");
  const firstDetectRef               = useRef<number | null>(null);
  const advancedRef                  = useRef(false);
  const lastDescriptorRef            = useRef<Float32Array | null>(null);

  useEffect(() => {
    if (step === "verifying") {
      const id = setInterval(() => setDots((d) => (d + 1) % 4), 500);
      return () => clearInterval(id);
    }
  }, [step]);

  // ── 얼굴 감지 콜백 ─────────────────────────────────────────────────────────
  const handleFaceUpdate = useCallback((data: FaceData | null) => {
    setFaceData(data);
    if (step !== "scanning") return;

    if (!data) {
      firstDetectRef.current = null;
      setElapsed(0);
      return;
    }
    if (data.descriptor) lastDescriptorRef.current = data.descriptor;

    if (!firstDetectRef.current) firstDetectRef.current = Date.now();
    const secs = (Date.now() - firstDetectRef.current) / 1000;
    setElapsed(Math.min(secs, REQUIRED_DETECT_SECS));

    if (secs >= REQUIRED_DETECT_SECS && !advancedRef.current) {
      advancedRef.current = true;
      setStep("verifying");
      runVerification();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // ── Supabase에서 전체 조회 → 베스트 매칭 ──────────────────────────────────
  const runVerification = async () => {
    const descriptor = lastDescriptorRef.current;
    if (!descriptor) {
      setVerifyError("얼굴 특징 데이터를 추출하지 못했습니다");
      setStep("fail");
      return;
    }

    const { data: enrollments, error } = await fetchAllEnrollments();
    if (error) {
      setVerifyError(`DB 조회 실패: ${error}`);
      setStep("fail");
      return;
    }
    if (enrollments.length === 0) {
      setVerifyError("등록된 얼굴이 없습니다. 먼저 얼굴을 등록해 주세요.");
      setStep("fail");
      return;
    }

    // 시각적 검증 애니메이션을 위해 최소 1.5초 대기
    await new Promise((r) => setTimeout(r, 1500));

    const result = findBestMatch(descriptor, enrollments);
    if (!result) {
      setVerifyError("매칭 결과를 계산할 수 없습니다");
      setStep("fail");
      return;
    }

    setMatchResult(result);
    setStep(result.passed ? "success" : "fail");
  };

  const resetToReady = () => {
    advancedRef.current    = false;
    firstDetectRef.current = null;
    lastDescriptorRef.current = null;
    setElapsed(0);
    setFaceData(null);
    setMatchResult(null);
    setVerifyError("");
    setStep("ready");
  };

  return (
    <main className="flex flex-col min-h-dvh bg-[#0a0e1a] relative overflow-hidden">
      <div className="absolute top-[-60px] left-1/2 -translate-x-1/2 w-[320px] h-[320px] rounded-full bg-emerald-600/6 blur-3xl pointer-events-none" />

      {/* Header */}
      <header className="relative z-10 flex items-center gap-4 px-6 pt-14 pb-4">
        <Link href="/">
          <button className="w-9 h-9 rounded-xl bg-[#1a2235] border border-slate-700/50 flex items-center justify-center active:scale-95 transition-transform cursor-pointer">
            <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 text-slate-300">
              <path d="M19 12H5M12 5l-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </Link>
        <div>
          <h1 className="text-base font-semibold text-slate-100">인증 시작</h1>
          <p className="text-xs text-slate-400 mt-0.5">Face Verification</p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs text-slate-400">보안 연결</span>
        </div>
      </header>

      <div className="relative z-10 flex-1 flex flex-col px-6 overflow-y-auto">
        {step === "ready"     && <ReadyStep onStart={() => { advancedRef.current = false; setStep("scanning"); }} />}
        {step === "scanning"  && (
          <ScanningStep
            faceData={faceData}
            elapsed={elapsed}
            required={REQUIRED_DETECT_SECS}
            onFaceUpdate={handleFaceUpdate}
          />
        )}
        {step === "verifying" && <VerifyingStep dots={dots} faceData={faceData} />}
        {step === "success"   && matchResult && <SuccessStep result={matchResult} />}
        {step === "fail"      && <FailStep message={verifyError} matchResult={matchResult} onRetry={resetToReady} />}
      </div>
    </main>
  );
}

// ─── Ready ────────────────────────────────────────────────────────────────────
function ReadyStep({ onStart }: { onStart: () => void }) {
  return (
    <div className="flex flex-col flex-1 items-center justify-between py-4">
      <div className="flex-1 flex items-center justify-center w-full py-6">
        <div className="relative w-56 h-72 rounded-3xl bg-[#0d1526] border border-slate-700/50 flex items-center justify-center overflow-hidden">
          <svg viewBox="0 0 120 150" fill="none" className="w-32 h-40 opacity-12">
            <ellipse cx="60" cy="60" rx="30" ry="34" fill="#94a3b8" />
            <rect x="22" y="87" width="76" height="63" rx="38" fill="#94a3b8" />
          </svg>
          <div className="absolute inset-8 rounded-[45%] border-2 border-dashed border-blue-400/25" />
          {["top-4 left-4 border-t-2 border-l-2", "top-4 right-4 border-t-2 border-r-2",
            "bottom-4 left-4 border-b-2 border-l-2", "bottom-4 right-4 border-b-2 border-r-2"].map((c) => (
            <div key={c} className={`absolute w-7 h-7 border-blue-400/50 ${c}`} />
          ))}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-500/20">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
            <span className="text-[10px] text-blue-300 font-medium">대기 중</span>
          </div>
        </div>
      </div>

      <div className="w-full text-center mb-4">
        <p className="text-sm text-slate-400 mb-0.5">얼굴을 프레임 안에 위치시키세요</p>
        <p className="text-xs text-slate-500">Supabase에 등록된 데이터와 비교합니다</p>
      </div>

      <div className="w-full flex flex-col gap-3 pb-6">
        <button onClick={onStart} className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] py-4 text-white font-semibold text-base shadow-xl shadow-emerald-500/25 cursor-pointer transition-all">
          인증 시작
        </button>
        <div className="flex items-center justify-center gap-4 py-1">
          {[["🔒","128D 벡터 비교"], ["📊","일치율 80% 이상"]].map(([icon, label]) => (
            <div key={label} className="flex items-center gap-1.5">
              <span className="text-xs">{icon}</span>
              <span className="text-xs text-slate-500">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Scanning ─────────────────────────────────────────────────────────────────
function ScanningStep({
  faceData, elapsed, required, onFaceUpdate,
}: {
  faceData: FaceData | null;
  elapsed: number;
  required: number;
  onFaceUpdate: (d: FaceData | null) => void;
}) {
  const detected = !!faceData;
  const hasDesc  = !!faceData?.descriptor;
  const confPct  = faceData ? (faceData.confidence * 100).toFixed(1) : null;
  const fillPct  = Math.min((elapsed / required) * 100, 100);

  return (
    <div className="flex flex-col flex-1 py-2 gap-4">
      <FaceCamera
        onFaceUpdate={onFaceUpdate}
        showLandmarks
        withDescriptor
        active
        className="w-full rounded-2xl"
        style={{ aspectRatio: "3/4" } as React.CSSProperties}
      />

      {/* Status */}
      <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-medium transition-all ${
        detected ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                 : "bg-slate-800/60 border-slate-700/40 text-slate-400"
      }`}>
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${detected ? "bg-emerald-400 animate-pulse" : "bg-slate-500"}`} />
        <span className="flex-1">
          {!detected  && "얼굴을 카메라 앞에 위치시켜 주세요"}
          {detected && !hasDesc && "128D 특징 벡터 추출 중..."}
          {detected && hasDesc  && "벡터 추출 완료 — 유지해 주세요"}
        </span>
        {confPct && <span className="font-mono text-blue-400">{confPct}%</span>}
      </div>

      {/* Live landmark data */}
      {detected && faceData && (
        <div className="rounded-2xl bg-[#111827] border border-slate-700/40 p-4 grid grid-cols-2 gap-2.5">
          {[
            { label: "눈 (Eyes)",    val: `${(faceData.regions.leftEye + faceData.regions.rightEye)}pt`, color: "#22d3ee" },
            { label: "코 (Nose)",   val: `${faceData.regions.nose}pt`,    color: "#94a3b8" },
            { label: "입 (Mouth)", val: `${faceData.regions.mouth}pt`,   color: "#f472b6" },
            { label: "눈썹 (Brows)",val: `${(faceData.regions.leftBrow + faceData.regions.rightBrow)}pt`, color: "#818cf8" },
            { label: "벡터 차원",   val: hasDesc ? "128D ✓" : "추출 중", color: hasDesc ? "#34d399" : "#60a5fa" },
            { label: "총 특징점",   val: `${faceData.landmarks}pt`,      color: "#60a5fa" },
          ].map(({ label, val, color }) => (
            <div key={label} className="flex items-center justify-between">
              <span className="text-[10px] text-slate-500">{label}</span>
              <span className="text-xs font-mono font-semibold" style={{ color }}>{val}</span>
            </div>
          ))}
        </div>
      )}

      {/* Progress */}
      <div className="rounded-2xl bg-[#111827] border border-slate-700/40 p-4">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-medium text-slate-300">인증 데이터 수집</span>
          <span className={`text-xs font-mono font-bold ${detected ? "text-emerald-400" : "text-slate-600"}`}>
            {fillPct.toFixed(0)}%
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-200"
            style={{
              width: `${fillPct}%`,
              background: detected ? "linear-gradient(90deg,#10b981,#34d399)" : "#374151",
            }}
          />
        </div>
        <p className="text-[10px] text-slate-500 mt-1.5">
          {detected
            ? `${required}초 유지 시 Supabase와 자동 비교 (${elapsed.toFixed(1)}s)`
            : "카메라에 얼굴을 비춰주세요"}
        </p>
      </div>
      <div className="pb-4" />
    </div>
  );
}

// ─── Verifying ────────────────────────────────────────────────────────────────
function VerifyingStep({ dots, faceData }: { dots: number; faceData: FaceData | null }) {
  return (
    <div className="flex flex-col flex-1 items-center justify-center text-center gap-8">
      <div className="relative w-28 h-28">
        <div className="absolute inset-0 rounded-full border-2 border-emerald-500/20 border-t-emerald-400 animate-spin" style={{ animationDuration: "1s" }} />
        <div className="absolute inset-2 rounded-full border-2 border-blue-500/15 border-r-blue-400 animate-spin" style={{ animationDirection: "reverse", animationDuration: "0.75s" }} />
        <div className="absolute inset-4 rounded-full border border-slate-600/30" />
        <div className="absolute inset-0 flex items-center justify-center">
          <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8">
            <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"
              fill="rgba(59,130,246,0.15)" stroke="#60a5fa" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-bold text-slate-100 mb-1">
          Supabase 대조 중{".".repeat(dots)}
        </h2>
        <p className="text-sm text-slate-400">128D 유클리드 거리 계산 중</p>
      </div>

      <div className="w-full rounded-2xl bg-[#111827] border border-slate-700/30 p-5 space-y-3.5">
        {[
          { label: "128D 벡터 추출",   delay: "0s"   },
          { label: "DB 등록 데이터 조회", delay: "0.4s" },
          { label: "유클리드 거리 계산", delay: "0.8s" },
          { label: "일치율 80% 판정",   delay: "1.2s" },
        ].map(({ label, delay }) => (
          <div key={label} className="flex items-center gap-3">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" style={{ animationDelay: delay }} />
            <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400"
                style={{ animation: `authProgFill 2s ease-out ${delay} forwards`, width: "0%" }} />
            </div>
            <span className="text-[10px] text-slate-500 w-24 text-right">{label}</span>
          </div>
        ))}
        {faceData && (
          <p className="text-[10px] text-slate-500 pt-1 text-right font-mono">
            감지 신뢰도: {(faceData.confidence * 100).toFixed(1)}%
          </p>
        )}
      </div>

      <style>{`@keyframes authProgFill { from{width:0%} to{width:100%} }`}</style>
    </div>
  );
}

// ─── Success ──────────────────────────────────────────────────────────────────
function SuccessStep({ result }: { result: MatchResult }) {
  const pct      = result.matchPct;
  const barColor = pct >= 95 ? "#10b981" : pct >= 85 ? "#3b82f6" : "#f59e0b";

  return (
    <div className="flex flex-col flex-1 items-center justify-center text-center gap-8">
      {/* Icon */}
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-emerald-500/10 animate-ping" style={{ animationDuration: "1.5s" }} />
        <div className="relative w-28 h-28 rounded-full bg-emerald-500/15 border-2 border-emerald-500/40 flex items-center justify-center animate-success-pop">
          <svg viewBox="0 0 24 24" fill="none" className="w-14 h-14 text-emerald-400">
            <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>

      <div>
        <h2 className="text-2xl font-bold text-slate-100 mb-1">인증 성공!</h2>
        <p className="text-lg font-semibold text-blue-400 mb-1">{result.name}</p>
        <p className="text-sm text-slate-400">본인 확인이 완료되었습니다</p>
      </div>

      {/* Match percentage meter */}
      <div className="w-full rounded-2xl bg-[#1a2235] border border-emerald-500/20 p-5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">얼굴 일치율</span>
          <span className="text-2xl font-bold" style={{ color: barColor }}>{pct}%</span>
        </div>
        <div className="h-3 rounded-full bg-slate-800 overflow-hidden mb-1">
          <div
            className="h-full rounded-full transition-all duration-700 ease-out"
            style={{ width: `${pct}%`, backgroundColor: barColor, boxShadow: `0 0 12px ${barColor}80` }}
          />
        </div>
        <div className="flex items-center justify-between mt-1">
          <span className="text-[10px] text-slate-500">기준: {AUTH_PASS_THRESHOLD}%</span>
          <span className="text-[10px] text-slate-500 font-mono">거리: {result.distance.toFixed(4)}</span>
        </div>
      </div>

      {/* Auth details */}
      <div className="w-full rounded-2xl bg-[#1a2235] border border-slate-700/30 p-5 space-y-3">
        {[
          { icon: "👤", label: "인증자",    val: result.name,          color: "text-blue-300" },
          { icon: "📊", label: "일치율",    val: `${pct}%`,            color: "text-emerald-400" },
          { icon: "📐", label: "유클리드 거리", val: result.distance.toFixed(4), color: "text-purple-400" },
          { icon: "🔒", label: "인증 등급", val: pct >= 95 ? "최고" : pct >= 90 ? "높음" : "보통", color: "text-yellow-400" },
        ].map(({ icon, label, val, color }) => (
          <div key={label} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm">{icon}</span>
              <span className="text-sm text-slate-400">{label}</span>
            </div>
            <span className={`text-sm font-semibold ${color}`}>{val}</span>
          </div>
        ))}
      </div>

      <div className="w-full flex flex-col gap-3 pb-6">
        <button className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] py-4 text-white font-semibold text-base shadow-xl shadow-emerald-500/20 cursor-pointer transition-all">
          서비스 이용하기
        </button>
        <Link href="/" className="block">
          <button className="w-full rounded-2xl border border-slate-700/50 hover:border-slate-600 active:scale-[0.98] py-4 text-slate-300 font-medium text-base cursor-pointer transition-all">
            홈으로
          </button>
        </Link>
      </div>
    </div>
  );
}

// ─── Fail ─────────────────────────────────────────────────────────────────────
function FailStep({
  message, matchResult, onRetry,
}: {
  message: string;
  matchResult: MatchResult | null;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col flex-1 items-center justify-center text-center gap-8">
      <div className="w-28 h-28 rounded-full bg-red-500/10 border-2 border-red-500/30 flex items-center justify-center animate-success-pop">
        <svg viewBox="0 0 24 24" fill="none" className="w-14 h-14 text-red-400">
          <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </div>

      <div>
        <h2 className="text-2xl font-bold text-slate-100 mb-2">인증 실패</h2>
        {message
          ? <p className="text-sm text-red-400 max-w-[260px] leading-relaxed">{message}</p>
          : <p className="text-sm text-slate-400">일치율이 기준({AUTH_PASS_THRESHOLD}%)에 미치지 못했습니다</p>
        }
      </div>

      {/* Show match info even on failure */}
      {matchResult && !message && (
        <div className="w-full rounded-2xl bg-[#1a2235] border border-red-500/20 p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">인식 결과</span>
            <span className="text-xl font-bold text-red-400">{matchResult.matchPct}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden mb-3">
            <div
              className="h-full rounded-full"
              style={{ width: `${matchResult.matchPct}%`, backgroundColor: "#ef4444" }}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">최근접 인물</span>
              <span className="text-xs font-semibold text-slate-300">{matchResult.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">유클리드 거리</span>
              <span className="text-xs font-mono text-slate-400">{matchResult.distance.toFixed(4)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">인증 기준</span>
              <span className="text-xs font-mono text-red-400">
                {matchResult.matchPct}% &lt; {AUTH_PASS_THRESHOLD}%
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="w-full rounded-2xl bg-[#1a2235] border border-red-500/15 p-4 text-left">
        <p className="text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider">확인 사항</p>
        {["충분한 조명이 있는지 확인하세요", "카메라를 정면으로 바라봐 주세요", "등록 시와 비슷한 환경에서 시도해 주세요"].map((msg) => (
          <div key={msg} className="flex items-start gap-2 py-1">
            <div className="mt-1 w-1.5 h-1.5 rounded-full bg-red-400 flex-shrink-0" />
            <p className="text-xs text-slate-400">{msg}</p>
          </div>
        ))}
      </div>

      <div className="w-full flex flex-col gap-3 pb-6">
        <button onClick={onRetry} className="w-full rounded-2xl bg-blue-500 hover:bg-blue-600 active:scale-[0.98] py-4 text-white font-semibold text-base shadow-xl shadow-blue-500/20 cursor-pointer transition-all">
          다시 시도
        </button>
        <Link href="/" className="block">
          <button className="w-full rounded-2xl border border-slate-700/50 hover:border-slate-600 active:scale-[0.98] py-4 text-slate-300 font-medium text-base cursor-pointer transition-all">
            홈으로
          </button>
        </Link>
      </div>
    </div>
  );
}
