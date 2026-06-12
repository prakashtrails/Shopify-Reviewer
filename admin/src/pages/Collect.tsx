import { useState } from "react";
import Emails from "./collect/Emails";
import EmailTemplates from "./collect/EmailTemplates";
import Requests from "./collect/Requests";
import Discounts from "./collect/Discounts";
import ReviewForm from "./collect/ReviewForm";
import ProductGroups from "./collect/ProductGroups";
import Preferences from "./collect/Preferences";

const TABS = [
  { key: "emails", label: "Emails & Scheduling", el: <Emails /> },
  { key: "templates", label: "Email templates", el: <EmailTemplates /> },
  { key: "requests", label: "Review requests", el: <Requests /> },
  { key: "discounts", label: "Discounts", el: <Discounts /> },
  { key: "form", label: "Review form", el: <ReviewForm /> },
  { key: "groups", label: "Product groups", el: <ProductGroups /> },
  { key: "prefs", label: "Preferences", el: <Preferences /> },
];

export default function Collect() {
  const [tab, setTab] = useState("emails");
  return (
    <div>
      <h1 className="text-2xl font-bold mb-5">Collect reviews</h1>
      <div className="flex flex-wrap gap-1 mb-6 border-b border-gray-200 pb-3">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`tab ${tab === t.key ? "tab-active" : "tab-idle"}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {TABS.find((t) => t.key === tab)?.el}
    </div>
  );
}
