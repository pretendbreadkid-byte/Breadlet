"use client";

import { useEffect, useRef, useState } from "react";
import { NEW_YEAR_AT, NEW_YEAR_BADGE, NEW_YEAR_BADGE_ART, NEW_YEAR_PARTY_UNTIL } from "../../lib/new-year";
import { Confetti, Fireworks } from "./admin-events";
import { playSfx } from "../../lib/sfx";

// A big countdown across the top of every page until midnight Eastern on January 1, 2027. At
// midnight: confetti and fireworks, and everyone gets the 2026 badge (app/api/events/new-year).
const pad = (value: number) => String(value).padStart(2, "0");

export function NewYearBanner({ onAwarded }: { onAwarded?: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const [burst, setBurst] = useState(0);
  const awarded = useRef(false);
  useEffect(() => {
    if (Date.now() >= NEW_YEAR_PARTY_UNTIL) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  const party = now >= NEW_YEAR_AT;
  // Midnight: hand out the badge (only once on the server), then reload the player.
  useEffect(() => {
    if (!party || awarded.current || now >= NEW_YEAR_PARTY_UNTIL) return;
    awarded.current = true;
    // Spread the calls out a little so every player doesn't hit the server in the same second.
    const wait = Math.random() * 4000;
    window.setTimeout(() => {
      void fetch("/api/events/new-year", { method: "POST" }).catch(() => null).then(() => window.setTimeout(() => onAwarded?.(), 1500));
    }, wait);
  }, [party, now, onAwarded]);
  // Confetti bursts for the first minute after midnight (or one burst if the page opens later).
  useEffect(() => {
    if (!party || now >= NEW_YEAR_PARTY_UNTIL) return;
    playSfx("success");
    setBurst(1);
    if (now - NEW_YEAR_AT > 60000) return;
    let count = 1;
    const timer = window.setInterval(() => { count += 1; setBurst(count); if (count >= 10) window.clearInterval(timer); }, 6000);
    return () => window.clearInterval(timer);
    // Only when midnight arrives (or on load during the party).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [party]);

  if (now >= NEW_YEAR_PARTY_UNTIL) return null;
  const left = Math.max(0, NEW_YEAR_AT - now);
  const total = Math.ceil(left / 1000);
  const hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60), seconds = total % 60;
  const lastMinute = !party && total <= 60;

  return (
    <>
      <div className={`new-year-banner${party ? " is-party" : ""}${lastMinute ? " is-final" : ""}`} role="timer" aria-live={lastMinute ? "assertive" : "off"}>
        {party ? (
          <>
            <img src={NEW_YEAR_BADGE_ART} alt="" />
            <div>
              <b>Happy New Year!</b>
              <span>Welcome to 2027! Everyone got the {NEW_YEAR_BADGE} badge. Check your profile.</span>
            </div>
          </>
        ) : lastMinute ? (
          <b className="new-year-final">{seconds}</b>
        ) : (
          <>
            <span className="new-year-label">2027 in</span>
            <b className="new-year-clock">{pad(hours)}<i>:</i>{pad(minutes)}<i>:</i>{pad(seconds)}</b>
            <span className="new-year-note">At midnight Eastern everyone gets the <img src={NEW_YEAR_BADGE_ART} alt="" /> {NEW_YEAR_BADGE} badge</span>
          </>
        )}
      </div>
      {party && burst > 0 && <Confetti key={`confetti-${burst}`} />}
      {party && burst > 0 && burst <= 10 && <Fireworks key={`fireworks-${burst}`} />}
    </>
  );
}
