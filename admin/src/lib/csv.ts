// CSV import (Loox / Judge.me / Amazon / AliExpress) + export helpers.
import Papa from "papaparse";

export interface ParsedReview {
  rating: number;
  title: string;
  body: string;
  author_name: string;
  author_email: string | null;
  product_handle: string | null;
  product_title: string | null;
  product_id_raw: string | null;
  media: { type: "image" | "video"; url: string }[];
  created_at: string | null;
  status: "published" | "pending";
}

export type SourceFormat = "loox" | "judgeme" | "amazon" | "aliexpress" | "generic";

// Header fingerprints used to auto-detect the export format.
const SIGNATURES: { format: SourceFormat; has: string[] }[] = [
  { format: "loox", has: ["review_date", "photo"] },
  { format: "judgeme", has: ["reviewer_name", "rating", "body"] },
  { format: "amazon", has: ["review-text", "star-rating"] },
  { format: "aliexpress", has: ["evaluation", "buyer"] },
];

export function detectFormat(headers: string[]): SourceFormat {
  const h = headers.map((x) => x.toLowerCase().trim());
  for (const sig of SIGNATURES) {
    if (sig.has.every((k) => h.some((col) => col.includes(k)))) return sig.format;
  }
  return "generic";
}

function pick(row: Record<string, string>, keys: string[]): string {
  const lower: Record<string, string> = {};
  for (const k of Object.keys(row)) lower[k.toLowerCase().trim()] = row[k];
  for (const key of keys) {
    const v = lower[key.toLowerCase()];
    if (v != null && v !== "") return String(v).trim();
  }
  return "";
}

function splitMedia(value: string): { type: "image" | "video"; url: string }[] {
  if (!value) return [];
  return value
    .split(/[\s,;|]+/)
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//.test(u))
    .map((url) => ({
      type: /\.(mp4|mov|webm)(\?|$)/i.test(url) ? ("video" as const) : ("image" as const),
      url,
    }));
}

function mapRow(format: SourceFormat, row: Record<string, string>): ParsedReview | null {
  const ratingRaw = pick(row, ["rating", "star-rating", "score", "stars", "evaluation"]);
  const rating = Math.max(1, Math.min(5, Math.round(Number(ratingRaw) || 0)));
  if (!rating) return null;

  const author = pick(row, ["reviewer_name", "name", "author", "buyer", "profile-name", "display name"]) || "Anonymous";
  const body = pick(row, ["body", "review", "content", "review-text", "comment", "text", "review_content"]);
  const title = pick(row, ["title", "review_title", "headline", "subject"]);
  const email = pick(row, ["email", "reviewer_email", "customer_email"]);
  const handle = pick(row, ["product_handle", "handle", "product handle"]);
  const productTitle = pick(row, ["product_title", "product", "product_name", "product name", "item"]);
  const productId = pick(row, ["product_id", "product id", "external_product_id"]);
  const media = splitMedia(pick(row, ["photo", "photos", "image", "images", "picture", "media", "video", "image_urls"]));
  const date = pick(row, ["review_date", "date", "created_at", "review date", "time", "timestamp"]);

  return {
    rating,
    title,
    body,
    author_name: author,
    author_email: email || null,
    product_handle: handle || null,
    product_title: productTitle || null,
    product_id_raw: productId || null,
    media,
    created_at: date ? new Date(date).toISOString().replace("Invalid Date", "") || null : null,
    status: "published",
  };
}

export function parseCsv(
  file: File,
): Promise<{ format: SourceFormat; rows: ParsedReview[]; headers: string[]; skipped: number }> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        const headers = res.meta.fields ?? [];
        const format = detectFormat(headers);
        const rows: ParsedReview[] = [];
        let skipped = 0;
        for (const raw of res.data) {
          const mapped = mapRow(format, raw);
          if (mapped) rows.push(mapped);
          else skipped++;
        }
        resolve({ format, rows, headers, skipped });
      },
      error: reject,
    });
  });
}

// Export the given reviews to a downloaded CSV file.
export function exportReviewsCsv(reviews: any[], filename = "reviews.csv") {
  const flat = reviews.map((r) => ({
    rating: r.rating,
    title: r.title ?? "",
    body: r.body ?? "",
    reviewer_name: r.author_name,
    email: r.author_email ?? "",
    product_title: r.product_title ?? "",
    product_id: r.shopify_product_id ?? "",
    status: r.status,
    verified: r.is_verified ? "yes" : "no",
    photos: (r.media ?? []).map((m: any) => m.url).join(" "),
    review_date: r.created_at,
  }));
  const csv = Papa.unparse(flat);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
