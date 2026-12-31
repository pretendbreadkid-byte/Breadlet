"use client";

import { useEffect, useRef, useState } from "react";
import { FIESTA_SHOP, LEAVES_PER_SHOWER, LEFTOVER_BLOOKBERRY_PRICE, LEFTOVER_BUCKS_PER_LEAF, LEFTOVER_CLAN_THEME_PRICE, SHOWER_MINUTES, fiestaOver, showerAt } from "../../lib/fall-fiesta";
import { MiningEventTab } from "./mining-event";
import { CasinoEventTab } from "./casino-event";
import { casinoShown } from "../../lib/casino-event";
import { miningShown } from "../../lib/mining-event";
import { BATTLE_PASS_TIERS, BREAKING_BAD_BADGE, BREAKING_BAD_BREADLETS, BREAKING_BAD_STARTS_AT, CRYSTAL_ART, GLOBAL_BATCH_GOAL } from "../../lib/breaking-bad";

// Breadlet Fall Fiesta: the hourly leaf shower over the whole game, and the Event tab's leaf shop.

type Fiesta = { ready: boolean; leaves: number; caught: number; bought: string[]; adminEndsAt: number | null; blookberryCode?: string | null };

const FIESTA_CHANGED = "breadlet-fiesta-changed";
const FIESTA_REFRESH = "breadlet-fiesta-refresh";
// Reload the player's leaves: an admin just started a leaf shower.
export const refreshFiesta = () => window.dispatchEvent(new Event(FIESTA_REFRESH));
const announce = (changes: Partial<Fiesta>) => window.dispatchEvent(new CustomEvent(FIESTA_CHANGED, { detail: changes }));
const fiestaPost = (body: Record<string, unknown>) => fetch("/api/events/fiesta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);

const useNow = () => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
};

// When the leaves stop falling, or null if none are falling right now.
const fallingUntil = (fiesta: Fiesta | null, now: number) => {
  if (fiesta?.adminEndsAt && fiesta.adminEndsAt > now) return fiesta.adminEndsAt;
  const shower = showerAt(now);
  return shower.live ? shower.endsAt : null;
};

