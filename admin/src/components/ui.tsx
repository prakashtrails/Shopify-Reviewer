import { ReactNode } from "react";

export function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 rounded-full transition ${
        checked ? "bg-brand" : "bg-gray-300"
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${
          checked ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    published: "bg-green-100 text-green-700",
    pending: "bg-amber-100 text-amber-700",
    hidden: "bg-gray-100 text-gray-600",
    spam: "bg-red-100 text-red-700",
    sent: "bg-blue-100 text-blue-700",
    scheduled: "bg-gray-100 text-gray-600",
    opened: "bg-indigo-100 text-indigo-700",
    reviewed: "bg-green-100 text-green-700",
    failed: "bg-red-100 text-red-700",
    cancelled: "bg-gray-100 text-gray-500",
  };
  return <span className={`pill ${map[status] ?? "bg-gray-100 text-gray-600"}`}>{status}</span>;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="mb-4">
      <label className="label">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
    </div>
  );
}

export function Section({ title, desc, children, actions }: {
  title: string; desc?: string; children: ReactNode; actions?: ReactNode;
}) {
  return (
    <div className="card p-6 mb-6">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-semibold text-base">{title}</h3>
          {desc && <p className="text-sm text-gray-500 mt-0.5">{desc}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-center text-gray-400 py-16 text-sm">{children}</div>;
}
