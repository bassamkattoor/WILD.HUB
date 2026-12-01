export const num = (v: unknown): number => {
  if (typeof v === "number") return isFinite(v) ? v : 0;
  const n = Number(String(v ?? "").replace(/[₹,\s]/g, ""));
  return isFinite(n) ? n : 0;
};
export const inr = (n: unknown) => { const v = num(n); return (v < 0 ? "−" : "") + "₹" + Math.abs(Math.round(v)).toLocaleString("en-IN"); };
export const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
export const fmtDate = (s?: string | null) => s ? new Date(s.slice(0, 10) + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "No date";
export const digits = (p?: string | null) => String(p || "").replace(/\D/g, "");
export const waNum = (p?: string | null) => { let d = digits(p); if (d.length === 10) d = "91" + d; return d; };
export const waLink = (phone: string | null | undefined, text: string) => `https://wa.me/${waNum(phone)}?text=${encodeURIComponent(text)}`;
export const addDays = (iso: string, n: number) => { const d = new Date(iso + "T00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
