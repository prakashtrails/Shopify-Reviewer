export interface Shop {
  id: string;
  shop_domain: string;
  name: string | null;
  email: string | null;
  currency: string | null;
  public_token: string;
  access_token: string | null;
  settings: ShopSettings;
}

export interface ShopSettings {
  widget?: { accent?: string; layout?: "grid" | "list"; show_verified?: boolean };
  form?: { ask_email?: boolean; require_media?: boolean };
  publishing?: { auto_publish?: boolean; auto_publish_min_rating?: number };
  collect?: {
    trigger?: "fulfilled" | "order";
    delay_days?: number;
    max_reminders?: number;
    reminder_spacing_days?: number;
  };
  review_page_url?: string;
  upsell?: { enabled?: boolean; heading?: string; collection_url?: string };
}

export type ReviewStatus = "pending" | "published" | "hidden" | "spam";

export interface Review {
  id: string;
  type: "product" | "store";
  shopify_product_id: number | null;
  product_title: string | null;
  product_handle: string | null;
  rating: number;
  title: string | null;
  body: string | null;
  author_name: string;
  author_email: string | null;
  status: ReviewStatus;
  is_verified: boolean;
  source: string;
  media: { type: "image" | "video"; url: string }[];
  custom_answers: { question: string; answer: string }[];
  reply: { body: string; at: string } | null;
  featured: boolean;
  helpful_count: number;
  flagged_reason: string | null;
  created_at: string;
  published_at: string | null;
}

export interface ReviewRequest {
  id: string;
  order_name: string | null;
  customer_name: string | null;
  customer_email: string;
  line_items: { id: number; title: string }[];
  status: string;
  scheduled_at: string;
  sent_at: string | null;
  reminders_sent: number;
  created_at: string;
}

export interface CustomQuestion {
  id: string;
  question: string;
  type: "text" | "rating" | "choice";
  options: string[];
  position: number;
  active: boolean;
}

export interface DiscountSettings {
  shop_id: string;
  enabled: boolean;
  discount_type: "same" | "different";
  value_type: "fixed" | "percentage";
  text_amount: number;
  photo_amount: number;
  video_amount: number;
  generation_type: "auto" | "shared";
  shared_code: string | null;
  offer_timing: "on_submit" | "via_reminder";
  collection_id: number | null;
}

export interface Referral {
  id: string;
  advocate_name: string | null;
  advocate_email: string;
  referral_code: string;
  friend_discount: number;
  advocate_reward: number;
  store_visits: number;
  orders: number;
  revenue: number;
  created_at: string;
}
