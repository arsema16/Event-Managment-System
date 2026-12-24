import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BadgeCheck, Plus } from "lucide-react";
import API, { errMsg } from "../../lib/api";
import { useAuth } from "../../lib/authContext";
import { ErrorBox, MiniEventCard, type PublicEvent } from "../../components/public";
import { useApi } from "../../lib/useApi";
import NotFoundState from "../../components/public/NotFoundState";

interface Profile {
  id: string; name: string; bio?: string | null; city?: string | null; email: string; avatarUrl?: string | null; kycStatus: string;
  eventsHosted: number; followerCount: number; isFollowing: boolean; upcoming: PublicEvent[]; past: PublicEvent[];
}

const BANNERS = ["lalibela", "lake-tana", "gondar-fasil", "entoto", "timket", "hero-addis"].map((n) => `/ethiopia/${n}.jpg`);
/** Stable Ethiopian banner photo per organizer (no per-organizer banner upload yet). */
const bannerFor = (id: string) => BANNERS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % BANNERS.length];

export default function OrganizerPublicProfile() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const { data: p, loading, error, reload } = useApi<Profile>(`/public/organizers/${id}`, undefined, user?.id);
  const [tab, setTab] = useState<"up" | "past">("up");
  const [followed, setFollowed] = useState<{ userId?: string; value: boolean } | null>(null);
  const [msg, setMsg] = useState("");
  const following = followed && followed.userId === user?.id ? followed.value : !!p?.isFollowing;

  if (loading) return <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 md:px-8"><div className="h-[440px] animate-pulse rounded-3xl bg-gray-100" /></div>;
  if (error && /not found/i.test(error)) return <NotFoundState title="Organizer not found" />;
  if (error || !p) return <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 md:px-8"><ErrorBox msg={error ?? "Failed to load"} onRetry={reload} /></div>;

  const follow = async () => {
    if (!user) { nav("/login", { state: { from: `/organizers/${p.id}` } }); return; }
    try { setFollowed({ userId: user?.id, value: (await API.post(`/public/organizers/${p.id}/follow`)).data.following }); setMsg(""); } catch (e) { setMsg(errMsg(e)); }
  };
  const list = tab === "up" ? p.upcoming : p.past;
  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-12 pt-10 sm:px-6 md:px-8">
      <div className="card overflow-hidden rounded-[28px]">
        <div className="h-[180px] bg-gradient-to-br from-[#1b1650] via-[#3b2fb4] to-[#e0a24a] sm:h-[256px]">
          <img src={bannerFor(p.id)} alt="" className="h-full w-full object-cover opacity-40 mix-blend-overlay" />
        </div>
        <div className="px-4 pb-8 sm:px-8 sm:pb-10">
          <div className="flex flex-wrap items-start gap-4 sm:gap-6">
            <div className="-mt-10 h-20 w-20 shrink-0 overflow-hidden rounded-3xl border-4 border-white bg-brand-soft shadow-card sm:-mt-12 sm:h-24 sm:w-24">
              {p.avatarUrl ? <img src={p.avatarUrl} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center font-display text-2xl font-bold text-brand sm:text-3xl">{p.name[0]}</span>}
            </div>
            <div className="min-w-0 flex-1 pt-3">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-display text-[26px] font-bold leading-none text-ink sm:text-[38px]">{p.name}</h1>
                {p.kycStatus === "verified" && <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-soft px-3 py-1 text-[13px] font-semibold text-ok"><BadgeCheck size={14} />Verified Organizer</span>}
              </div>
              {p.bio && <p className="mt-2 text-[15px] text-ink-soft sm:text-[17px]">{p.bio}</p>}
              {msg && <p className="mt-1 text-sm text-bad">{msg}</p>}
            </div>
            <button onClick={follow} className={`mt-3 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-[15px] font-semibold sm:px-6 sm:py-3.5 sm:text-[16px] ${following ? "border border-brand bg-brand-soft text-brand" : "bg-brand text-white hover:bg-brand-dark"}`}>
              {!following && <Plus size={16} />}{following ? "Following" : "Follow Organizer"}
            </button>
          </div>
          <div className="mt-8 grid gap-4 border-t border-line pt-8 sm:grid-cols-2 lg:grid-cols-4">
            <div><div className="text-sm text-ink-soft">Events Hosted</div><div className="mt-1 font-display text-[22px] font-semibold text-ink sm:text-[26px]">{p.eventsHosted} Published</div></div>
            <div><div className="text-sm text-ink-soft">Location</div><div className="mt-2 text-[16px] text-ink sm:text-[18px]">{p.city || "Addis Ababa"}</div></div>
            <div><div className="text-sm text-ink-soft">Contact Email</div><a href={`mailto:${p.email}`} className="mt-2 block break-all text-[16px] text-brand sm:text-[18px]">{p.email}</a></div>
            <div><div className="text-sm text-ink-soft">Social Channels</div><div className="mt-2 flex flex-wrap gap-3 text-[15px] text-ink-soft sm:gap-4 sm:text-[16px]"><span>Instagram</span><span>Telegram</span><span>Website</span></div></div>
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap gap-3 border-b border-line pb-6">
        {([["up", `Published Events (${p.upcoming.length})`], ["past", `Past Events (${p.past.length})`]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-xl border px-5 py-2.5 text-[15px] font-semibold sm:px-6 sm:py-3 sm:text-[16px] ${tab === k ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-soft"}`}>{l}</button>
        ))}
      </div>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 md:grid-cols-3">
        {list.length ? list.map((e) => <MiniEventCard key={e.id} e={e} cta="View Event" />) : <p className="col-span-full rounded-2xl border border-dashed border-line bg-white p-10 text-center text-ink-muted">No events to show here yet.</p>}
      </div>
    </div>
  );
}
