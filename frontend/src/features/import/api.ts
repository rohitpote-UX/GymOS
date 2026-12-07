import api from "../../api/client";
import type { ImportRow } from "./parse";

export const CHUNK = 500;
export const MAX_TOTAL = 3000;

export interface CheckedRow {
  row: number;
  status: "ok" | "skip" | "error";
  errors: string[];
  warnings: string[];
  name: string;
  phone: string;
  plan_id: number | null;
  plan_name: string | null;
  start: string | null;
  end: string | null;
  fee: number | null;
  paid: number;
  due: number;
}

export interface PlanOption {
  id: number;
  name: string;
  price: number;
  duration_days: number;
}

export interface CheckResult {
  rows: CheckedRow[];
  counts: { ok: number; skip: number; error: number };
  unknown_plans: string[];
  plans: PlanOption[];
  batch_ids?: number[];
  created?: number;
}

export interface Batch {
  id: number;
  rows_total: number;
  created_count: number;
  skipped_count: number;
  kind?: "register" | "sample";
  status: "done" | "undone";
  created_at: string;
  can_undo: boolean;
}

const chunks = (rows: ImportRow[]) => {
  const out: ImportRow[][] = [];
  for (let i = 0; i < rows.length; i += CHUNK)
    out.push(rows.slice(i, i + CHUNK));
  return out;
};

/** Send rows 500 at a time and merge the answers; row numbers stay file-wide. */
async function run(
  path: string,
  rows: ImportRow[],
  planMap: Record<string, number>,
  onStep?: (done: number) => void,
) {
  const merged: CheckResult = {
    rows: [],
    counts: { ok: 0, skip: 0, error: 0 },
    unknown_plans: [],
    plans: [],
    batch_ids: [],
    created: 0,
  };
  let offset = 0;
  for (const part of chunks(rows)) {
    const res = await api.post(path, { rows: part, plan_map: planMap });
    const d = res.data as CheckResult & { batch_id?: number; created?: number };
    merged.rows.push(...d.rows.map((r) => ({ ...r, row: r.row + offset })));
    merged.counts.ok += d.counts.ok;
    merged.counts.skip += d.counts.skip;
    merged.counts.error += d.counts.error;
    for (const p of d.unknown_plans)
      if (!merged.unknown_plans.includes(p)) merged.unknown_plans.push(p);
    merged.plans = d.plans;
    if (d.batch_id) merged.batch_ids!.push(d.batch_id);
    merged.created! += d.created ?? 0;
    offset += part.length;
    onStep?.(offset);
  }
  return merged;
}

export const previewRows = (
  rows: ImportRow[],
  planMap: Record<string, number>,
  onStep?: (n: number) => void,
) => run("/member-imports/preview", rows, planMap, onStep);

export const importRows = (
  rows: ImportRow[],
  planMap: Record<string, number>,
  onStep?: (n: number) => void,
) => run("/member-imports", rows, planMap, onStep);

export const loadBatches = async (): Promise<Batch[]> =>
  (await api.get("/member-imports")).data.batches ?? [];

export const undoBatch = async (id: number): Promise<number> =>
  (await api.post(`/member-imports/${id}/undo`)).data.removed ?? 0;

/** The server's undo refusal, in a shape the screen can explain. */
export function undoProblem(
  err: unknown,
): { code: string; names: string[] } | null {
  const data = (
    err as {
      response?: {
        data?: { code?: string; members?: Array<{ name: string }> };
      };
    }
  )?.response?.data;
  if (!data?.code) return null;
  return { code: data.code, names: (data.members ?? []).map((m) => m.name) };
}
