// Thin client for the public-api edge function.

export interface WidgetConfig {
  apiBase: string;     // e.g. https://xxxx.supabase.co/functions/v1/public-api
  shopToken: string;   // shop public_token
  productId?: string;  // shopify product id (numeric, as string)
  productTitle?: string;
  productHandle?: string;
  accent?: string;
}

export interface ReviewSummary {
  total: number;
  average: number;
  distribution: Record<string, number>;
}

export interface Review {
  id: string;
  rating: number;
  title?: string;
  body?: string;
  author_name: string;
  is_verified: boolean;
  media: { type: "image" | "video"; url: string; thumb?: string }[];
  custom_answers: { question: string; answer: string }[];
  reply?: { body: string; at: string };
  featured: boolean;
  helpful_count: number;
  created_at: string;
  product_title?: string;
}

export class Api {
  constructor(private cfg: WidgetConfig) {}

  private headers() {
    return {
      "Content-Type": "application/json",
      "x-shop-token": this.cfg.shopToken,
    };
  }

  async list(opts: { page?: number; sort?: string; rating?: number }) {
    const p = new URLSearchParams();
    if (this.cfg.productId) p.set("product_id", this.cfg.productId);
    if (opts.page) p.set("page", String(opts.page));
    if (opts.sort) p.set("sort", opts.sort);
    if (opts.rating) p.set("rating", String(opts.rating));
    const res = await fetch(`${this.cfg.apiBase}/reviews?${p}`, {
      headers: this.headers(),
    });
    return res.json() as Promise<{
      reviews: Review[];
      total: number;
      page: number;
      per_page: number;
      summary: ReviewSummary;
    }>;
  }

  async summary() {
    const p = new URLSearchParams();
    if (this.cfg.productId) p.set("product_id", this.cfg.productId);
    const res = await fetch(`${this.cfg.apiBase}/summary?${p}`, {
      headers: this.headers(),
    });
    return res.json() as Promise<ReviewSummary>;
  }

  async form() {
    const res = await fetch(`${this.cfg.apiBase}/form`, { headers: this.headers() });
    return res.json();
  }

  async getRequest(token: string) {
    const res = await fetch(`${this.cfg.apiBase}/request?token=${token}`, {
      headers: this.headers(),
    });
    return res.json();
  }

  async uploadMedia(file: File): Promise<{ type: "image" | "video"; url: string }> {
    const signed = await fetch(`${this.cfg.apiBase}/upload-url`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ filename: file.name, content_type: file.type }),
    }).then((r) => r.json());

    // Upload straight to Supabase Storage with the signed URL.
    await fetch(signed.signed_url, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    return {
      type: file.type.startsWith("video") ? "video" : "image",
      url: signed.public_url,
    };
  }

  async submit(payload: Record<string, unknown>) {
    const res = await fetch(`${this.cfg.apiBase}/reviews`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(payload),
    });
    return res.json();
  }

  async helpful(reviewId: string) {
    await fetch(`${this.cfg.apiBase}/helpful`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ review_id: reviewId }),
    });
  }

  async listQA(): Promise<{ items: QA[] }> {
    const p = new URLSearchParams();
    if (this.cfg.productId) p.set("product_id", this.cfg.productId);
    const res = await fetch(`${this.cfg.apiBase}/qa?${p}`, { headers: this.headers() });
    return res.json();
  }

  async submitQuestion(payload: Record<string, unknown>) {
    const res = await fetch(`${this.cfg.apiBase}/qa`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(payload),
    });
    return res.json();
  }
}

export interface QA {
  id: string;
  question: string;
  answer: string | null;
  asker_name: string | null;
  answered_at: string | null;
  helpful_count: number;
  created_at: string;
}
