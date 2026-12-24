import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { CloudUpload, X } from "lucide-react";
import API, { apiError } from "../../lib/api";
import { Badge, Button, PageHeader } from "../../components/ui";
import { CATEGORIES, coverFor, formatETB, formatDayTime } from "../../lib/format";
import { resizeImage } from "../../lib/image";
import { ErrorBox, Spinner, Toast } from "../../components/organizer/shared";

interface TierRow { key: string; id?: string; name: string; capacity: string; price: string; sold?: number }
interface ApiTier { id: string; name: string; capacity: number; price: number; sold: number }
type Msg = { tone: "ok" | "bad" | "info"; text: string };
const newKey = () => Math.random().toString(36).slice(2);
const toLocalInput = (d: Date) => { const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

export default function CreateEvent() {
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const loc = useLocation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(editing);
  const [loadErr, setLoadErr] = useState("");
  const [saving, setSaving] = useState<"" | "draft" | "publish">("");
  const [msg, setMsg] = useState<Msg | null>((loc.state as { msg?: Msg } | null)?.msg || null);
  const [status, setStatus] = useState("draft");
  const [adminNote, setAdminNote] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [start, setStart] = useState("");
  const [venue, setVenue] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [capacity, setCapacity] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [tiers, setTiers] = useState<TierRow[]>([{ key: newKey(), name: "General Admission", capacity: "", price: "" }]);

  useEffect(() => {
    if (!id) return;
    API.get(`/organizer/events/${id}`).then(({ data: e }) => {
      setTitle(e.title); setStart(toLocalInput(new Date(e.date))); setVenue(e.city && !e.location.includes(e.city) ? `${e.location}, ${e.city}` : e.location);
      setCategory(e.category); setCapacity(String(e.capacity || "")); setDescription(e.description || ""); setImageUrl(e.imageUrl); setStatus(e.status); setAdminNote(e.adminNote ?? null);
      setTiers((e.tiers || []).map((t: ApiTier) => ({ key: t.id, id: t.id, name: t.name, capacity: String(t.capacity), price: String(t.price), sold: t.sold })));
    }).catch((e) => setLoadErr(apiError(e, "Could not load this event."))).finally(() => setLoading(false));
  }, [id]);

  const setTier = (key: string, patch: Partial<TierRow>) => setTiers((ts) => ts.map((t) => (t.key === key ? { ...t, ...patch } : t)));
  const prices = tiers.map((t) => Number(t.price)).filter((n) => t_ok(n));
  function t_ok(n: number) { return Number.isFinite(n) && n >= 0; }
  const from = tiers.some((t) => t.price !== "") && prices.length ? Math.min(...prices) : 0;
  const when = start ? formatDayTime(start) : "Select date & time";

  const pickFile = async (f?: File | null) => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return setMsg({ tone: "bad", text: "Please choose a JPG or PNG image." });
    if (f.size > 5 * 1024 * 1024) return setMsg({ tone: "bad", text: "Image is larger than 5 MB." });
    try { setImageUrl(await resizeImage(f)); setMsg(null); } catch { setMsg({ tone: "bad", text: "Could not read that image." }); }
  };

  const save = async (publish: boolean) => {
    setMsg(null);
    if (!title.trim()) return setMsg({ tone: "bad", text: "Event title is required." });
    if (publish && (!start || !venue.trim())) return setMsg({ tone: "bad", text: "Add a start date and venue before publishing." });
    const parts = venue.split(",").map((s) => s.trim()).filter(Boolean);
    const city = parts.length > 1 ? parts[parts.length - 1] : "Addis Ababa";
    const location = parts.length > 1 ? parts.slice(0, -1).join(", ") : parts[0] || "";
    const filled = tiers.filter((t) => t.name.trim() || t.price || t.capacity);
    const body: Record<string, unknown> = {
      title, description, location, city, category, imageUrl, publish,
      ...(start ? { date: new Date(start).toISOString() } : {}),
      ...(capacity ? { capacity: Number(capacity) } : {}),
      tiers: filled.map((t) => ({ id: t.id, name: t.name, price: t.price === "" ? "" : Number(t.price), capacity: t.capacity === "" ? "" : Number(t.capacity) })),
    };
    setSaving(publish ? "publish" : "draft");
    try {
      const { data } = editing ? await API.put(`/organizer/events/${id}`, body) : await API.post("/organizer/events", body);
      setStatus(data.status);
      const m: Msg = { tone: data.status === "pending" ? "info" : "ok", text: data.message };
      if (!editing) { nav(`/organizer/events/${data.event.id}/edit`, { replace: true, state: { msg: m } }); return; }
      setMsg(m);
    } catch (e) { setMsg({ tone: "bad", text: apiError(e) }); }
    finally { setSaving(""); }
  };

  if (loading) return <Spinner />;
  if (loadErr) return <ErrorBox>{loadErr}</ErrorBox>;

  return (
    <>
      <PageHeader title={editing ? "Edit Event" : "Create Event"} subtitle="Configure event details, cover artwork, venue location, and ETB ticket tiers."
        actions={<Link to="/organizer/events"><Button variant="ghost" size="sm" className="!py-3">Back to My Events</Button></Link>} />
      {msg && <Toast tone={msg.tone}>{msg.text}</Toast>}
      {editing && status === "changes_requested" && adminNote && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-warn bg-warn-soft px-5 py-4 text-sm text-warn">
          <span className="mt-0.5 shrink-0 text-lg font-bold">!</span>
          <div><span className="font-semibold">Admin requested changes:</span> {adminNote}<br /><span className="mt-1 block text-warn/80">Make your updates below and click "Resubmit for Review".</span></div>
        </div>
      )}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_302px]">
        <div className="card p-4 sm:p-8">
          <h2 className="text-xl font-semibold text-ink sm:text-2xl">Event Details</h2>
          <p className="mt-1 text-sm text-ink-soft">This information appears on your public MELA event page.</p>
          <div className="mt-7 space-y-5">
            <div><label className="label">Event Title</label><input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Ethio-Jazz Night at Ghion Hotel" /></div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div><label className="label">Start Date & Time</label><input type="datetime-local" className="field" value={start} onChange={(e) => setStart(e.target.value)} /></div>
              <div><label className="label">Venue & City</label><input className="field" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="National Theatre, Addis Ababa" /></div>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div><label className="label">Category</label><select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div><label className="label">Total Capacity</label><input type="number" min={0} className="field" value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="350" /></div>
            </div>
            <div><label className="label">Event Description</label><textarea rows={4} className="field resize-none" value={description} onChange={(e) => setDescription(e.target.value)} /></div>

            <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pickFile(e.dataTransfer.files[0]); }}
              className="flex flex-col items-center rounded-2xl border-2 border-dashed border-line bg-surface-alt px-6 py-10 text-center">
              <CloudUpload size={28} className="text-brand" />
              <div className="mt-3 font-medium text-ink">{imageUrl ? "Cover artwork selected" : "Upload Event Cover Artwork"}</div>
              <div className="mt-1 text-sm text-ink-soft">16:9 or 3:2 high-resolution JPG/PNG (max 5 MB)</div>
              <div className="mt-4 flex gap-2">
                <button type="button" onClick={() => fileRef.current?.click()} className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-medium text-ink hover:bg-surface-alt">Choose File</button>
                {imageUrl && <button type="button" onClick={() => setImageUrl(null)} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-medium text-bad hover:bg-surface-alt">Remove</button>}
              </div>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
            </div>

            <div>
              <div className="flex items-end justify-between">
                <div><div className="text-[15px] font-medium text-ink">Ticket Tiers (ETB)</div><div className="text-sm text-ink-soft">Define pricing and allocation per tier.</div></div>
                <button type="button" onClick={() => setTiers((t) => [...t, { key: newKey(), name: "", capacity: "", price: "" }])} className="text-[15px] font-medium text-brand">+ Add Tier</button>
              </div>
              <div className="mt-4 space-y-3">
                {tiers.map((t) => (
                  <div key={t.key} className="grid grid-cols-[1fr_28px] items-start gap-3 sm:grid-cols-[1fr_1fr_1fr_28px] sm:items-center">
                    <input className="field sm:col-auto col-span-1" aria-label="Tier name" placeholder="Tier name" value={t.name} onChange={(e) => setTier(t.key, { name: e.target.value })} />
                    <input className="field hidden sm:block" aria-label="Tier capacity" type="number" min={1} placeholder="Capacity" value={t.capacity} onChange={(e) => setTier(t.key, { capacity: e.target.value })} />
                    <div className="relative hidden sm:block"><input className="field pr-14" aria-label="Tier price" type="number" min={0} placeholder="Price" value={t.price} onChange={(e) => setTier(t.key, { price: e.target.value })} /><span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-ink-muted">ETB</span></div>
                    <button type="button" aria-label="Remove tier" disabled={tiers.length === 1} onClick={() => setTiers((ts) => ts.filter((x) => x.key !== t.key))} className="text-ink-muted hover:text-bad disabled:opacity-30" title={t.sold ? "Tiers with sales are deactivated, not deleted" : "Remove"}><X size={18} /></button>
                    {/* Mobile-only second row for capacity + price */}
                    <input className="field sm:hidden" aria-label="Tier capacity" type="number" min={1} placeholder="Capacity" value={t.capacity} onChange={(e) => setTier(t.key, { capacity: e.target.value })} />
                    <div className="relative sm:hidden"><input className="field pr-14" aria-label="Tier price" type="number" min={0} placeholder="Price" value={t.price} onChange={(e) => setTier(t.key, { price: e.target.value })} /><span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-ink-muted">ETB</span></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap justify-end gap-3 border-t border-line pt-6">
            <Button variant="ghost" disabled={!!saving} onClick={() => save(false)}>{saving === "draft" ? "Saving…" : "Save Draft"}</Button>
            <Button disabled={!!saving} onClick={() => save(true)}>{saving === "publish" ? "Submitting…" : status === "changes_requested" ? "Resubmit for Review" : "Publish Event"}</Button>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card overflow-hidden">
            <img src={coverFor(title || "preview", imageUrl)} alt="" className="h-[175px] w-full object-cover" />
            <div className="p-6">
              <Badge tone="brand" className="!py-0.5">Live Preview</Badge>
              <h3 className="mt-3 text-[26px] font-semibold leading-tight text-ink">{title || "Untitled event"}</h3>
              <div className="mt-2 font-mono text-sm text-ink-soft">{when}</div>
              <div className="mt-2 text-sm text-ink-soft">{venue || "Venue, City"}</div>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-4"><span className="text-sm text-ink-soft">Starting from</span><span className="text-lg font-semibold text-ink">{formatETB(from)}</span></div>
              {editing && <div className="mt-3 text-xs text-ink-muted">Status: <b>{status === "approved" ? "Published" : status}</b></div>}
            </div>
          </div>
          <div className="card p-6">
            <div className="font-medium text-ink">MELA Publishing Checklist</div>
            <ol className="mt-3 space-y-1.5 text-sm text-ink-soft">
              <li>1. Title, venue, and date verified</li>
              <li>2. At least one ETB ticket tier active</li>
              <li>3. QR gate check-in enabled automatically</li>
            </ol>
          </div>
        </div>
      </div>
    </>
  );
}
