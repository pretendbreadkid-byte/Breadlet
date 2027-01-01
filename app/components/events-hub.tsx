"use client";

import { useState } from "react";
import { ArrowLeft, CalendarClock, Gift, History } from "lucide-react";
import { CASINO_ART, CASINO_BADGE, CASINO_BADGE_TOP, CASINO_PRIZES } from "../../lib/casino-event";
import { BADGE_TOP as MINING_BADGE_TOP, MINING_ART, MINING_BADGE, MINING_PRIZES } from "../../lib/mining-event";
import { FIESTA_SHOP } from "../../lib/fall-fiesta";

// The Event tab when no event is running: what events are, plus buttons for past events, past
// rewards and the countdown to the next event (the countdown page is passed in by EventTab).

type Reward = { name: string; art: string; note: string };
type PastEvent = { name: string; logo: string; when: string; rewards: Reward[] };

// Newest first. Add each event here when it ends.
const PAST_EVENTS: PastEvent[] = [
  {
    name: "Breadlet Casino", logo: CASINO_ART.logo, when: "December 18 - 30, 2026",
    rewards: [
      ...CASINO_PRIZES.map((prize) => ({ name: prize.name, art: prize.art, note: `Top ${prize.top}` })),
      { name: `${CASINO_BADGE} badge`, art: CASINO_ART.badge, note: `Top ${CASINO_BADGE_TOP}` },
    ],
  },
  {
    name: "Breadlet Goes Mining", logo: MINING_ART.logo, when: "November 30 - December 14, 2026",
    rewards: [
      ...MINING_PRIZES.map((prize) => ({ name: prize.name, art: prize.art, note: `Top ${prize.top}` })),
      { name: `${MINING_BADGE} badge`, art: MINING_ART.badge, note: `Top ${MINING_BADGE_TOP}` },
    ],
  },
  {
    name: "Breadlet Fall Fiesta", logo: "/assets/fall-fiesta-logo.webp", when: "November 2026",
    rewards: FIESTA_SHOP.map((item) => ({ name: item.badge ? `${item.name} badge` : item.name, art: item.art, note: `${item.price} leaves` })),
  },
];

type View = "home" | "events" | "rewards" | "countdown";

export function EventsHub({ countdown }: { countdown: React.ReactNode }) {
  const [view, setView] = useState<View>("home");
  const back = <button type="button" className="events-back" onClick={() => setView("home")}><ArrowLeft size={18} />Back to Events</button>;

  if (view === "countdown") return <div className="events-hub mx-auto w-full max-w-4xl">{back}{countdown}</div>;

  return (
    <div className="events-hub mx-auto w-full max-w-3xl">
      {view === "home" && (
        <>
          <h1 className="events-title">EVENTS</h1>
          <section className="events-card events-empty">
            <p>There are no events currently active.</p>
            <small>Something will be here once there are.</small>
          </section>
          <section className="events-card">
            <h2>How events work</h2>
            <p>Once an event starts, there are a few different ways it can work, so make sure you read the instructions when one comes out.</p>
            <p>Rewards (Breadlets) are often given to the players who perform the best in the event. You&apos;ll be able to see your placement on a leaderboard.</p>
          </section>
        </>
      )}

      {view === "events" && (
        <>
          {back}
          <h1 className="events-title">Past events</h1>
          <div className="events-logos">
            {PAST_EVENTS.map((event) => (
              <figure key={event.name} className="events-card events-logo-card">
                <img src={event.logo} alt={event.name} />
                <figcaption><b>{event.name}</b><small>{event.when}</small></figcaption>
              </figure>
            ))}
          </div>
        </>
      )}

      {view === "rewards" && (
        <>
          {back}
          <h1 className="events-title">Past rewards</h1>
          {PAST_EVENTS.map((event) => (
            <section key={event.name} className="events-card">
              <h2>{event.name}</h2>
              <ul className="events-rewards">
                {event.rewards.map((reward) => (
                  <li key={reward.name}><img src={reward.art} alt="" /><b>{reward.name}</b><small>{reward.note}</small></li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

      <nav className="events-buttons" aria-label="Events">
        <button type="button" aria-pressed={view === "events"} onClick={() => setView("events")}><History size={18} />Past events</button>
        <button type="button" aria-pressed={view === "rewards"} onClick={() => setView("rewards")}><Gift size={18} />Past rewards</button>
        <button type="button" onClick={() => setView("countdown")}><CalendarClock size={18} />Event countdown</button>
      </nav>
    </div>
  );
}
