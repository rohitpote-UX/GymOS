/** Read a pasted Excel block or a CSV file into rows, and guess which column is which. */

export const FIELDS = [
  "name",
  "phone",
  "plan",
  "start",
  "end",
  "paid",
  "due",
] as const;
export type FieldKey = (typeof FIELDS)[number];
export type Mapping = Record<FieldKey, number | null>;
export type ImportRow = Record<FieldKey, string>;

/** Header words in English, Hindi, Marathi and common register spellings. */
const SYNONYMS: Record<FieldKey, string[]> = {
  name: [
    "name",
    "member",
    "member name",
    "full name",
    "naam",
    "नाम",
    "नांव",
    "नाव",
    "सदस्य",
  ],
  phone: [
    "phone",
    "mobile",
    "mob",
    "contact",
    "number",
    "whatsapp",
    "फोन",
    "मोबाइल",
    "मोबाईल",
    "नंबर",
  ],
  plan: ["plan", "package", "membership", "scheme", "प्लान", "प्लॅन", "योजना"],
  start: [
    "start",
    "from",
    "joined",
    "join",
    "joining",
    "doj",
    "start date",
    "शुरू",
    "सुरू",
    "सुरुवात",
    "जॉइन",
  ],
  end: [
    "end",
    "to",
    "expiry",
    "expire",
    "valid till",
    "till",
    "end date",
    "renewal",
    "खत्म",
    "समाप्त",
    "संपणे",
    "शेवट",
  ],
  paid: [
    "paid",
    "amount paid",
    "received",
    "fees paid",
    "fee paid",
    "जमा",
    "भरले",
    "दिया",
    "मिळाले",
  ],
  due: [
    "due",
    "balance",
    "pending",
    "udhar",
    "baki",
    "baaki",
    "remaining",
    "बाकी",
    "उधार",
    "थकबाकी",
  ],
};

const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Split text into a grid. Tabs win (Excel paste); otherwise CSV with quotes. */
export function parseGrid(text: string): string[][] {
  const body = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const firstLine = body.split("\n", 1)[0] ?? "";
  const sep = firstLine.includes("\t")
    ? "\t"
    : firstLine.split(";").length > firstLine.split(",").length
      ? ";"
      : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  rows.push(row);
  return rows.filter((r) => r.some((c) => c !== ""));
}

function scoreHeader(cell: string, field: FieldKey): number {
  const c = clean(cell);
  if (!c) return 0;
  let best = 0;
  for (const word of SYNONYMS[field]) {
    if (c === word) best = Math.max(best, 3);
    else if (
      c.split(" ").includes(word) ||
      (word.includes(" ") && c.includes(word))
    )
      best = Math.max(best, 2);
  }
  return best;
}

const looksPhone = (v: string) =>
  v.replace(/\D/g, "").length >= 10 && /^[+\d\s()-]+$/.test(v);
const looksDate = (v: string) =>
  /^\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}$/.test(v) ||
  /^\d{1,2}[ -][a-z]{3}[ -]\d{2,4}$/i.test(v);
const looksMoney = (v: string) =>
  /^(₹|rs\.?|inr)?\s*[\d,]+(\.\d+)?\s*(\/-)?$/i.test(v);

/** Guess the mapping; returns whether the first row is a header. */
export function detectColumns(grid: string[][]): {
  mapping: Mapping;
  hasHeader: boolean;
} {
  const mapping = Object.fromEntries(FIELDS.map((f) => [f, null])) as Mapping;
  const head = grid[0] ?? [];
  const used = new Set<number>();
  let hits = 0;
  for (const field of FIELDS) {
    let bestCol = -1;
    let best = 0;
    head.forEach((cell, col) => {
      if (used.has(col)) return;
      const s = scoreHeader(cell, field);
      if (s > best) {
        best = s;
        bestCol = col;
      }
    });
    if (bestCol >= 0) {
      mapping[field] = bestCol;
      used.add(bestCol);
      hits++;
    }
  }
  if (hits >= 2) return { mapping, hasHeader: true };

  // No header: guess from the values in the first few rows.
  const sample = grid.slice(0, 8);
  const width = Math.max(0, ...sample.map((r) => r.length));
  const share = (col: number, test: (v: string) => boolean) => {
    const vals = sample.map((r) => r[col] ?? "").filter(Boolean);
    return vals.length ? vals.filter(test).length / vals.length : 0;
  };
  const fresh = Object.fromEntries(FIELDS.map((f) => [f, null])) as Mapping;
  const taken = new Set<number>();
  const pick = (field: FieldKey, test: (v: string) => boolean, count = 1) => {
    const order: FieldKey[] =
      field === "start"
        ? ["start", "end"]
        : field === "paid"
          ? ["paid", "due"]
          : [field];
    let n = 0;
    for (let col = 0; col < width && n < count; col++) {
      if (taken.has(col) || share(col, test) < 0.6) continue;
      fresh[order[n]] = col;
      taken.add(col);
      n++;
    }
  };
  pick("phone", looksPhone);
  pick("start", looksDate, 2);
  pick("paid", looksMoney, 2);
  for (let col = 0; col < width; col++) {
    if (taken.has(col)) continue;
    const letters = share(col, (v) => /\p{L}/u.test(v));
    if (letters < 0.6) continue;
    if (fresh.name === null) fresh.name = col;
    else if (fresh.plan === null) fresh.plan = col;
    taken.add(col);
  }
  return { mapping: fresh, hasHeader: false };
}

/** Turn grid rows into the shape the server expects. */
export function toRows(
  grid: string[][],
  mapping: Mapping,
  hasHeader: boolean,
): ImportRow[] {
  return grid.slice(hasHeader ? 1 : 0).map((r) => {
    const out = {} as ImportRow;
    for (const f of FIELDS)
      out[f] =
        mapping[f] === null
          ? ""
          : (r[mapping[f] as number] ?? "").slice(0, 120);
    return out;
  });
}

/** A ready sample so people can see the expected shape. */
export const SAMPLE_TEXT = [
  "Name\tPhone\tPlan\tStart\tEnd\tPaid\tDue",
  "Ramesh Patil\t9876543210\t1 month\t01/12/2026\t\t600\t400",
  "Sita Jadhav\t9123456789\t3 months\t15/09/2026\t13/12/2026\t2700\t0",
].join("\n");
