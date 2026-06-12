import { useState } from "react";
import { useShop } from "../../lib/ShopContext";
import { Section, Field } from "../../components/ui";

export default function Emails() {
  const { shop, updateSettings } = useShop();
  const c = shop?.settings?.collect ?? {};
  const [form, setForm] = useState({
    trigger: c.trigger ?? "fulfilled",
    delay_days: c.delay_days ?? 5,
    max_reminders: c.max_reminders ?? 2,
    reminder_spacing_days: c.reminder_spacing_days ?? 4,
  });
  const [saved, setSaved] = useState(false);

  async function save() {
    await updateSettings({ collect: { ...c, ...form } });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <Section
      title="Emails and scheduling"
      desc="Control when the first review-request email is sent and how reminders work."
      actions={<button className="btn-primary" onClick={save}>{saved ? "Saved ✓" : "Save"}</button>}
    >
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Send the request" hint="When a customer becomes eligible for a request.">
          <select className="input" value={form.trigger}
            onChange={(e) => setForm({ ...form, trigger: e.target.value as any })}>
            <option value="fulfilled">After order is fulfilled (recommended)</option>
            <option value="order">After order is placed</option>
          </select>
        </Field>
        <Field label="Delay" hint="Days to wait after the trigger before emailing.">
          <div className="flex items-center gap-2">
            <input type="number" min={0} className="input w-24" value={form.delay_days}
              onChange={(e) => setForm({ ...form, delay_days: Number(e.target.value) })} />
            <span className="text-sm text-gray-500">days</span>
          </div>
        </Field>
        <Field label="Number of reminders" hint="Reminders sent to customers who haven't reviewed yet.">
          <select className="input" value={form.max_reminders}
            onChange={(e) => setForm({ ...form, max_reminders: Number(e.target.value) })}>
            <option value={0}>No reminders</option>
            <option value={1}>Send 1 reminder</option>
            <option value={2}>Send 2 reminders (recommended)</option>
            <option value={3}>Send 3 reminders</option>
          </select>
        </Field>
        <Field label="Reminder spacing" hint="Days between each reminder.">
          <div className="flex items-center gap-2">
            <input type="number" min={1} className="input w-24" value={form.reminder_spacing_days}
              onChange={(e) => setForm({ ...form, reminder_spacing_days: Number(e.target.value) })} />
            <span className="text-sm text-gray-500">days</span>
          </div>
        </Field>
      </div>

      <div className="mt-4 rounded-lg bg-blue-50 border border-blue-200 p-3 text-sm text-blue-800">
        Requests are queued automatically from the Shopify <b>orders/fulfilled</b> webhook
        and sent by the <code>send-review-requests</code> cron function. Make sure that
        function is scheduled (see <b>Settings → Integration</b>).
      </div>
    </Section>
  );
}
