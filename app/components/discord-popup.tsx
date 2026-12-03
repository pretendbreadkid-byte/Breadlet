"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { DISCORD_TED } from "../../lib/gameplay-catalog";

// "Join the Discord" pop-up. Every player sees it once (stats.discordPopupSeen, saved as soon as it
// shows), the next time they log in. The Discord is where the DISCORD_TED35 code for Discord Ted is.
export const DISCORD_INVITE = "https://discord.gg/HUvyD7z9sc";

// The Discord logo (Clyde).
export function DiscordLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="currentColor" d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

export function DiscordPopup({ close }: { close: () => void }) {
  // Saved the moment it shows, so a refresh doesn't bring it back.
  useEffect(() => {
    void fetch("/api/player/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ discordPopupSeen: true }) }).catch(() => null);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);
  return (
    <div className="discord-pop-backdrop" role="presentation" onClick={close}>
      <section className="discord-pop" role="dialog" aria-modal="true" aria-labelledby="discord-pop-title" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="discord-pop-close" aria-label="Close" onClick={close}><X size={18} /></button>
        <div className="discord-pop-banner">
          <img src="/assets/discord/discord-promo.svg" alt="" draggable={false} />
        </div>
        <div className="discord-pop-body">
          <p className="discord-pop-kicker"><DiscordLogo className="discord-pop-logo" />Breadlet Discord</p>
          <h2 id="discord-pop-title">Join the Discord community!</h2>
          <p className="discord-pop-text">Talk with lots of players, show off your pulls, find trades and hear about updates first.</p>
          <div className="discord-pop-reward">
            <img src="/assets/breadlets/other/discord-ted.svg" alt={DISCORD_TED} draggable={false} />
            <span>
              <small>Exclusive Breadlet</small>
              <b>{DISCORD_TED}</b>
              <em>Go to the Discord to get this Unique Breadlet. You can't get it anywhere else!</em>
            </span>
          </div>
          <a href={DISCORD_INVITE} target="_blank" rel="noreferrer" className="discord-pop-join" onClick={() => window.setTimeout(close, 150)}>
            <DiscordLogo className="discord-pop-logo" />Join the Discord
          </a>
          <button type="button" className="discord-pop-later" onClick={close}>Maybe later</button>
        </div>
      </section>
    </div>
  );
}
