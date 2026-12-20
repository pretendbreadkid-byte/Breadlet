"use client";

import { useEffect, useState } from "react";
import { REFERRAL_ART, REFERRAL_BREADLET, REFERRAL_GOAL, REFERRAL_PAID_MAX, REFERRAL_TOKENS } from "../../lib/referral-signup";

// Resources > Refer a Friend (lib/referral-signup.ts): your sign-up code, a link that fills it in,
// and progress toward the Breadlet Logo. Opened from the account menu (under Settings).
type Info = { code: string; count: number; goal: number; recruiter: boolean };

export function ReferAFriendTab({ isGuest }: { isGuest: boolean }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<"" | "code" | "link">("");

  useEffect(() => {
    if (isGuest) return;
    fetch("/api/referrals/invite", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Your referral code could not load.");
        setInfo(result);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Your referral code could not load."));
  }, [isGuest]);

  const goal = info?.goal || REFERRAL_GOAL;
  const count = info?.count || 0;
  const link = info && typeof window !== "undefined" ? `${window.location.origin}/?ref=${info.code}` : "";
  const copy = (what: "code" | "link") => {
    if (!info) return;
    void navigator.clipboard?.writeText(what === "code" ? info.code : link);
    setCopied(what);
    window.setTimeout(() => setCopied(""), 1500);
  };

  return (
    <div className="resources-workspace refer-page mx-auto w-full max-w-3xl">
      <p className="resources-eyebrow text-xs font-black uppercase tracking-[0.25em]">Account / Refer a Friend</p>
      <h1 className="page-sign mt-2 text-4xl font-black">Refer a Friend</h1>

      <section className="refer-card refer-code-card">
        <p className="refer-label">Your sign-up code</p>
        <p className="refer-code">{isGuest ? "Log in first" : info?.code || "…"}</p>
        {info && (
          <div className="refer-buttons">
            <button type="button" onClick={() => copy("code")}>{copied === "code" ? "Copied!" : "Copy code"}</button>
            <button type="button" onClick={() => copy("link")}>{copied === "link" ? "Copied!" : "Copy invite link"}</button>
          </div>
        )}
        <p className="refer-note">New players type your code when they make their account (or open your invite link and it&apos;s filled in for them).</p>
        {error && <p className="refer-error" role="alert">{error}</p>}
      </section>

      <section className="refer-card refer-reward">
        <img src={REFERRAL_ART} alt={REFERRAL_BREADLET} className={info?.recruiter ? "is-earned" : ""} />
        <div>
          <p className="refer-label">Reward</p>
          <h2>{REFERRAL_BREADLET} <small className="refer-unique">Unique</small></h2>
          <p className="refer-note">Bring {goal} players to Breadlet with your code and the {REFERRAL_BREADLET} is yours. You also get <b>{REFERRAL_TOKENS} Tokens</b> for every player who signs up with it (up to {REFERRAL_PAID_MAX}).</p>
          <div className="refer-progress" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(count, goal)}>
            <span style={{ width: `${Math.min(100, (count / goal) * 100)}%` }} />
          </div>
          <p className="refer-count">{info?.recruiter ? `Earned! ${count} players signed up with your code.` : `${Math.min(count, goal)} / ${goal} players`}</p>
        </div>
      </section>

      <p className="refer-fine">Only brand new accounts count, and not ones made on a network you play on, so making your own extra accounts won&apos;t count.</p>
    </div>
  );
}
