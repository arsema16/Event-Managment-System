export const shortCat = (c: string, compact = false) => {
  if (c === "Technology & Innovation") return "Technology";
  if (c === "Business & Networking") return "Business";
  if (c === "Education & Workshops") return "Education";
  if (compact && c === "Music & Concerts") return "Music";
  return c;
};
