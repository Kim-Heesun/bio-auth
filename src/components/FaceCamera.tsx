"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type { CSSProperties } from "react";

// ─── Public Types ────────────────────────────────────────────────────────────
export interface FaceData {
  detected: boolean;
  confidence: number;
  landmarks: number;          // always 68 when detected
  faceWidth: number;          // px in display space
  faceHeight: number;
  centerX: number;            // px from left in display
  centerY: number;            // px from top in display
  descriptor?: Float32Array;  // 128-dim embedding (only when withDescriptor=true)
  regions: {
    jaw: number;
    rightBrow: number;
    leftBrow: number;
    nose: number;
    rightEye: number;
    leftEye: number;
    mouth: number;
  };
}

interface FaceCameraProps {
  /** Called every detection frame. null = no face found */
  onFaceUpdate?: (data: FaceData | null) => void;
  /** Show 68-pt landmark overlay (default: true) */
  showLandmarks?: boolean;
  /**
   * Also compute 128-dim face descriptor (requires faceRecognitionNet model).
   * Needed for Supabase save / compare. Adds ~100 ms per frame. (default: false)
   */
  withDescriptor?: boolean;
  /** Mount/unmount camera stream (default: true) */
  active?: boolean;
  /** Extra CSS classes for the wrapper div */
  className?: string;
  /** Inline styles for the wrapper div */
  style?: CSSProperties;
}

