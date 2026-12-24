import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import API, { apiError } from "../../lib/api";
import { Badge, Button, Empty, PageHeader } from "../../components/ui";
import { formatETB, formatDay } from "../../lib/format";
import { ErrorBox, EventSelect, Spinner, Toast } from "../../components/organizer/shared";
import { copyText, useOrgEvents, useSelectedEvent } from "../../components/organizer/helpers";

interface Tier { id: string; name: string; price: number; capacity: number; sold: number; active: boolean }
interface Promo { id: string; code: string; discount: number; fixedAmount: number | null; tierName: string | null; maxUses: number; usedCount: number; active: boolean; expiresAt: string | null; eventId: string }

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onMouseDown={onClose}>
      <div role="dialog" aria-label={title} className="card w-full max-w-md p-6 shadow-pop" onMouseDown={(e) => e.stopPropagation()}>
        <h3 className="mb-4 text-xl font-semibold text-ink">{title}</h3>{children}
      </div>
    </div>
  );
}

export default function TicketSetup() {
  const { events, loading, error, reload } = useOrgEvents();
  const [event, select] = useSelectedEvent(events);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [tierForm, setTierForm] = useState<{ id?: string; name: string; price: string; capacity: string; active: boolean } | null>(null);
  const [promoForm, setPromoForm] = useState<{ code: string; kind: "percent" | "fixed"; value: string; tierName: string; maxUses: string } | null>(null);
  const [formErr, setFormErr] = useState("");
  const eventId = event?.id;

  const load = useCallback(async () => {
    if (!eventId) return;
    setBusy(true);
    try {
      const [e, p] = await Promise.all([API.get(`/organizer/events/${eventId}`), API.get(`/organizer/promo-codes`, { params: { eventId } })]);
      setTiers(e.data.tiers || []); setPromos(p.data); setErr("");
    } catch (x) { setErr(apiError(x, "Could not load tiers.")); }
    finally { setBusy(false); }
  }, [eventId]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setMsg(""); setErr("");
    try { await fn(); if (ok) setMsg(ok); await Promise.all([load(), reload()]); return true; }
    catch (x) { setErr(apiError(x)); return false; }
  };

  const saveTier = async (e: FormEvent) => {
    e.preventDefault(); if (!tierForm || !eventId) return; setFormErr("");
    const body = { name: tierForm.name, price: tierForm.price === "" ? "" : Number(tierForm.price), capacity: tierForm.capacity === "" ? "" : Number(tierForm.capacity), active: tierForm.active };
    try {
      if (tierForm.id) await API.put(`/organizer/tiers/${tierForm.id}`, body); else await API.post(`/organizer/events/${eventId}/tiers`, body);
      setTierForm(null); await Promise.all([load(), reload()]);
    } catch (x) { setFormErr(apiError(x)); }
  };
  const savePromo = async (e: FormEvent) => {
    e.preventDefault(); if (!promoForm || !eventId) return; setFormErr("");
    try {
      await API.post("/organizer/promo-codes", { eventId, code: promoForm.code, tierName: promoForm.tierName || null, maxUses: Number(promoForm.maxUses) || 100,
        ...(promoForm.kind === "percent" ? { discount: Number(promoForm.value) } : { fixedAmount: Number(promoForm.value) }) });
      setPromoForm(null); await load();
    } catch (x) { setFormErr(apiError(x)); }
  };
  const copy = async (code: string) => setMsg((await copyText(code)) ? `Copied ${code}` : "Could not copy to clipboard");

  const header = <PageHeader title="Ticket Setup & Pricing" subtitle="Control ETB ticket tiers, promo codes, sales windows, and remaining capacity." actions={<>
    {event && <Link to={`/events/${event.id}`}><Button variant="ghost" size="sm" className="!py-3">View Public Listing</Button></Link>}
    <Link to="/organizer/events/new"><Button size="sm" className="!py-3"><Plus size={18} />New Event</Button></Link></>} />;

  if (loading) return <>{header}<Spinner /></>;
  if (error) return <>{header}<ErrorBox onRetry={reload}>{error}</ErrorBox></>;
  if (!event) return <>{header}<Empty>Create an event first to configure ticket tiers.</Empty></>;

  const sold = tiers.reduce((s, t) => s + t.sold, 0), cap = tiers.reduce((s, t) => s + t.capacity, 0);
  const activeTiers = tiers.filter((t) => t.active && t.sold < t.capacity);
  const avg = activeTiers.length ? activeTiers.reduce((s, t) => s + t.price, 0) / activeTiers.length : 0;
  const promoText = (p: Promo) => `${p.fixedAmount ? `${formatETB(p.fixedAmount)} off` : `${p.discount}% off`} ${p.tierName || "all tiers"} · ${p.usedCount} / ${p.maxUses} used`;
  const promoActive = (p: Promo) => p.active && p.usedCount < p.maxUses && (!p.expiresAt || new Date(p.expiresAt) > new Date());

  return (
    <>
      {header}
      {msg && <Toast tone="ok">{msg}</Toast>}
      {err && <div className="mb-6"><ErrorBox>{err}</ErrorBox></div>}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="card p-6">
          <div className="text-sm text-ink-soft">Selected Event</div>
          <div className="relative mt-1">
            <div className="truncate font-display text-2xl font-semibold text-ink">{event.title.split(":")[0]}</div>
            <EventSelect events={events} value={event.id} onChange={select} className="!absolute !inset-0 !h-full !w-full cursor-pointer !border-0 !bg-transparent !p-0 opacity-0" />
          </div>
          <div className="mt-1 truncate text-sm text-ink-muted">{formatDay(event.date)} · {event.location}</div>
        </div>
        <div className="card p-6"><div className="text-sm text-ink-soft">Total Inventory Sold</div><div className="mt-2 font-display text-3xl font-bold">{sold} / {cap}</div><div className="mt-1 text-sm text-ok">{Math.max(0, cap - sold)} tickets remaining</div></div>
        <div className="card p-6"><div className="text-sm text-ink-soft">Average Ticket Price</div><div className="mt-2 font-display text-3xl font-bold">{formatETB(avg)}</div><div className="mt-1 text-sm text-ink-muted">Across {activeTiers.length} active tier{activeTiers.length === 1 ? "" : "s"}</div></div>
      </div>

      <div className="card mt-6 overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-6">
          <div><h2 className="text-xl font-semibold text-ink sm:text-2xl">Ticket Tiers</h2><p className="mt-1 text-sm text-ink-soft">Pause or resume individual tiers in real time.</p></div>
          <Button size="sm" onClick={() => { setFormErr(""); setTierForm({ name: "", price: "", capacity: "", active: true }); }}>+ Add Tier</Button>
        </div>
        {busy && tiers.length === 0 ? <Spinner /> : tiers.length === 0 ? <p className="border-t border-line p-6 text-sm text-ink-muted">No tiers yet. Add your first tier to start selling.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full border-t border-line">
              <thead className="bg-surface-alt"><tr><th className="th">Tier Name</th><th className="th">Price</th><th className="th">Sold / Cap</th><th className="th">Status</th><th className="th text-right">Action</th></tr></thead>
              <tbody className="divide-y divide-line">
                {[...tiers].sort((a, b) => a.price - b.price).map((t) => {
                  const out = t.sold >= t.capacity;
                  return (
                    <tr key={t.id}>
                      <td className="td font-medium">{t.name}</td><td className="td whitespace-nowrap">{formatETB(t.price)}</td><td className="td whitespace-nowrap">{t.sold} / {t.capacity}</td>
                      <td className="td">{out ? <Badge>Sold Out</Badge> : t.active ? <Badge tone="ok">On Sale</Badge> : <Badge tone="warn">Paused</Badge>}</td>
                      <td className="td text-right">
                        {out ? <span className="text-ink-soft">Closed</span> : (
                          <div className="flex justify-end gap-2">
                            <button onClick={() => { setFormErr(""); setTierForm({ id: t.id, name: t.name, price: String(t.price), capacity: String(t.capacity), active: t.active }); }} className="rounded-xl px-3 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft">Edit</button>
                            <button onClick={() => act(() => API.patch(`/organizer/tiers/${t.id}/pause`, { active: !t.active }))} className="rounded-xl border border-line bg-white px-4 py-1.5 text-sm font-medium text-ink hover:bg-surface-alt">{t.active ? "Pause" : "Resume"}</button>
                          </div>)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card mt-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="text-xl font-semibold text-ink sm:text-2xl">Promo & Partner Codes</h2><p className="mt-1 text-sm text-ink-soft">Track redemptions for influencer and community discounts.</p></div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => { setFormErr(""); setPromoForm({ code: "", kind: "percent", value: "", tierName: "", maxUses: "50" }); }}>+ New Code</Button>
            {promos[0] && <Button variant="ghost" size="sm" onClick={() => copy(promos[0].code)}>Copy {promos[0].code}</Button>}
          </div>
        </div>
        {promos.length === 0 ? <p className="mt-6 text-sm text-ink-muted">No promo codes for this event yet.</p> : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {promos.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-alt px-5 py-4">
                <div><div className="font-mono text-[15px] font-semibold text-ink">{p.code}</div><div className="mt-0.5 text-sm text-ink-soft">{promoText(p)}</div></div>
                <div className="flex items-center gap-3">
                  <button onClick={() => copy(p.code)} className="text-xs font-medium text-brand">Copy</button>
                  <button onClick={() => window.confirm(`Delete ${p.code}?`) && act(() => API.delete(`/organizer/promo-codes/${p.id}`), `Deleted ${p.code}`)} className="text-xs font-medium text-ink-muted hover:text-bad">Delete</button>
                  <Badge tone={promoActive(p) ? "ok" : "neutral"}>{promoActive(p) ? "Active" : "Inactive"}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {tierForm && (
        <Modal title={tierForm.id ? "Edit tier" : "Add ticket tier"} onClose={() => setTierForm(null)}>
          <form onSubmit={saveTier} className="space-y-4">
            <div><label className="label">Tier name</label><input className="field" required value={tierForm.name} onChange={(e) => setTierForm({ ...tierForm, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Price (ETB)</label><input className="field" type="number" min={0} required value={tierForm.price} onChange={(e) => setTierForm({ ...tierForm, price: e.target.value })} /></div>
              <div><label className="label">Capacity</label><input className="field" type="number" min={1} required value={tierForm.capacity} onChange={(e) => setTierForm({ ...tierForm, capacity: e.target.value })} /></div>
            </div>
            {formErr && <p className="text-sm text-bad">{formErr}</p>}
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface-alt px-4 py-3">
              <div>
                <div className="text-sm font-medium text-ink">On sale</div>
                <div className="text-xs text-ink-soft">Visible and purchasable on the event page</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={tierForm.active}
                onClick={() => setTierForm({ ...tierForm, active: !tierForm.active })}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none ${tierForm.active ? "bg-brand" : "bg-gray-300"}`}
              >
                <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${tierForm.active ? "translate-x-5" : "translate-x-0"}`} />
              </button>
            </div>
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={() => setTierForm(null)}>Cancel</Button><Button type="submit" size="sm">Save tier</Button></div>
          </form>
        </Modal>
      )}
      {promoForm && (
        <Modal title="New promo code" onClose={() => setPromoForm(null)}>
          <form onSubmit={savePromo} className="space-y-4">
            <div><label className="label">Code</label><input className="field font-mono uppercase" required placeholder="ADDIS20" value={promoForm.code} onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Discount type</label><select className="field" value={promoForm.kind} onChange={(e) => setPromoForm({ ...promoForm, kind: e.target.value as "percent" | "fixed" })}><option value="percent">Percent off</option><option value="fixed">ETB off</option></select></div>
              <div><label className="label">{promoForm.kind === "percent" ? "Percent" : "Amount (ETB)"}</label><input className="field" type="number" min={1} required value={promoForm.value} onChange={(e) => setPromoForm({ ...promoForm, value: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Applies to</label><select className="field" value={promoForm.tierName} onChange={(e) => setPromoForm({ ...promoForm, tierName: e.target.value })}><option value="">All tiers</option>{tiers.map((t) => <option key={t.id}>{t.name}</option>)}</select></div>
              <div><label className="label">Max uses</label><input className="field" type="number" min={1} value={promoForm.maxUses} onChange={(e) => setPromoForm({ ...promoForm, maxUses: e.target.value })} /></div>
            </div>
            {formErr && <p className="text-sm text-bad">{formErr}</p>}
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={() => setPromoForm(null)}>Cancel</Button><Button type="submit" size="sm">Create code</Button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
