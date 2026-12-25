import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, Empty, PageHeader } from "../../components/ui";
import { toneFor } from "../../components/ui/tone";
import { FilterChips, HeaderLink, Kpi, LoadState, RowBtn, SearchBox, StatusPill, Toast, TBL } from "../../components/admin";
import API, { apiError } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useToast, plural } from "../../components/admin/helpers";
import { formatETB } from "../../lib/format";

interface U { id: string; name: string; email: string; phone: string | null; role: string; status: string; orders: number; spend: number; events: number; gmv: number }
interface Data { kpis: { total: number; verifiedAttendees: number; verifiedPct: number; suspended: number; newThisWeek: number; active: number }; users: U[] }
type Role = "" | "attendee" | "organizer";

export default function UserManagement() {
  const [role, setRole] = useState<Role>("");
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [viewing, setViewing] = useState<U | null>(null);
  const [deleting, setDeleting] = useState<U | null>(null);
  const [deletebusy, setDeleteBusy] = useState(false);
  useEffect(() => { const t = setTimeout(() => setDq(q), 300); return () => clearTimeout(t); }, [q]);
  const { data, loading, error, reload } = useApi<Data>("/admin/users", { role, q: dq });
  const nav = useNavigate();
  const toast = useToast();
  const setStatus = async (u: U) => {
    const status = u.status === "suspended" ? "active" : "suspended";
    try { await API.patch(`/admin/users/${u.id}`, { status }); toast.show(status === "active" ? "Account reactivated" : "Account suspended"); void reload(); }
    catch (e) { toast.show(apiError(e, "Something went wrong")); }
  };
  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try { await API.delete(`/admin/users/${deleting.id}`); toast.show(`${deleting.name}'s account deleted`); setDeleting(null); void reload(); }
    catch (e) { toast.show(apiError(e, "Could not delete account")); }
    finally { setDeleteBusy(false); }
  };
  const k = data?.kpis;
  return (
    <div>
      <PageHeader title="User Management" subtitle="Search, audit, and manage attendee and organizer accounts across MELA."
        actions={<><HeaderLink to="/">Public Site</HeaderLink><StatusPill tone="ok" dot>{(k?.active ?? 0).toLocaleString()} Active</StatusPill></>} />
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
          <Kpi label="Total Registered Users" value={(k?.total ?? 0).toLocaleString()} hint={`+${(k?.newThisWeek ?? 0).toLocaleString()} this week`} hintClass="text-ok" />
          <Kpi label="Verified Attendees" value={(k?.verifiedAttendees ?? 0).toLocaleString()} hint={`${k?.verifiedPct ?? 0}% email verified`} />
          <Kpi label="Suspended Accounts" value={k?.suspended ?? 0} valueClass="text-bad" hint="Flagged for policy violations" />
        </div>
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6 sm:py-6 md:px-8 md:py-6">
            <SearchBox value={q} onChange={setQ} placeholder="Search by name, email, or phone..." className="w-full max-w-[420px]" />
            <FilterChips<Role> value={role} onChange={setRole} options={[{ id: "", label: "All Roles" }, { id: "attendee", label: "Attendees" }, { id: "organizer", label: "Organizers" }]} />
          </div>
          <LoadState loading={loading} error={error} onRetry={reload} hasData={!!data} />
          {data && (data.users.length === 0 ? <div className="p-6"><Empty>No users match your search.</Empty></div> : (
            <div className="overflow-x-auto">
            <table className={TBL}>
              <thead className="border-y border-line bg-surface-alt"><tr>
                <th className="th px-4 sm:px-6 md:px-8">User</th><th className="th">Role</th><th className="th">Orders / Spend</th><th className="th">Status</th><th className="th px-4 sm:px-6 md:px-8 text-right">Action</th>
              </tr></thead>
              <tbody className="divide-y divide-line">
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td className="td px-4 sm:px-6 md:px-8"><div className="font-medium">{u.name}</div><div className="text-ink-soft">{u.email}{u.phone ? ` · ${u.phone}` : ""}</div></td>
                    <td className="td capitalize">{u.role}</td>
                    <td className="td">{u.role === "organizer" ? `${plural(u.events, "event")} · ${formatETB(u.gmv)}` : `${plural(u.orders, "order")} · ${formatETB(u.spend)}`}</td>
                    <td className="td"><Badge tone={toneFor(u.status)}>{u.status === "suspended" ? "Suspended" : "Active"}</Badge></td>
                    <td className="td px-4 sm:px-6 md:px-8"><div className="flex justify-end gap-2">
                      {u.role === "organizer" ? <RowBtn onClick={() => nav(`/organizers/${u.id}`)}>Studio</RowBtn> : <RowBtn onClick={() => setViewing(u)}>View</RowBtn>}
                      {u.role !== "admin" && <RowBtn onClick={() => setStatus(u)}>{u.status === "suspended" ? "Reactivate" : "Suspend"}</RowBtn>}
                      {u.role !== "admin" && <RowBtn onClick={() => setDeleting(u)} className="!text-bad hover:!bg-bad-soft">Delete</RowBtn>}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          ))}
        </section>
      </div>
      {viewing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setViewing(null)}>
          <div className="card w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-xl font-bold">{viewing.name}</h3>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-ink-soft">Email</dt><dd>{viewing.email}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-soft">Phone</dt><dd>{viewing.phone || "-"}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-soft">Role</dt><dd className="capitalize">{viewing.role}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-soft">Orders</dt><dd>{viewing.orders}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-soft">Lifetime spend</dt><dd>{formatETB(viewing.spend)}</dd></div>
            </dl>
            <div className="mt-5 flex justify-end"><RowBtn onClick={() => setViewing(null)}>Close</RowBtn></div>
          </div>
        </div>
      )}
      {deleting && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setDeleting(null)}>
          <div className="card w-full max-w-sm p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-xl font-bold text-ink">Delete Account</h3>
            <p className="mt-3 text-[15px] text-ink-soft">Are you sure you want to permanently delete <span className="font-semibold text-ink">{deleting.name}</span>'s account? This cannot be undone. A notification email will be sent to <span className="font-semibold">{deleting.email}</span>.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setDeleting(null)} className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-alt">Cancel</button>
              <button onClick={confirmDelete} disabled={deletebusy} className="rounded-xl bg-bad px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60">{deletebusy ? "Deleting…" : "Delete Account"}</button>
            </div>
          </div>
        </div>
      )}
      <Toast msg={toast.msg} />
    </div>
  );
}
