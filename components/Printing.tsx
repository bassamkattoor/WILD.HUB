"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { budgetCalc, lineAmt } from "@/lib/budget";
import { fmtDate, inr, num, today } from "@/lib/format";
import type { EventRow } from "@/lib/types";
import { Modal } from "./ui";

type Mode = "rates" | "total" | "none";

function PrintDoc({ e, mode, title }: { e: EventRow; mode: Mode; title: string }) {
  const c = budgetCalc(e);
  const sub = [e.name, e.client, e.event_date && fmtDate(e.event_date), e.venue].filter(Boolean).join(" · ");
  return (
    <div>
      <div className="ph">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-light-bg.webp" alt="WILD Productions" />
        <div><h1>{title}<span>.</span></h1><p>{sub}</p></div>
      </div>
      {mode === "rates" ? (
        <table className="pt">
          <thead><tr><th>Service</th><th className="n">Qty</th><th className="n">Rate</th><th className="n">Amount</th></tr></thead>
          <tbody>{c.lines.map((l, i) => <tr key={i}><td>{l.service}</td><td className="n">{num(l.qty) || ""}</td><td className="n">{num(l.qty) ? inr(l.rate) : ""}</td><td className="n">{inr(lineAmt(l))}</td></tr>)}</tbody>
          <tfoot>
            <tr className="tot"><td colSpan={3}>Total</td><td className="n">{inr(c.total)}</td></tr>
            {c.discount ? <><tr><td colSpan={3}>Discount</td><td className="n">− {inr(c.discount)}</td></tr><tr className="tot"><td colSpan={3}>Final amount</td><td className="n">{inr(c.final)}</td></tr></> : null}
            {c.advance ? <tr><td colSpan={3}>Advance received</td><td className="n">{inr(c.advance)}</td></tr> : null}
            {c.paid ? <tr><td colSpan={3}>Paid</td><td className="n">{inr(c.paid)}</td></tr> : null}
            <tr className="tot"><td colSpan={3}>Balance due</td><td className="n">{inr(c.remaining)}</td></tr>
          </tfoot>
        </table>
      ) : (
        <table className="pt">
          <thead><tr><th style={{ width: 40 }}>#</th><th>{mode === "none" ? "What’s included" : "Service"}</th><th className="n">Qty</th></tr></thead>
          <tbody>{c.lines.map((l, i) => <tr key={i}><td>{i + 1}</td><td>{l.service}</td><td className="n">{num(l.qty) || ""}</td></tr>)}</tbody>
          {mode === "total" && <tfoot>
            <tr className="tot"><td colSpan={2}>{c.discount ? "Final amount (after discount)" : "Total amount"}</td><td className="n">{inr(c.final)}</td></tr>
            {c.advance ? <tr><td colSpan={2}>Advance received</td><td className="n">{inr(c.advance)}</td></tr> : null}
            {c.paid ? <tr><td colSpan={2}>Paid</td><td className="n">{inr(c.paid)}</td></tr> : null}
            {c.advance || c.paid ? <tr className="tot"><td colSpan={2}>Balance due</td><td className="n">{inr(c.remaining)}</td></tr> : null}
          </tfoot>}
        </table>
      )}
      <p className="pf">WILD Productions · Not another event company. · Issued {fmtDate(today())}</p>
    </div>
  );
}

export function PrintChooser({ e, onClose }: { e: EventRow; onClose: () => void }) {
  const [mode, setMode] = useState<Mode>("rates"); const [title, setTitle] = useState("Quotation"); const [printing, setPrinting] = useState(false);
  function go(ev: React.FormEvent) {
    ev.preventDefault(); setPrinting(true); document.body.classList.add("printing");
    const done = () => { document.body.classList.remove("printing"); window.removeEventListener("afterprint", done); setPrinting(false); onClose(); };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 80);
  }
  const opt = (v: Mode, t: string, h: string) => (
    <label className="radio"><input type="radio" name="pp_mode" checked={mode === v} onChange={() => setMode(v)} /><span><b>{t}</b><br /><small className="hint">{h}</small></span></label>);
  return (
    <>
      <Modal small onClose={onClose}>
        <form className="form" onSubmit={go}>
          <h2>Print or save PDF<span className="dot">.</span></h2>
          <div className="field"><label htmlFor="pp_title">Document</label><select id="pp_title" value={title} onChange={(x) => setTitle(x.target.value)}><option>Quotation</option><option>Invoice</option><option>Estimate</option><option>Event sheet</option></select></div>
          <div className="field"><label>Show</label>
            {opt("rates", "With rates", "Every line with qty, rate and amount, plus totals.")}
            {opt("total", "Without rates", "Services and quantities only, with just the final amount, advance and balance.")}
            {opt("none", "No prices at all", "A list of what’s included. Handy for the venue, vendors or crew.")}</div>
          <div className="actions"><span className="sp" /><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button type="submit" className="btn primary">Print / save PDF</button></div>
        </form>
      </Modal>
      {printing && typeof document !== "undefined" && createPortal(<div id="print" style={{ display: "block" }}><PrintDoc e={e} mode={mode} title={title} /></div>, document.body)}
    </>
  );
}
