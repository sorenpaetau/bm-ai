import { markRequestDone } from "./actions";

export type ChangeRequest = { id: string; message: string; status: string; createdAt: Date; productName?: string | null };

const STATUS: Record<string, { label: string; tone: string }> = {
  new: { label: "Sent to B&M", tone: "bg-amber-100 text-amber-900" },
  working: { label: "B&M is on it", tone: "bg-sky-100 text-sky-900" },
  done: { label: "Done", tone: "bg-emerald-100 text-emerald-900" },
};

/** A winery's requests to B&M with their status. Staff get a "Mark done" button. */
export function RequestList({ requests, staff = false }: { requests: ChangeRequest[]; staff?: boolean }) {
  if (!requests.length) return null;
  return (
    <ul className="space-y-2">
      {requests.map((r) => {
        const s = STATUS[r.status] ?? STATUS.new;
        return (
          <li key={r.id} className="rounded-lg border border-line bg-surface p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span className={`rounded-full px-2 py-0.5 font-medium ${s.tone}`}>{s.label}</span>
              {r.productName && <span className="font-medium text-ink">{r.productName}</span>}
              <span>{r.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
              {staff && r.status !== "done" && (
                <form action={markRequestDone.bind(null, r.id)} className="ml-auto">
                  <button type="submit" className="font-semibold text-brand underline">
                    Mark done
                  </button>
                </form>
              )}
            </div>
            <p className="mt-1.5 whitespace-pre-line">{r.message}</p>
          </li>
        );
      })}
    </ul>
  );
}
