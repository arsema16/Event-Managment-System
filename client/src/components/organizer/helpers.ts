import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import API, { apiError } from "../../lib/api";
import type { OrgEvent } from "./shared";

export const statusLabel = (s: string) => ({ approved: "Published", draft: "Draft", pending: "Pending Review", changes_requested: "Changes Requested" } as Record<string, string>)[s]
  || s.charAt(0).toUpperCase() + s.slice(1);

export function useOrgEvents() {
  const [events, setEvents] = useState<OrgEvent[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [extra, setExtra] = useState({ activeSold: 0, activeCapacity: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    try {
      const { data } = await API.get("/organizer/events");
      setEvents(data.events); setCounts(data.counts); setExtra({ activeSold: data.activeSold, activeCapacity: data.activeCapacity }); setError("");
    } catch (e) { setError(apiError(e, "Could not load your events.")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return { events, counts, ...extra, loading, error, reload };
}

/** Selected event id kept in ?event=. Falls back to the first published event, then the first event. */
export function useSelectedEvent(events: OrgEvent[]) {
  const [params, setParams] = useSearchParams();
  const wanted = params.get("event");
  const selected = events.find((e) => e.id === wanted) || events.find((e) => e.status === "approved") || events[0];
  const select = (id: string) => setParams((p) => { const n = new URLSearchParams(p); n.set("event", id); return n; }, { replace: true });
  return [selected, select] as const;
}

/** Copy text to the clipboard; returns whether it worked. */
export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
