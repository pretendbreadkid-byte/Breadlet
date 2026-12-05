"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Ticket, X } from "lucide-react";
import { REFERRAL_SHARE_BOTTOM, REFERRAL_SHARE_TOP } from "../../lib/referral-codes";

// The Market's "Referral code" button (lib/referral-codes.ts). Enter a player's code and they get
// 3 Tokens for every 25 you spend on bags (it doesn't cost you anything extra). Players an admin
// gave a code to also see how much theirs has earned.
type State = { ready: boolean; used: string | null; mine: { code: string; purchases: number; earned: number } | null };

export function ReferralCodeButton() {
  const [state, setState] = useState<State | null>(null);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void fetch("/api/referrals", { cache: "no-store" }).then((response) => (response.ok ? response.json() : null)).then((json) => { if (json) setState(json); }).catch(() => undefined);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const send = async (method: "POST" | "DELETE") => {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/referrals", { method, headers: { "Content-Type": "application/json" }, body: method === "POST" ? JSON.stringify({ code: input }) : undefined }).catch(() => null);
    const json = await response?.json().catch(() => null);
    setBusy(false);
    if (!response?.ok) return setMessage(json?.error || "That didn't work. Try again.");
    setState((current) => (current ? { ...current, used: json.used } : current));
    setInput("");
    setMessage(json.used ? `You're using ${json.used}. Thanks for supporting them!` : "You stopped using that code.");
  };

  if (state && !state.ready) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="referral-code-button" aria-pressed={Boolean(state?.used)} title="Enter a player's referral code">
        <span className="referral-code-icon"><Ticket size={15} aria-hidden="true" /></span>{state?.used ? `Code: ${state.used}` : "Referral code"}
      </button>
      {/* The pop-up goes on the page itself: inside the shop header it got trapped between the shelves. */}
      {open && typeof document !== "undefined" && createPortal(
        <div className="referral-pop-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
          <section className="referral-pop" role="dialog" aria-modal="true" aria-labelledby="referral-pop-title">
            <button type="button" className="referral-pop-close" aria-label="Close" onClick={() => setOpen(false)}><X size={18} /></button>
            <span className="referral-pop-icon" aria-hidden="true"><Ticket size={30} /></span>
            <h2 id="referral-pop-title">Referral code</h2>
            <p>Enter a player&apos;s code and they get <b>{REFERRAL_SHARE_TOP} Tokens for every {REFERRAL_SHARE_BOTTOM}</b> you spend on bags. It doesn&apos;t cost you anything extra.</p>
            {state?.used && (
              <div className="referral-pop-using">
                <span>Using <b>{state.used}</b></span>
                <button type="button" disabled={busy} onClick={() => void send("DELETE")}>Stop using</button>
              </div>
            )}
            <form className="referral-pop-form" onSubmit={(event) => { event.preventDefault(); if (input.length >= 3) void send("POST"); }}>
              <input value={input} onChange={(event) => setInput(event.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ""))} maxLength={20} placeholder={state?.used ? "Use a different code" : "Enter a code"} autoComplete="off" aria-label="Referral code" />
              <button type="submit" disabled={busy || input.length < 3}>Use code</button>
            </form>
            {message && <p className="referral-pop-message" role="status">{message}</p>}
            {state?.mine && (
              <div className="referral-pop-mine">
                <small>Your code</small>
                <b>{state.mine.code}</b>
                <span>Used on {state.mine.purchases.toLocaleString()} bag{state.mine.purchases === 1 ? "" : "s"} · earned {state.mine.earned.toLocaleString()} Tokens</span>
              </div>
            )}
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}
