export const formatETB = (n: number | null | undefined) =>
  `${Math.round(Number(n ?? 0)).toLocaleString("en-US")} ETB`;

const D = (d: string | Date) => new Date(d);
const pad = (n: number) => String(n).padStart(2, "0");

/** "Sat, Oct 24 · 7:30 PM" */
export const formatEventDate = (d: string | Date) => {
  const x = D(d);
  const date = x.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "2-digit" });
  const time = x.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${date} · ${time}`;
};
/** "Sat, Oct 24, 2026 · 8:00 PM" */
export const formatLongDate = (d: string | Date) => {
  const x = D(d);
  return `${x.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })} · ${x.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
};
/** "Oct 24, 2026" */
export const formatDay = (d: string | Date) => D(d).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
/** "Oct 24, 2026 · 8:00 PM" */
export const formatDayTime = (d: string | Date) => `${formatDay(d)} · ${D(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
export const formatShortDate = (d: string | Date) => D(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const isoDay = (d: string | Date) => { const x = D(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };

export const CATEGORIES = [
  "Music & Concerts", "Technology & Innovation", "Business & Networking", "Art & Culture",
  "Education & Workshops", "Sports & Fitness", "Food & Lifestyle", "Entertainment",
] as const;

/** Local Ethiopian photo used for each category tile / event without its own image (credits: /about#credits). */
export const CATEGORY_IMAGES: Record<string, string> = {
  "Music & Concerts": "/ethiopia/concert-crowd.jpg",
  "Technology & Innovation": "/ethiopia/tech-conference.jpg",
  "Business & Networking": "/ethiopia/addis-skyline.jpg",
  "Art & Culture": "/ethiopia/art-museum.jpg",
  "Education & Workshops": "/ethiopia/science-museum.jpg",
  "Sports & Fitness": "/ethiopia/ethiopian-run.jpg",
  "Food & Lifestyle": "/ethiopia/injera-food.jpg",
  "Entertainment": "/ethiopia/national-theatre.jpg",
};
export const HERO_IMAGE = "/ethiopia/hero-addis.jpg";
/** Category-matched Ethiopian image (falls back to the Addis Ababa hero). */
export const categoryImage = (category?: string | null) => (category && CATEGORY_IMAGES[category]) || HERO_IMAGE;

/** Cover for an event: its own image, else a category-matched local Ethiopian photo. */
export const coverFor = (_seed: string, imageUrl?: string | null, category?: string | null) =>
  imageUrl || categoryImage(category);

/** "TKT-8942-MRQ" -> "MRQ-2026-8942" */
export const bookingRef = (code: string, year = new Date().getFullYear()) => {
  const m = /^TKT-(\d{4})-([A-Z]{3})$/.exec(code);
  return m ? `${m[2]}-${year}-${m[1]}` : code.slice(0, 13).toUpperCase();
};
