import { createClient } from "@supabase/supabase-js";

const supabaseUrl  = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey  = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseKey);

// ─── DB row type ─────────────────────────────────────────────────────────────
export interface FaceEnrollment {
  id: string;
  name: string;
  descriptor: number[];   // 128-dim float array stored as float8[]
  created_at: string;
}

// ─── 얼굴 등록 저장 ───────────────────────────────────────────────────────────
export async function saveEnrollment(
  name: string,
  descriptor: Float32Array
): Promise<{ error: string | null }> {
  const { error } = await supabase.from("face_enrollments").insert({
    name,
    descriptor: Array.from(descriptor),   // Float32Array → number[]
  });
  return { error: error ? error.message : null };
}

// ─── 등록된 모든 얼굴 조회 ────────────────────────────────────────────────────
export async function fetchAllEnrollments(): Promise<{
  data: FaceEnrollment[];
  error: string | null;
}> {
  const { data, error } = await supabase
    .from("face_enrollments")
    .select("id, name, descriptor, created_at")
    .order("created_at", { ascending: true });

  return {
    data: (data as FaceEnrollment[]) ?? [],
    error: error ? error.message : null,
  };
}

// ─── 유클리드 거리 계산 ────────────────────────────────────────────────────────
export function euclideanDistance(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += (a[i] - b[i]) ** 2;
  }
  return Math.sqrt(sum);
}

// ─── 일치율 계산 (거리 → %) ────────────────────────────────────────────────────
// 기준: distance 0.0 → 100%, distance 0.2 → 80%, distance 1.0 → 0%
// 80% 이상이면 인증 통과
export function distanceToMatchPct(distance: number): number {
  return Math.max(0, Math.min(100, Math.round((1 - distance) * 100)));
}

export const AUTH_PASS_THRESHOLD = 80;  // 일치율 80% 이상 = 인증 성공

// ─── 베스트 매칭 찾기 ─────────────────────────────────────────────────────────
export interface MatchResult {
  name: string;
  matchPct: number;
  distance: number;
  passed: boolean;
}

export function findBestMatch(
  queryDescriptor: Float32Array,
  enrollments: FaceEnrollment[]
): MatchResult | null {
  if (enrollments.length === 0) return null;

  let bestDistance = Infinity;
  let bestName = "";

  for (const enrollment of enrollments) {
    const enrolled = new Float32Array(enrollment.descriptor);
    const dist = euclideanDistance(queryDescriptor, enrolled);
    if (dist < bestDistance) {
      bestDistance = dist;
      bestName = enrollment.name;
    }
  }

  const matchPct = distanceToMatchPct(bestDistance);
  return {
    name:     bestName,
    matchPct,
    distance: bestDistance,
    passed:   matchPct >= AUTH_PASS_THRESHOLD,
  };
}
