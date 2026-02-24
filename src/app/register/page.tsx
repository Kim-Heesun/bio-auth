"use client";

import { useState, useCallback, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import type { FaceData } from "@/components/FaceCamera";
import { saveEnrollment } from "@/lib/supabase";

const FaceCamera = dynamic(() => import("@/components/FaceCamera"), { ssr: false });

type Step = "guide" | "scanning" | "processing" | "done" | "error";

const REQUIRED_DETECT_SECS = 3;

export default function RegisterPage() {
  const [step,        setStep]       = useState<Step>("guide");
  const [userName,    setUserName]   = useState("");
  const [nameError,   setNameError]  = useState("");
  const [faceData,    setFaceData]   = useState<FaceData | null>(null);
  const [elapsed,     setElapsed]    = useState(0);
  const [saveError,   setSaveError]  = useState("");
  const firstDetectRef               = useRef<number | null>(null);
  const advancedRef                  = useRef(false);
  const lastDescriptorRef            = useRef<Float32Array | null>(null);
  // ▶ userName을 ref에도 동기화 — useCallback 스태일 클로저 방지
  const userNameRef                  = useRef(userName);
  userNameRef.current                = userName;          // 매 렌더마다 최신값 유지

  // ── 얼굴 감지 콜백 ────────────────────────────────────────────────────────
  const handleFaceUpdate = useCallback((data: FaceData | null) => {
    setFaceData(data);
    if (!data) {
      firstDetectRef.current = null;
      setElapsed(0);
      return;
    }
    // 디스크립터가 있으면 최신 것을 저장
    if (data.descriptor) lastDescriptorRef.current = data.descriptor;

    if (!firstDetectRef.current) firstDetectRef.current = Date.now();
    const secs = (Date.now() - firstDetectRef.current) / 1000;
    setElapsed(Math.min(secs, REQUIRED_DETECT_SECS));

    if (secs >= REQUIRED_DETECT_SECS && !advancedRef.current) {
      advancedRef.current = true;
      setStep("processing");
      // ref에서 최신 이름을 읽어 저장 — 클로저 스태일 문제 없음
      handleSaveWithName(userNameRef.current);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveWithName = async (name: string) => {
    const descriptor = lastDescriptorRef.current;
    if (!descriptor) {
      setSaveError("얼굴 특징 데이터를 추출하지 못했습니다. 다시 시도해 주세요.");
      setStep("error");
      return;
    }
    const { error } = await saveEnrollment(name.trim(), descriptor);
    if (error) {
      setSaveError(`저장 실패: ${error}`);
      setStep("error");
    } else {
      setStep("done");
    }
  };

  const startScan = () => {
    const trimmed = userName.trim();
    if (!trimmed) { setNameError("이름을 입력해 주세요"); return; }
    if (trimmed.length < 2) { setNameError("이름은 2자 이상이어야 합니다"); return; }
    setNameError("");
    advancedRef.current    = false;
    firstDetectRef.current = null;
    lastDescriptorRef.current = null;
    setElapsed(0);
    setFaceData(null);
    setStep("scanning");
  };

  return (
    <main className="flex flex-col min-h-dvh bg-[#0a0e1a] relative overflow-hidden">
      <div className="absolute top-[-80px] left-1/2 -translate-x-1/2 w-[340px] h-[340px] rounded-full bg-blue-600/8 blur-3xl pointer-events-none" />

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
          <h1 className="text-base font-semibold text-slate-100">얼굴 등록</h1>
          <p className="text-xs text-slate-400 mt-0.5">Face Enrollment</p>
        </div>
        <div className="ml-auto">
          <StepDots current={step} />
        </div>
      </header>

      <div className="relative z-10 flex-1 flex flex-col px-6 overflow-y-auto">
        {step === "guide"      && <GuideStep userName={userName} nameError={nameError} onNameChange={setUserName} onStart={startScan} />}
        {step === "scanning"   && (
          <ScanningStep
            faceData={faceData}
            elapsed={elapsed}
            required={REQUIRED_DETECT_SECS}
            onFaceUpdate={handleFaceUpdate}
          />
        )}
        {step === "processing" && <ProcessingStep />}
        {step === "done"       && <DoneStep name={userName} />}
        {step === "error"      && <ErrorStep message={saveError} onRetry={() => { advancedRef.current = false; setStep("guide"); }} />}
      </div>
    </main>
  );
}

// ─── Step dots ────────────────────────────────────────────────────────────────
function StepDots({ current }: { current: Step }) {
  const steps: Step[] = ["guide", "scanning", "processing", "done"];
  return (
    <div className="flex items-center gap-1.5">
      {steps.map((s) => (
        <div
          key={s}
          className={`h-1.5 rounded-full transition-all duration-300 ${
            s === current
              ? "w-4 bg-blue-500"
              : steps.indexOf(s) < steps.indexOf(current)
              ? "w-1.5 bg-blue-400/40"
              : "w-1.5 bg-slate-700"
          }`}
        />
      ))}
    </div>
  );
}

// ─── Guide step (name input + tips) ──────────────────────────────────────────
function GuideStep({
  userName, nameError, onNameChange, onStart,
}: {
  userName: string;
  nameError: string;
  onNameChange: (v: string) => void;
  onStart: () => void;
}) {
  return (
    <div className="flex flex-col flex-1 py-4 gap-4">
      {/* Name input card */}
      <div className="rounded-2xl bg-[#1a2235] border border-slate-700/40 p-5">
        <label className="block text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider">
          이름 입력
        </label>
        <div className="relative">
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">
            <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4">
              <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              <circle cx="12" cy="7" r="4" stroke="currentColor" strokeWidth="1.5"/>
            </svg>
          </div>
          <input
            type="text"
            value={userName}
            onChange={(e) => onNameChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onStart()}
            placeholder="홍길동"
            maxLength={20}
            className="w-full bg-[#0d1526] border border-slate-700/50 focus:border-blue-500/60 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-100 placeholder:text-slate-600 outline-none transition-colors"
          />
        </div>
        {nameError && (
          <p className="text-xs text-red-400 mt-1.5 flex items-center gap-1">
            <span>⚠</span> {nameError}
          </p>
        )}
      </div>

      {/* Face guide illustration */}
      <div className="flex justify-center py-4">
        <div className="relative w-44 h-56 rounded-3xl bg-[#1a2235] border border-slate-700/40 flex items-center justify-center overflow-hidden">
          <svg viewBox="0 0 120 150" fill="none" className="w-28 h-36 opacity-20">
            <ellipse cx="60" cy="62" rx="32" ry="36" fill="#3b82f6" />
            <rect x="28" y="90" width="64" height="60" rx="32" fill="#3b82f6" />
          </svg>
          {["top-3 left-3 border-t-2 border-l-2 rounded-tl", "top-3 right-3 border-t-2 border-r-2 rounded-tr",
            "bottom-3 left-3 border-b-2 border-l-2 rounded-bl", "bottom-3 right-3 border-b-2 border-r-2 rounded-br"].map((c) => (
            <div key={c} className={`absolute w-6 h-6 border-blue-400 ${c}`} />
          ))}
        </div>
      </div>

      {/* Tips */}
      <div className="rounded-2xl bg-[#1a2235] border border-slate-700/30 p-4">
        <p className="text-xs font-semibold text-slate-300 mb-3 uppercase tracking-wider">등록 팁</p>
        {[["💡", "밝은 곳에서 진행하세요"], ["😐", "정면을 바라봐 주세요"], ["🕶", "선글라스·마스크를 벗어주세요"]].map(([icon, text]) => (
          <div key={text} className="flex items-center gap-3 py-1">
            <span className="text-sm">{icon}</span>
            <span className="text-xs text-slate-400">{text}</span>
          </div>
        ))}
      </div>

      <button
        onClick={onStart}
        className="w-full rounded-2xl bg-blue-500 hover:bg-blue-600 active:scale-[0.98] py-4 text-white font-semibold text-base shadow-xl shadow-blue-500/25 cursor-pointer transition-all mt-auto mb-8"
      >
        등록 시작하기
      </button>
    </div>
  );
}

// ─── Scanning step ────────────────────────────────────────────────────────────
function ScanningStep({
  faceData, elapsed, required, onFaceUpdate,
}: {
  faceData: FaceData | null;
  elapsed: number;
  required: number;
  onFaceUpdate: (d: FaceData | null) => void;
}) {
  const detected   = !!faceData;
  const hasDesc    = !!faceData?.descriptor;
  const confPct    = faceData ? (faceData.confidence * 100).toFixed(1) : "─";
  const fillPct    = Math.min((elapsed / required) * 100, 100);

  return (
    <div className="flex flex-col flex-1 py-2 gap-4">
      {/* Camera */}
      <FaceCamera
        onFaceUpdate={onFaceUpdate}
        showLandmarks
        withDescriptor
        active
        className="w-full rounded-2xl"
        style={{ aspectRatio: "3/4" } as React.CSSProperties}
      />

      {/* Status pill */}
      <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-medium transition-all ${
        detected
          ? hasDesc
            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
            : "bg-blue-500/10 border-blue-500/30 text-blue-400"
          : "bg-slate-800/60 border-slate-700/40 text-slate-400"
      }`}>
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
          detected ? (hasDesc ? "bg-emerald-400" : "bg-blue-400") : "bg-slate-500"
        } animate-pulse`} />
        <span className="flex-1">
          {!detected  && "얼굴을 프레임에 맞춰주세요"}
          {detected && !hasDesc && "특징 벡터 추출 중..."}
          {detected && hasDesc  && "128차원 특징 벡터 추출 완료"}
        </span>
        {detected && <span className="font-mono text-blue-400">{confPct}%</span>}
      </div>

      {/* Feature panel */}
      <div className="rounded-2xl bg-[#111827] border border-slate-700/40 p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">실시간 특징 분석</span>
          <span className="text-[10px] text-slate-500 font-mono">128-dim descriptor</span>
        </div>
        <div className="grid grid-cols-3 gap-3 mb-4">
          <StatCard label="신뢰도"    value={detected ? `${confPct}%` : "─"} color={detected ? "text-blue-400" : "text-slate-600"} />
          <StatCard label="특징점"    value={detected ? "68개" : "─"}        color={detected ? "text-purple-400" : "text-slate-600"} />
          <StatCard label="벡터 차원" value={hasDesc  ? "128D" : "─"}        color={hasDesc  ? "text-emerald-400" : "text-slate-600"} />
        </div>
        {[
          { label: "눈썹 (Brows)",  pts: (faceData?.regions.leftBrow ?? 0) + (faceData?.regions.rightBrow ?? 0), color: "#818cf8" },
          { label: "눈 (Eyes)",     pts: (faceData?.regions.leftEye  ?? 0) + (faceData?.regions.rightEye  ?? 0), color: "#22d3ee" },
          { label: "코 (Nose)",     pts: faceData?.regions.nose   ?? 0, color: "#94a3b8" },
          { label: "입 (Mouth)",    pts: faceData?.regions.mouth  ?? 0, color: "#f472b6" },
          { label: "윤곽 (Jawline)",pts: faceData?.regions.jaw    ?? 0, color: "#475569" },
        ].map(({ label, pts, color }) => (
          <RegionBar key={label} label={label} pts={pts} maxPts={20} detected={detected} color={color} />
        ))}
      </div>

      {/* Collection progress */}
      <div className="rounded-2xl bg-[#111827] border border-slate-700/40 p-4">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-medium text-slate-300">Supabase 저장 준비</span>
          <span className={`text-xs font-mono font-bold ${detected ? "text-blue-400" : "text-slate-600"}`}>
            {fillPct.toFixed(0)}%
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-200 ease-out"
            style={{
              width: `${fillPct}%`,
              background: detected ? "linear-gradient(90deg,#3b82f6,#60a5fa)" : "#374151",
            }}
          />
        </div>
        <p className="text-[10px] text-slate-500 mt-1.5">
          {detected
            ? `${required}초간 얼굴 유지 시 자동 저장 (${elapsed.toFixed(1)}s)`
            : "카메라에 얼굴을 비춰주세요"}
        </p>
      </div>
      <div className="pb-4" />
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-xl bg-slate-800/50 p-3 text-center">
      <p className={`text-sm font-bold font-mono ${color}`}>{value}</p>
      <p className="text-[10px] text-slate-500 mt-0.5">{label}</p>
    </div>
  );
}

function RegionBar({ label, pts, maxPts, detected, color }: { label: string; pts: number; maxPts: number; detected: boolean; color: string }) {
  const pct = detected ? Math.round((pts / maxPts) * 100) : 0;
  return (
    <div className="flex items-center gap-2.5 py-0.5">
      <span className="text-[10px] text-slate-500 w-28 flex-shrink-0">{label}</span>
      <div className="flex-1 h-1 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: detected ? color : "#374151" }} />
      </div>
      <span className="text-[10px] font-mono w-7 text-right" style={{ color: detected ? color : "#475569" }}>
        {detected ? `${pts}pt` : "─"}
      </span>
    </div>
  );
}

// ─── Processing step ──────────────────────────────────────────────────────────
function ProcessingStep() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center text-center gap-6 py-8">
      <div className="relative w-20 h-20">
        <div className="absolute inset-0 rounded-full border-2 border-blue-500/20 border-t-blue-500 animate-spin" />
        <div className="absolute inset-2 rounded-full border-2 border-blue-400/10 border-b-blue-400 animate-spin"
          style={{ animationDirection: "reverse", animationDuration: "0.7s" }} />
        <div className="absolute inset-0 flex items-center justify-center">
          <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7 text-blue-400">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z" fill="currentColor" />
          </svg>
        </div>
      </div>
      <div>
        <h2 className="text-xl font-bold text-slate-100 mb-2">Supabase에 저장 중...</h2>
        <p className="text-sm text-slate-400">128차원 얼굴 벡터를 암호화 저장합니다</p>
      </div>
      <div className="w-full rounded-2xl bg-[#111827] border border-slate-700/30 p-4 space-y-3">
        {["128D 특징 벡터 추출 완료", "AES-256 암호화 처리", "Supabase DB 저장 중"].map((label, i) => (
          <div key={label} className="flex items-center gap-3">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" style={{ animationDelay: `${i * 0.3}s` }} />
            <span className="text-xs text-slate-400 flex-1">{label}</span>
            <div className="w-3 h-3 rounded-full border border-blue-500/40 border-t-blue-400 animate-spin"
              style={{ animationDuration: "0.8s", animationDelay: `${i * 0.15}s` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Done step ────────────────────────────────────────────────────────────────
function DoneStep({ name }: { name: string }) {
  return (
    <div className="flex flex-col flex-1 items-center justify-center text-center gap-8 py-8">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-emerald-500/10 animate-ping" style={{ animationDuration: "1.5s" }} />
        <div className="relative w-28 h-28 rounded-full bg-emerald-500/15 border-2 border-emerald-500/40 flex items-center justify-center animate-success-pop">
          <svg viewBox="0 0 24 24" fill="none" className="w-14 h-14 text-emerald-400">
            <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
      <div>
        <h2 className="text-2xl font-bold text-slate-100 mb-1">등록 완료!</h2>
        <p className="text-lg text-blue-400 font-semibold mb-1">{name}</p>
        <p className="text-sm text-slate-400">얼굴 데이터가 Supabase에 저장되었습니다</p>
      </div>
      <div className="w-full rounded-2xl bg-[#1a2235] border border-emerald-500/20 p-5 space-y-3">
        {[
          { icon: "👤", label: "등록자",    val: name,        color: "text-blue-300" },
          { icon: "🧬", label: "특징 벡터", val: "128차원",    color: "text-purple-400" },
          { icon: "☁️", label: "저장 위치", val: "Supabase",  color: "text-emerald-400" },
          { icon: "🔒", label: "암호화",    val: "AES-256",   color: "text-yellow-400" },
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
        <Link href="/auth" className="block">
          <button className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] py-4 text-white font-semibold text-base shadow-xl shadow-emerald-500/25 cursor-pointer transition-all">
            인증 시작하기
          </button>
        </Link>
        <Link href="/" className="block">
          <button className="w-full rounded-2xl border border-slate-700/50 hover:border-slate-600 active:scale-[0.98] py-4 text-slate-300 font-medium text-base cursor-pointer transition-all">
            홈으로 돌아가기
          </button>
        </Link>
      </div>
    </div>
  );
}

// ─── Error step ───────────────────────────────────────────────────────────────
function ErrorStep({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col flex-1 items-center justify-center text-center gap-8 py-8">
      <div className="w-24 h-24 rounded-full bg-red-500/10 border-2 border-red-500/30 flex items-center justify-center">
        <svg viewBox="0 0 24 24" fill="none" className="w-12 h-12 text-red-400">
          <path d="M12 9v4M12 17h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
        </svg>
      </div>
      <div>
        <h2 className="text-xl font-bold text-slate-100 mb-2">저장 실패</h2>
        <p className="text-sm text-red-400 max-w-[260px] leading-relaxed">{message}</p>
      </div>
      <button onClick={onRetry} className="w-full rounded-2xl bg-blue-500 hover:bg-blue-600 active:scale-[0.98] py-4 text-white font-semibold cursor-pointer transition-all">
        다시 시도
      </button>
    </div>
  );
}