// The player's leaves. Loads once per `hour` and when an admin starts a shower, so idle players don't poll Supabase.
const useFiesta = (hour: number | null) => {
  const [fiesta, setFiesta] = useState<Fiesta | null>(null);
  const [refreshes, setRefreshes] = useState(0);
  useEffect(() => {
    if (hour === null && !refreshes) return;
    let stale = false;
    fetch("/api/events/fiesta", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((state) => { if (!stale && state) setFiesta(state); })
      .catch(() => undefined);
    return () => { stale = true; };
  }, [hour, refreshes]);
  useEffect(() => {
    const refresh = () => setRefreshes((count) => count + 1);
    window.addEventListener(FIESTA_REFRESH, refresh);
    return () => window.removeEventListener(FIESTA_REFRESH, refresh);
  }, []);
  useEffect(() => {
    const changed = (event: Event) => setFiesta((current) => current && { ...current, ...(event as CustomEvent<Partial<Fiesta>>).detail });
    window.addEventListener(FIESTA_CHANGED, changed);
    return () => window.removeEventListener(FIESTA_CHANGED, changed);
  }, []);
  return fiesta;
};

const newLeaf = (id: number, delay: number) => ({
  id,
  left: Math.random() * 88,
  delay,
  duration: 2.5 + Math.random() * 1.5,
  size: 120 + Math.random() * 60,
  spin: Math.random() < 0.5 ? -1 : 1,
});

// ids: who this browser sees online. With 12+ online, 1 in 12 showers has a Tanuki for one player.
export function FallFiestaLayer({ onlineIds = [], onTanuki }: { onlineIds?: string[]; onTanuki?: () => void }) {
  const now = useNow();
  const shower = showerAt(now);
  const fiesta = useFiesta(shower.live ? shower.startsAt : null);
  const until = fallingUntil(fiesta, now);
  // The Fiesta is over: no more leaf showers.
  if (fiestaOver(now)) return null;
  if (!until || !fiesta?.ready || fiesta.caught >= LEAVES_PER_SHOWER) return null;
  return <LeafShower key={until} caught={fiesta.caught} onlineIds={onlineIds} onTanuki={onTanuki} />;
}

function LeafShower({ caught, onlineIds, onTanuki }: { caught: number; onlineIds: string[]; onTanuki?: () => void }) {
  const count = useRef(5);
  // A negative delay starts a leaf partway down, so leaves are falling straight away.
  const [leaves, setLeaves] = useState(() => Array.from({ length: 5 }, (_, index) => newLeaf(index, -Math.random() * 3)));
  const [pops, setPops] = useState<{ id: number; x: number; y: number; text: string }[]>([]);
  const busy = useRef(false);
  const ids = useRef(onlineIds);
  ids.current = onlineIds;
  // The Tanuki falls in place of a leaf. Ask at a random moment in the first 20 seconds, so it's
  // anyone's luck who the server picks.
  const [tanuki, setTanuki] = useState<{ left: number; size: number } | null>(null);
  useEffect(() => {
    let stale = false;
    const timer = window.setTimeout(async () => {
      if (ids.current.length < 12) return;
      const result = await (await fiestaPost({ action: "tanuki", ids: ids.current }))?.json().catch(() => null);
      if (!stale && result?.tanuki) setTanuki({ left: 10 + Math.random() * 70, size: 170 });
    }, 2000 + Math.random() * 18000);
    return () => { stale = true; window.clearTimeout(timer); };
  }, []);
  const catchTanuki = async (x: number, y: number) => {
    if (busy.current) return;
    busy.current = true;
    const response = await fiestaPost({ action: "catch-tanuki" });
    busy.current = false;
    setTanuki(null);
    if (response?.ok) { pop(x, y, "You caught a Tanuki! 🦝"); onTanuki?.(); } else pop(x, y, "It got away!");
  };

  const pop = (x: number, y: number, text: string) => {
    const id = Date.now() + Math.random();
    setPops((current) => [...current, { id, x, y, text }]);
    window.setTimeout(() => setPops((current) => current.filter((item) => item.id !== id)), 1100);
  };

  const catchLeaf = async (leafId: number, x: number, y: number) => {
    if (busy.current) return;
    busy.current = true;
    // A new leaf takes the caught one's place after a short wait, so the shower keeps falling.
    setLeaves((current) => current.map((leaf) => (leaf.id === leafId ? newLeaf(count.current++, 2) : leaf)));
    const response = await fiestaPost({ action: "catch" });
    const result = await response?.json().catch(() => null);
    busy.current = false;
    if (response?.ok) {
      pop(x, y, "+1 🍂");
      announce(result);
    } else if (result?.error?.includes("every leaf")) {
      announce({ caught: LEAVES_PER_SHOWER });
    } else {
      pop(x, y, "Missed!");
    }
  };

  return (
    <div className="admin-bread-rain" aria-label="Leaf shower">
      {leaves.map((leaf) => (
        <button
          key={leaf.id}
          type="button"
          aria-label="Catch leaf"
          className="admin-bread fiesta-leaf"
          onClick={(click) => void catchLeaf(leaf.id, click.clientX, click.clientY)}
          style={{ left: `${leaf.left}%`, width: leaf.size, height: leaf.size, animationDelay: `${leaf.delay}s`, animationDuration: `${leaf.duration}s`, "--bread-spin": leaf.spin } as React.CSSProperties}
        >
          <img src="/assets/breadlets/fall-fiesta/fall-leaf.webp" alt="" draggable={false} />
        </button>
      ))}
      {tanuki && (
        <button type="button" aria-label="Catch the Tanuki" className="admin-bread fiesta-leaf fiesta-tanuki" onClick={(click) => void catchTanuki(click.clientX, click.clientY)} style={{ left: `${tanuki.left}%`, width: tanuki.size, height: tanuki.size, animationDuration: "4.5s", "--bread-spin": 0 } as React.CSSProperties}>
          <img src="/assets/breadlets/fall-bag/tanuki.svg" alt="" draggable={false} />
        </button>
      )}
      {pops.map((item) => <span key={item.id} className="admin-bread-pop" style={{ left: item.x, top: item.y }}>{item.text}</span>)}
      <p className="admin-rain-counter">🍂 Leaf Shower! Click the leaves · {caught}/{LEAVES_PER_SHOWER} caught</p>
    </div>
  );
}

const steps = [
  { title: "Wait for the leaf shower", text: `Leaves fall across all of Breadlet for the first ${SHOWER_MINUTES} minutes of every hour. There's nothing to buy or switch on.` },
  { title: "Click the leaves", text: `Each leaf you click is worth 1 leaf, and you can catch up to ${LEAVES_PER_SHOWER} per shower.` },
  { title: "Spend your leaves", text: "Buy the Fall Fiesta Breadlets and badge in the leaf shop above. You can buy each one once." },
];

// The next event, Breadlet Breaks Bad: Breadlets revealed so far (lib/breaking-bad.ts).
const UPCOMING_BREADLETS = BREAKING_BAD_BREADLETS;

export function EventTab({ isGuest, onBought }: { isGuest: boolean; onBought: () => void }) {
  const now = useNow();
  // Breadlet Casino runs the Event tab while it's on (and for a week after, with the results).
  if (casinoShown(now)) return <WithRedeem onBought={onBought} isGuest={isGuest}><CasinoEventTab isGuest={isGuest} /></WithRedeem>;
  // Before that, Breadlet Goes Mining (and a week after it ended, with the results).
  if (miningShown(now)) return <WithRedeem onBought={onBought} isGuest={isGuest}><MiningEventTab isGuest={isGuest} /></WithRedeem>;
  if (fiestaOver(now)) return <BreakingBadEventTab isGuest={isGuest} onBought={onBought} />;
  return <FallFiestaEventTab isGuest={isGuest} onBought={onBought} now={now} />;
}

// An event page with the "Redeem leaves" button kept for leftover Fall Fiesta leaves.
function WithRedeem({ isGuest, onBought, children }: { isGuest: boolean; onBought: () => void; children: React.ReactNode }) {
  const [redeemOpen, setRedeemOpen] = useState(false);
  return (
    <div className="relative">
      {!isGuest && <button type="button" className="event-redeem-corner" onClick={() => setRedeemOpen(true)}><img src="/assets/breadlets/fall-fiesta/fall-leaf.webp" alt="" aria-hidden="true" />Redeem leaves</button>}
      {children}
      {redeemOpen && <LeafRedeem onClose={() => setRedeemOpen(false)} onBought={onBought} />}
    </div>
  );
}

// After the Fiesta: the whole Event tab is Breadlet Breaks Bad, with a "Redeem leaves" button in
// the corner for leftover leaves (Fall Breadlets, a Fall clan theme, a BlookBerry code or Tokens).
function BreakingBadEventTab({ isGuest, onBought }: { isGuest: boolean; onBought: () => void }) {
  const [redeemOpen, setRedeemOpen] = useState(false);
  return (
    <div className="event-page event-page-bb mx-auto w-full max-w-4xl">
      {!isGuest && <button type="button" className="event-redeem-corner" onClick={() => setRedeemOpen(true)}><img src="/assets/breadlets/fall-fiesta/fall-leaf.webp" alt="" aria-hidden="true" />Redeem leaves</button>}
      <section className="event-upcoming event-bb-full" aria-labelledby="event-bb-title">
        <p id="event-bb-title" className="event-upcoming-tag">Coming next</p>
        <img src="/assets/breaking-bad/logo.svg" alt="Breadlet Breaks Bad" className="event-upcoming-logo" />
        <BreakingBadCountdown />
        <div className="event-upcoming-badge"><img src={BREAKING_BAD_BADGE.art} alt="" /><span>Event badge</span></div>
        <h3>Breadlets so far</h3>
        <ul>
          {UPCOMING_BREADLETS.map((breadlet) => <li key={breadlet.name}><img src={breadlet.art} alt="" /><span>{breadlet.name}</span></li>)}
          <li className="event-upcoming-more"><span className="event-upcoming-question" aria-hidden="true">?</span><span>More coming soon</span></li>
        </ul>
        <BattlePassPreview />
      </section>
      {redeemOpen && <LeafRedeem onClose={() => setRedeemOpen(false)} onBought={onBought} />}
    </div>
  );
}

// Counts down to the start of Breadlet Breaks Bad (lib/breaking-bad.ts).
function BreakingBadCountdown() {
  const now = useNow();
  const left = Math.max(0, BREAKING_BAD_STARTS_AT - now);
  if (!left) return <p className="event-bb-countdown"><small>Breadlet Breaks Bad</small><b>Starting now!</b></p>;
  const total = Math.ceil(left / 1000);
  const days = Math.floor(total / 86400), hours = Math.floor((total % 86400) / 3600), minutes = Math.floor((total % 3600) / 60), seconds = total % 60;
  return (
    <p className="event-bb-countdown">
      <small>Starts January 20 in</small>
      <b>{days}d {hours}h {minutes}m {String(seconds).padStart(2, "0")}s</b>
    </p>
  );
}

function LeafRedeem({ onClose, onBought }: { onClose: () => void; onBought: () => void }) {
  const fiesta = useFiesta(0);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [confirmBucks, setConfirmBucks] = useState(false);
  const shownCode = code || fiesta?.blookberryCode || null;
  const leaves = fiesta?.leaves ?? 0;

  const run = async (label: string, body: Record<string, unknown>) => {
    setBusy(label);
    setNotice("");
    const response = await fiestaPost(body);
    const result = await response?.json().catch(() => null);
    setBusy("");
    if (!response?.ok) return setNotice(result?.error || "That did not work. Try again.");
    announce({ leaves: result.leaves, ...(result.bought ? { bought: result.bought } : {}) });
    if (result.code) setCode(result.code);
    setNotice(result.message || (result.code ? "Here is your BlookBerry code!" : `${label} is yours!`));
    onBought();
  };

  return (
    <div className="event-redeem-layer" role="dialog" aria-modal="true" aria-label="Redeem leftover leaves" onClick={onClose}>
      <div className="event-redeem" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="event-redeem-close" onClick={onClose} aria-label="Close">×</button>
        <h2>Redeem your leaves</h2>
        <p className="event-wallet"><img src="/assets/breadlets/fall-fiesta/fall-leaf.webp" alt="" aria-hidden="true" />{fiesta ? `${leaves} leaves left` : "Loading your leaves…"}</p>
        <ul className="event-redeem-list">
          {FIESTA_SHOP.map((item) => {
            const owned = Boolean(fiesta?.bought.includes(item.name));
            return (
              <li key={item.name}>
                <img src={item.art} alt="" aria-hidden="true" />
                <div><b>{item.name}{item.badge ? " Badge" : ""}</b><small>{item.badge ? "The Fall Fiesta badge" : "Fall Fiesta Breadlet"}</small></div>
                <button type="button" disabled={owned || leaves < item.price || Boolean(busy)} onClick={() => void run(item.name, { action: "buy", item: item.name })}>
                  {owned ? "Owned" : busy === item.name ? "…" : `${item.price} leaves`}
                </button>
              </li>
            );
          })}
          <li>
            <span className="event-redeem-icon" aria-hidden="true">🍂</span>
            <div><b>Fall clan theme</b><small>Your clan gets an autumn look. Clan owners only.</small></div>
            <button type="button" disabled={leaves < LEFTOVER_CLAN_THEME_PRICE || Boolean(busy)} onClick={() => void run("Fall clan theme", { action: "redeem", item: "clan_theme" })}>
              {busy === "Fall clan theme" ? "…" : `${LEFTOVER_CLAN_THEME_PRICE.toLocaleString()} leaves`}
            </button>
          </li>
          <li>
            <span className="event-redeem-icon" aria-hidden="true">🫐</span>
            <div><b>BlookBerry Fall theme</b><small>A code for the Fall theme on BlookBerry. One per player.</small></div>
            <button type="button" disabled={Boolean(busy) || (!shownCode && leaves < LEFTOVER_BLOOKBERRY_PRICE)} onClick={() => void run("BlookBerry code", { action: "redeem", item: "blookberry" })}>
              {shownCode ? "Show code" : busy === "BlookBerry code" ? "…" : `${LEFTOVER_BLOOKBERRY_PRICE} leaves`}
            </button>
          </li>
          <li>
            <img src="/assets/token.svg" alt="" aria-hidden="true" />
            <div><b>Tokens</b><small>Every leaf you have left becomes {LEFTOVER_BUCKS_PER_LEAF} Tokens.</small></div>
            {confirmBucks
              ? <button type="button" disabled={Boolean(busy)} onClick={() => { setConfirmBucks(false); void run("Tokens", { action: "redeem", item: "bucks" }); }}>Yes, swap all</button>
              : <button type="button" disabled={leaves < 1 || Boolean(busy)} onClick={() => setConfirmBucks(true)}>{(leaves * LEFTOVER_BUCKS_PER_LEAF).toLocaleString()} Tokens</button>}
          </li>
        </ul>
        {shownCode && (
          <div className="event-redeem-code">
            <p>Your BlookBerry Fall theme code:</p>
            <code>{shownCode}</code>
            <ol>
              <li>Go to <a href="https://blookberry.com" target="_blank" rel="noreferrer">blookberry.com</a></li>
              <li>Click <b>Codes</b></li>
              <li>Paste your code and redeem it</li>
            </ol>
            <button type="button" onClick={() => void navigator.clipboard?.writeText(shownCode).then(() => setNotice("Code copied!"))}>Copy code</button>
          </div>
        )}
        {notice && <p role="status" className="event-notice">{notice}</p>}
      </div>
    </div>
  );
}

function FallFiestaEventTab({ isGuest, onBought, now }: { isGuest: boolean; onBought: () => void; now: number }) {
  const shower = showerAt(now);
  const fiesta = useFiesta(isGuest ? null : shower.startsAt);
  const [buying, setBuying] = useState("");
  const [notice, setNotice] = useState("");
  const until = fallingUntil(fiesta, now);
  const left = Math.max(0, (until ?? shower.nextAt) - now);
  const units = [
    { label: "Minutes", value: Math.floor(left / 60000) },
    { label: "Seconds", value: Math.floor(left / 1000) % 60 },
  ];

  const buy = async (name: string) => {
    setBuying(name);
    setNotice("");
    const response = await fiestaPost({ action: "buy", item: name });
    const result = await response?.json().catch(() => null);
    setBuying("");
    if (!response?.ok) return setNotice(result?.error || "Could not buy that. Try again.");
    announce(result);
    onBought();
    setNotice(`${name} is yours!`);
  };

  return (
    <div className="event-page mx-auto w-full max-w-4xl">
      {!until && <div className="event-leaves" aria-hidden="true">{Array.from({ length: 10 }, (_, index) => <img key={index} src="/assets/breadlets/fall-fiesta/fall-leaf.webp" alt="" style={{ "--leaf-index": index } as React.CSSProperties} />)}</div>}
      <img src="/assets/fall-fiesta-logo.webp" alt="Breadlet Fall Fiesta" className="event-logo" />
      <p className="event-soon">{until ? "Leaves are falling!" : "Next leaf shower"}</p>
      <div className="event-countdown event-countdown-short" role="timer" aria-label={until ? "Time left in this leaf shower" : "Time until the next leaf shower"}>
        {units.map((unit) => <div key={unit.label} className="event-countdown-unit"><b>{String(unit.value).padStart(2, "0")}</b><span>{unit.label}</span></div>)}
      </div>
      <section className="event-rewards" aria-labelledby="event-rewards-title">
        <h2 id="event-rewards-title">Leaf shop</h2>
        {isGuest ? <p>Log in to catch leaves and buy these.</p> : fiesta?.ready === false ? <p>The leaf shop is opening soon.</p> : <p className="event-wallet"><img src="/assets/breadlets/fall-fiesta/fall-leaf.webp" alt="" aria-hidden="true" />{fiesta ? `${fiesta.leaves} leaves` : "Loading your leaves…"}</p>}
        <ul>
          {FIESTA_SHOP.map((item) => {
            const owned = Boolean(fiesta?.bought.includes(item.name));
            return (
              <li key={item.name}>
                <img src={item.art} alt="" aria-hidden="true" />
                <b>{item.name}{item.badge ? " Badge" : ""}</b>
                <button type="button" className="dark-action-button event-buy" disabled={owned || !fiesta?.ready || fiesta.leaves < item.price || Boolean(buying)} onClick={() => void buy(item.name)}>
                  {owned ? "Owned" : buying === item.name ? "Buying…" : `${item.price} leaves`}
                </button>
              </li>
            );
          })}
        </ul>
        {notice && <p role="status" className="event-notice">{notice}</p>}
      </section>
      <section className="event-how">
        <h2>How the Fiesta works</h2>
        <ol>
          {steps.map((step, index) => <li key={step.title}><span className="event-step-number">{index + 1}</span><div><h3>{step.title}</h3><p>{step.text}</p></div></li>)}
        </ol>
      </section>

      {/* Teaser for the next event. On purpose it says nothing about how it works yet. */}
      <section className="event-upcoming" aria-labelledby="event-upcoming-title">
        <p id="event-upcoming-title" className="event-upcoming-tag">Upcoming event</p>
        <img src="/assets/breaking-bad/logo.svg" alt="Breadlet Breaks Bad" className="event-upcoming-logo" />
        <BreakingBadCountdown />
        <div className="event-upcoming-badge"><img src={BREAKING_BAD_BADGE.art} alt="" /><span>Event badge</span></div>
        <h3>Breadlets so far</h3>
        <ul>
          {UPCOMING_BREADLETS.map((breadlet) => <li key={breadlet.name}><img src={breadlet.art} alt="" /><span>{breadlet.name}</span></li>)}
          <li className="event-upcoming-more"><span className="event-upcoming-question" aria-hidden="true">?</span><span>More coming soon</span></li>
        </ul>
        <BattlePassPreview />
      </section>
    </div>
  );
}

// The Breaking Bad battle pass, PREVIEW ONLY: everything is greyed out and nothing can be clicked.
const breadletArt = (name: string) => BREAKING_BAD_BREADLETS.find((breadlet) => breadlet.name === name)?.art || "";
function BattlePassPreview() {
  return (
    <div className="bp-preview" aria-disabled="true">
      <div className="bp-head">
        <div className="bp-crystals" aria-hidden="true">{CRYSTAL_ART.map((art) => <img key={art} src={art} alt="" />)}</div>
        <div>
          <h3>Breaking Bad Battle Pass</h3>
          <p>Everyone in Breadlet cooks batches together. When the whole game reaches {GLOBAL_BATCH_GOAL.toLocaleString()} batches, a crystal rain falls for everyone. Catch the crystals to fill your battle pass, and every tier pays out more.</p>
        </div>
      </div>
      <div className="bp-controls">
        <button type="button" disabled className="bp-cook">🧪 Cook a batch</button>
        <div className="bp-progress bp-global"><span style={{ width: "0%" }} /><b>🧪 0 / {GLOBAL_BATCH_GOAL.toLocaleString()} batches cooked by everyone · then crystal rain!</b></div>
      </div>
      <div className="bp-progress bp-mine"><span style={{ width: "0%" }} /><b><img src={CRYSTAL_ART[0]} alt="" />Your crystals: 0 / {BATTLE_PASS_TIERS[BATTLE_PASS_TIERS.length - 1].crystals}</b></div>
      <ol className="bp-track">
        {BATTLE_PASS_TIERS.map((tier, index) => (
          <li key={tier.tier} className={tier.breadlet ? "has-breadlet" : ""}>
            <span className="bp-tier-number">Tier {tier.tier}</span>
            <span className="bp-tier-reward">
              {tier.breadlet
                ? <img src={breadletArt(tier.breadlet)} alt="" />
                : <img src="/assets/token.svg" alt="" className="bp-bucks" />}
            </span>
            <span className="bp-tier-name">{tier.breadlet || "Tokens"}</span>
            <span className="bp-tier-tokens"><img src="/assets/token.svg" alt="" />{tier.tokens.toLocaleString()}</span>
            {tier.badge && <span className="bp-tier-badge"><img src={BREAKING_BAD_BADGE.art} alt="" />+ Badge</span>}
            <span className="bp-tier-cost"><img src={CRYSTAL_ART[index % CRYSTAL_ART.length]} alt="" />{tier.crystals}</span>
          </li>
        ))}
      </ol>
      <div className="bp-lock"><span>🔒 Coming soon</span></div>
    </div>
  );
}
