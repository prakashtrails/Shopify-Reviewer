// Transactional email sender. Uses Resend (https://resend.com) by default — set
// RESEND_API_KEY and FROM_EMAIL. Swap this one file to use any provider.

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}

export async function sendEmail(msg: EmailMessage): Promise<{ id?: string }> {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("FROM_EMAIL") ?? "reviews@example.com";
  if (!apiKey) {
    // In local/dev without a key, log instead of throwing so flows still work.
    console.log("[email:dev] would send", msg.to, "—", msg.subject);
    return { id: "dev-noop" };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: msg.to,
      subject: msg.subject,
      html: msg.html,
      reply_to: msg.replyTo,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  return res.json();
}

// Branded wrapper around email body content.
export function emailLayout(opts: {
  shopName: string;
  heading: string;
  bodyHtml: string;
  buttonText?: string;
  buttonUrl?: string;
  accent?: string;
}): string {
  const accent = opts.accent ?? "#111827";
  const button = opts.buttonText && opts.buttonUrl
    ? `<tr><td align="center" style="padding:8px 0 24px">
         <a href="${opts.buttonUrl}" style="background:${accent};color:#fff;
            text-decoration:none;padding:14px 28px;border-radius:8px;
            font-weight:600;display:inline-block">${opts.buttonText}</a>
       </td></tr>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f3f4f6;
    font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 0">
      <tr><td align="center">
        <table width="520" cellpadding="0" cellspacing="0"
          style="background:#fff;border-radius:14px;overflow:hidden">
          <tr><td style="padding:28px 36px 8px">
            <div style="font-weight:700;font-size:18px;color:${accent}">
              ${opts.shopName}</div></td></tr>
          <tr><td style="padding:8px 36px 0">
            <h1 style="font-size:22px;margin:0 0 12px;color:#111827">
              ${opts.heading}</h1>
            <div style="font-size:15px;line-height:1.6;color:#374151">
              ${opts.bodyHtml}</div></td></tr>
          ${button}
          <tr><td style="padding:18px 36px 28px;border-top:1px solid #f3f4f6;
            color:#9ca3af;font-size:12px">
            You received this email because you purchased from ${opts.shopName}.
          </td></tr>
        </table>
      </td></tr>
    </table></body></html>`;
}
