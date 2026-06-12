// Default email template copy. Stored per-shop in email_templates once edited,
// but these provide the out-of-the-box defaults and {{placeholders}}.

export interface TemplateDef {
  key: string;
  subject: string;
  heading: string;
  body: string;        // supports {{customer_name}}, {{product_title}}, {{discount_code}}
  button_text: string;
}

export const DEFAULT_TEMPLATES: TemplateDef[] = [
  {
    key: "review_request",
    subject: "How was your {{product_title}}?",
    heading: "Hi {{customer_name}}, how did we do?",
    body:
      "Thanks for your recent order! We'd love to hear what you think about " +
      "<b>{{product_title}}</b>. It only takes a minute and helps other shoppers.",
    button_text: "Write a review",
  },
  {
    key: "reminder",
    subject: "A quick reminder — review your {{product_title}}",
    heading: "Got a minute, {{customer_name}}?",
    body:
      "We noticed you haven't reviewed <b>{{product_title}}</b> yet. " +
      "Your feedback means a lot to us.",
    button_text: "Leave a review",
  },
  {
    key: "photo_reminder",
    subject: "Add a photo to your review & get a reward",
    heading: "Show off your {{product_title}} 📸",
    body:
      "Add a photo or video to your review and enjoy a special discount on your " +
      "next order as a thank-you.",
    button_text: "Add a photo",
  },
  {
    key: "thank_you_product",
    subject: "Thanks for your review! 🎉",
    heading: "You're awesome, {{customer_name}}!",
    body:
      "Thank you for reviewing <b>{{product_title}}</b>. " +
      "Here's a little something for your next purchase: " +
      "<b>{{discount_code}}</b>.",
    button_text: "Shop now",
  },
  {
    key: "thank_you_store",
    subject: "Thank you for your feedback",
    heading: "Thanks, {{customer_name}}!",
    body: "We really appreciate you taking the time to review our store.",
    button_text: "Visit store",
  },
];

export function renderTemplate(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");
}
