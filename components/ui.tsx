import { fmtDate } from "@/lib/format";
export function Head({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return <div className="head"><div><h1>{title}<span className="dot">.</span></h1>{sub && <p className="sub">{sub}</p>}</div><span className="sp" />{children}</div>;
}
export function DateBox({ d }: { d?: string | null }) {
  if (!d) return <div className="date"><b>–</b><span>No date</span></div>;
  const x = new Date(d.slice(0, 10) + "T00:00");
  return <div className="date" title={fmtDate(d)}><b>{x.getDate()}</b><span>{x.toLocaleDateString("en-IN", { month: "short" })}</span></div>;
}
export function Modal({ onClose, small, children }: { onClose: () => void; small?: boolean; children: React.ReactNode }) {
  return <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><div className={"modal" + (small ? " small" : "")} role="dialog" aria-modal="true">{children}</div></div>;
}
