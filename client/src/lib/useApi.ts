import { useEffect, useState } from "react";
import API, { errMsg } from "./api";

/**
 * GET helper returning { data, loading, error, reload, setData }.
 * Pass null as the url to skip the request; change refreshKey to refetch.
 */
export function useApi<T>(url: string | null, params?: Record<string, unknown>, refreshKey?: unknown) {
  const [data, setData] = useState<T | null>(null);
  const [settled, setSettled] = useState<{ key: string; error: string } | null>(null);
  const [tick, setTick] = useState(0);
  const paramKey = JSON.stringify(params ?? {});
  const key = `${url}|${paramKey}|${String(refreshKey)}|${tick}`;

  useEffect(() => {
    if (!url) return;
    let alive = true;
    API.get<T>(url, { params: JSON.parse(paramKey) })
      .then((r) => { if (alive) { setData(r.data); setSettled({ key, error: "" }); } })
      .catch((e) => { if (alive) setSettled({ key, error: errMsg(e, "Could not load data") }); });
    return () => { alive = false; };
  }, [url, paramKey, key]);

  const done = settled?.key === key;
  return {
    data,
    loading: !!url && !done,
    error: done ? settled.error : "",
    reload: () => setTick((t) => t + 1),
    setData,
  };
}