// ─── Helpers ────────────────────────────────────────────────────────────────
function seq(start: number, end: number): number[] {
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// ─── Landmark region definitions ─────────────────────────────────────────────
const LANDMARK_GROUPS = [
  { idxs: seq(0,  16), color: "rgba(71,85,105,0.75)",   close: false, label: "jaw"       },
  { idxs: seq(17, 21), color: "rgba(99,102,241,0.85)",  close: false, label: "rightBrow"  },
  { idxs: seq(22, 26), color: "rgba(99,102,241,0.85)",  close: false, label: "leftBrow"   },
  { idxs: seq(27, 30), color: "rgba(148,163,184,0.65)", close: false, label: "noseBridge" },
  { idxs: seq(30, 35), color: "rgba(148,163,184,0.65)", close: true,  label: "noseBase"   },
  { idxs: seq(36, 41), color: "rgba(34,211,238,0.90)",  close: true,  label: "rightEye"   },
  { idxs: seq(42, 47), color: "rgba(34,211,238,0.90)",  close: true,  label: "leftEye"    },
  { idxs: seq(48, 59), color: "rgba(244,114,182,0.80)", close: true,  label: "outerMouth" },
  { idxs: seq(60, 67), color: "rgba(251,113,133,0.75)", close: true,  label: "innerMouth" },
] as const;

const KEY_POINTS = new Set([8, 27, 30, 33, 36, 39, 42, 45, 48, 54, 57, 62]);

// ─── Component ───────────────────────────────────────────────────────────────
export default function FaceCamera({
  onFaceUpdate,
  showLandmarks  = true,
  withDescriptor = false,
  active         = true,
  className      = "",
  style,
}: FaceCameraProps) {
  const videoRef   = useRef<HTMLVideoElement>(null);
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const streamRef  = useRef<MediaStream | null>(null);
  const rafRef     = useRef<number>(0);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const faceApiRef = useRef<any>(null);
  const cbRef      = useRef(onFaceUpdate);

  const [loadStatus, setLoadStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [errorMsg,   setErrorMsg]   = useState("");

  useEffect(() => { cbRef.current = onFaceUpdate; }, [onFaceUpdate]);

  // ── Init: load models + open camera ─────────────────────────────────────
  useEffect(() => {
    if (!active) return;
    let cancelled = false;

    const init = async () => {
      setLoadStatus("loading");
      try {
        const faceapi = await import("@vladmandic/face-api");
        if (cancelled) return;
        faceApiRef.current = faceapi;

        // Base models always loaded
        const modelLoads = [
          faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
          faceapi.nets.faceLandmark68TinyNet.loadFromUri("/models"),
        ];
        // Recognition model loaded only when descriptors are needed
        if (withDescriptor) {
          modelLoads.push(faceapi.nets.faceRecognitionNet.loadFromUri("/models"));
        }
        await Promise.all(modelLoads);
        if (cancelled) return;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }

        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setLoadStatus("ready");
      } catch (err: unknown) {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setErrorMsg("카메라 접근 권한이 필요합니다");
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setErrorMsg("카메라를 찾을 수 없습니다");
        } else {
          setErrorMsg("카메라를 시작할 수 없습니다");
        }
        setLoadStatus("error");
      }
    };

    init();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      cancelAnimationFrame(rafRef.current);
    };
  }, [active, withDescriptor]);

  // ── Detection loop ──────────────────────────────────────────────────────
  const detect = useCallback(async () => {
    const faceapi = faceApiRef.current;
    const video   = videoRef.current;
    const canvas  = canvasRef.current;

    if (!faceapi || !video || !canvas || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(detect);
      return;
    }

    try {
      const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.45 });

      // Build detection chain based on props
      const chain = faceapi.detectSingleFace(video, opts).withFaceLandmarks(true);
      const result = withDescriptor
        ? await chain.withFaceDescriptor()
        : await chain;

      const dw = video.clientWidth  || 320;
      const dh = video.clientHeight || 240;
      faceapi.matchDimensions(canvas, { width: dw, height: dh });

      const ctx = canvas.getContext("2d");
      if (!ctx) { rafRef.current = requestAnimationFrame(detect); return; }
      ctx.clearRect(0, 0, dw, dh);

      if (result) {
        const resized = faceapi.resizeResults(result, { width: dw, height: dh });
        const box   = resized.detection.box;
        const score = resized.detection.score;
        const pts   = resized.landmarks.positions as Array<{ x: number; y: number }>;

        // ── Outer glow rect ───────────────────────────────────────────────
        const pad = 10;
        const bx = box.x - pad, by = box.y - pad;
        const bw = box.width + pad * 2, bh = box.height + pad * 2;

        ctx.save();
        ctx.shadowColor = "#3b82f6";
        ctx.shadowBlur  = 18;
        ctx.strokeStyle = "rgba(59,130,246,0.55)";
        ctx.lineWidth   = 1.5;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.restore();

        // ── Corner brackets ───────────────────────────────────────────────
        const cs = Math.min(bw, bh) * 0.13;
        ctx.save();
        ctx.strokeStyle = "#60a5fa";
        ctx.lineWidth   = 3;
        ctx.lineCap     = "round";
        ctx.shadowColor = "#60a5fa";
        ctx.shadowBlur  = 6;
        (
          [
            [[bx,      by + cs], [bx,      by],     [bx + cs, by]],
            [[bx+bw-cs,by],      [bx+bw,   by],     [bx+bw,   by+cs]],
            [[bx,      by+bh-cs],[bx,       by+bh],  [bx+cs,   by+bh]],
            [[bx+bw-cs,by+bh],   [bx+bw,   by+bh],  [bx+bw,   by+bh-cs]],
          ] as [[number,number],[number,number],[number,number]][]
        ).forEach(([[x1,y1],[x2,y2],[x3,y3]]) => {
          ctx.beginPath();
          ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.lineTo(x3,y3);
          ctx.stroke();
        });
        ctx.restore();

        // ── Confidence badge ──────────────────────────────────────────────
        const confText = `${(score * 100).toFixed(1)}%`;
        const badgeW = 62, badgeH = 22;
        const badgeX = bx, badgeY = by - badgeH - 5;
        ctx.save();
        ctx.shadowColor = "rgba(59,130,246,0.6)";
        ctx.shadowBlur  = 8;
        ctx.fillStyle   = "rgba(59,130,246,0.88)";
        roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 5);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = "#fff";
        ctx.font      = "bold 11px 'SF Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(confText, badgeX + badgeW / 2, badgeY + 14.5);
        ctx.textAlign = "left";

        // ── Feature region lines ──────────────────────────────────────────
        if (showLandmarks) {
          LANDMARK_GROUPS.forEach(({ idxs, color, close }) => {
            ctx.beginPath();
            ctx.strokeStyle = color;
            ctx.lineWidth   = 1.3;
            idxs.forEach((idx, j) => {
              const p = pts[idx];
              j === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
            });
            if (close) ctx.closePath();
            ctx.stroke();
          });

          pts.forEach((p, i) => {
            const isKey = KEY_POINTS.has(i);
            ctx.beginPath();
            ctx.arc(p.x, p.y, isKey ? 2.8 : 1.6, 0, Math.PI * 2);
            ctx.fillStyle = isKey ? "#93c5fd" : "rgba(59,130,246,0.70)";
            ctx.fill();
          });
        }

        // ── Fire callback ─────────────────────────────────────────────────
        cbRef.current?.({
          detected:   true,
          confidence: score,
          landmarks:  pts.length,
          faceWidth:  Math.round(box.width),
          faceHeight: Math.round(box.height),
          centerX:    Math.round(box.x + box.width  / 2),
          centerY:    Math.round(box.y + box.height / 2),
          // Descriptor available only when withDescriptor=true
          descriptor: withDescriptor
            ? (result as { descriptor: Float32Array }).descriptor
            : undefined,
          regions: {
            jaw:      17,
            rightBrow: 5,
            leftBrow:  5,
            nose:      9,
            rightEye:  6,
            leftEye:   6,
            mouth:    20,
          },
        });
      } else {
        cbRef.current?.(null);
      }
    } catch {
      // Ignore per-frame errors silently
    }

    rafRef.current = requestAnimationFrame(detect);
  }, [showLandmarks, withDescriptor]);

  useEffect(() => {
    if (loadStatus === "ready") {
      rafRef.current = requestAnimationFrame(detect);
      return () => cancelAnimationFrame(rafRef.current);
    }
  }, [loadStatus, detect]);

  // ── Render ─────────────────────────────────────────────────────────────
  if (loadStatus === "error") {
    return (
      <div className={`flex items-center justify-center bg-[#0d1526] rounded-2xl ${className}`} style={style}>
        <div className="text-center px-6 py-10">
          <div className="text-4xl mb-4">📷</div>
          <p className="text-sm font-semibold text-red-400 mb-1">{errorMsg}</p>
          <p className="text-xs text-slate-500">브라우저 설정 → 카메라 권한을 허용해 주세요</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-black ${className}`} style={style}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="w-full h-full object-cover"
        style={{ transform: "scaleX(-1)" }}
      />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ transform: "scaleX(-1)" }}
      />

      {loadStatus !== "ready" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0a0e1a]/92 gap-4">
          <div className="relative w-12 h-12">
            <div className="absolute inset-0 rounded-full border-2 border-blue-500/20 border-t-blue-500 animate-spin" />
            <div
              className="absolute inset-1.5 rounded-full border-2 border-blue-400/10 border-b-blue-400 animate-spin"
              style={{ animationDirection: "reverse", animationDuration: "0.7s" }}
            />
          </div>
          <div className="text-center">
            <p className="text-sm text-slate-300 font-medium">
              {withDescriptor ? "AI 모델 로딩 중 (인식 모델 포함)" : "AI 모델 로딩 중"}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">잠시만 기다려 주세요...</p>
          </div>
        </div>
      )}
    </div>
  );
}
