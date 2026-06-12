// Default email template copy for the editor (mirrors the backend
// supabase/functions/_shared/templates.ts). Used as the starting point and for
// live preview when the merchant hasn't customised a template yet.

export interface TemplateDef {
  key: string;
  label: string;
  description: string;
  subject: string;
  heading: string;
  body: string;
  button_text: string;
}

export const TEMPLATE_DEFS: TemplateDef[] = [
  {
    key: "review_request",
    label: "Review request",
    description: "First email asking the customer to review their purchase.",
    subject: "How was your {{product_title}}?",
    heading: "Hi {{customer_name}}, how did we do?",
    body:
      "Thanks for your recent order! We'd love to hear what you think about " +
      "<b>{{product_title}}</b>. It only takes a minute and helps other shoppers.",
    button_text: "Write a review",
  },
  {
    key: "reminder",
    label: "Review request reminder",
    description: "Reminder sent to customers who haven't reviewed yet.",
    subject: "A quick reminder — review your {{product_title}}",
    heading: "Got a minute, {{customer_name}}?",
    body:
      "We noticed you haven't reviewed <b>{{product_title}}</b> yet. " +
      "Your feedback means a lot to us.",
    button_text: "Leave a review",
  },
  {
    key: "photo_reminder",
    label: "Photo / video reminder",
    description: "Encourages customers to add a photo or video for a reward.",
    subject: "Add a photo to your review & get a reward",
    heading: "Show off your {{product_title}} 📸",
    body:
      "Add a photo or video to your review and enjoy a special discount on your " +
      "next order as a thank-you.",
    button_text: "Add a photo",
  },
  {
    key: "thank_you_product",
    label: "Thank you — product review",
    description: "Sent after a product review, optionally with a discount code.",
    subject: "Thanks for your review! 🎉",
    heading: "You're awesome, {{customer_name}}!",
    body:
      "Thank you for reviewing <b>{{product_title}}</b>. " +
      "Here's a little something for your next purchase: <b>{{discount_code}}</b>.",
    button_text: "Shop now",
  },
  {
    key: "thank_you_store",
    label: "Thank you — store review",
    description: "Sent after a store review.",
    subject: "Thank you for your feedback",
    heading: "Thanks, {{customer_name}}!",
    body: "We really appreciate you taking the time to review our store.",
    button_text: "Visit store",
  },
];

export const SAMPLE_VARS: Record<string, string> = {
  customer_name: "Priya",
  product_title: "Men Beige Cotton Pant",
  discount_code: "REV-7A2F9C",
};

export function renderTemplate(tpl: string, vars: Record<string, string>): string {
  return (tpl ?? "").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");
}
