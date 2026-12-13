"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { ROBLOX_PROMO_IMAGES, ROBLOX_PROMO_SEEDS, ROBLOX_PROMO_TOKENS, ROBLOX_PROMO_URL } from "../../lib/roblox-promo";

// "Play Gardens Reborn on Roblox" pop-up (lib/roblox-promo.ts). Shows once per visit until the
// player follows the link or the promo ends. Following the link gives the reward (app/api/roblox-promo).
export function RobloxPromoPopup({ close, onRewarded }: { close: () => void; onRewarded: () => void }) {
  const [slide, setSlide] = useState(0);
  const [result, setResult] = useState<{ error?: string; seeds?: Record<string, number> } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % ROBLOX_PROMO_IMAGES.length), 3000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  // The link opens Roblox in a new tab (a real <a>, so it isn't blocked), and the reward is claimed here.
  const claim = async () => {
    if (busy || result) return;
    setBusy(true);
    const response = await fetch("/api/roblox-promo", { method: "POST" }).catch(() => null);
    const body = await response?.json().catch(() => null);
    setBusy(false);
    if (!response?.ok) return setResult({ error: body?.error || "The reward didn't go through. Try again later." });
    setResult({ seeds: body.seeds || {} });
    onRewarded();
  };
  const seedList = Object.entries(result?.seeds || {}).map(([name, amount]) => `${amount} ${name}`).join(", ");

  return (
    <div className="discord-pop-backdrop" role="presentation" onClick={close}>
      <section className="discord-pop roblox-pop" role="dialog" aria-modal="true" aria-labelledby="roblox-pop-title" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="discord-pop-close" aria-label="Close" onClick={close}><X size={18} /></button>
        <div className="roblox-pop-banner">
          {ROBLOX_PROMO_IMAGES.map((src, index) => <img key={src} src={src} alt={index === 0 ? "Gardens Reborn on Roblox" : ""} className={index === slide ? "is-on" : ""} draggable={false} />)}
        </div>
        <div className="discord-pop-body">
          <p className="discord-pop-kicker">New on Roblox</p>
          <h2 id="roblox-pop-title">Play Gardens Reborn!</h2>
          {result && !result.error ? (
            <>
              <p className="discord-pop-text"><b>You got {ROBLOX_PROMO_TOKENS.toLocaleString()} Tokens{seedList ? ` and ${seedList} seed${ROBLOX_PROMO_SEEDS > 1 ? "s" : ""}` : ""}!</b> Your seeds are in your garden&apos;s seed pouch.</p>
              <p className="roblox-pop-thumbs">👍 Please give Gardens Reborn a thumbs up on Roblox. It really helps!</p>
              <button type="button" className="discord-pop-join roblox-pop-join" onClick={close}>Awesome!</button>
            </>
          ) : (
            <>
              <p className="discord-pop-text">Grow giant plants in a brand-new Roblox game, and <b>give it a thumbs up 👍</b> while you&apos;re there!</p>
              <div className="roblox-pop-reward">
                <img src="/assets/token.svg" alt="" draggable={false} />
                <span>
                  <small>Reward for playing</small>
                  <b>{ROBLOX_PROMO_TOKENS.toLocaleString()} Tokens + {ROBLOX_PROMO_SEEDS} random seeds</b>
                </span>
              </div>
              {result?.error && <p className="roblox-pop-error" role="alert">{result.error}</p>}
              <a href={ROBLOX_PROMO_URL} target="_blank" rel="noreferrer" className="discord-pop-join roblox-pop-join" onClick={() => void claim()}>
                {busy ? "Getting your reward..." : "Play on Roblox"}
              </a>
              <button type="button" className="discord-pop-later" onClick={close}>Maybe later</button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
