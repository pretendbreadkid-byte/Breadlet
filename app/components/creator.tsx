"use client";

import { DragEvent, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { chanceFor, legacyCapsules, liveCapsules, MAX_PACK_RESALE_RATE, packPaybackFor, rarityOrder, shopLook } from "../../lib/gameplay-catalog";
import { capsuleFromEdit, packEditFor } from "../../lib/site-edits";
import type { CatalogEdits, FeatureFlags, PackEdit } from "../../lib/site-edits";
import { ImageField, saveEdits, useSiteEdits } from "./edit-mode";

// The Creator (owner only): make and change bags and Breadlets with pictures, drag and drop and
// sliders instead of code. Everything saves to the same edits as edit mode (site_edits, migration
// 0076), so it goes live for everyone in a few seconds without a deploy. The server refuses a bag
// that would make Tokens when opened and sold (unsafeEditedPacks in lib/site-edits.ts).

const RARITY_COLORS: Record<string, string> = {
  Common: "#a8a29e", Uncommon: "#6abf4b", Rare: "#d9822b", Epic: "#b45cd6", Legendary: "#f2c94c",
  Mythic: "#e5484d", Secret: "#1b1a17", Unique: "#ff7ab6", Breadled: "#ff8a00", Chroma: "#ffffff",
};
// Rarities you can give a Breadlet in a bag (Chroma and Unique aren't pulled from bags).
const BAG_RARITIES = rarityOrder.filter((rarity) => rarity !== "Chroma" && rarity !== "Unique");
const DRAG_TYPE = "application/x-breadlet";
// /creator in chat (owner only) opens it.
export const OPEN_CREATOR = "breadlet-open-creator";

type Breadlet = { name: string; rarity: string; art: string; bags: string[] };
type Props = { close: () => void; artFor: (name: string) => string; rarityFor: (name: string) => string };

// Every Breadlet the Creator knows: from every bag (live and old) plus ones made in the Creator.
function useBreadlets(catalog: CatalogEdits, artFor: Props["artFor"], rarityFor: Props["rarityFor"]) {
  return useMemo(() => {
    const found = new Map<string, Breadlet>();
    for (const capsule of [...liveCapsules, ...legacyCapsules]) {
      for (const reward of capsule.pool) {
        const entry = found.get(reward.name) || { name: reward.name, rarity: reward.rarity, art: "", bags: [] };
        if (liveCapsules.includes(capsule)) entry.bags.push(capsule.name);
        found.set(reward.name, entry);
      }
    }
    for (const [name, edit] of Object.entries(catalog.blooks)) {
      const entry = found.get(name) || { name, rarity: edit.rarity || rarityFor(name), art: "", bags: [] };
      if (edit.rarity) entry.rarity = edit.rarity;
      found.set(name, entry);
    }
    for (const entry of Array.from(found.values())) entry.art = catalog.blooks[entry.name]?.art || artFor(entry.name);
    return Array.from(found.values()).sort((left, right) => rarityOrder.indexOf(left.rarity) - rarityOrder.indexOf(right.rarity) || left.name.localeCompare(right.name));
  }, [catalog, artFor, rarityFor]);
}

function BreadletCard({ breadlet, chance, onClick, onRemove, from }: { breadlet: Breadlet; chance?: number; onClick?: () => void; onRemove?: () => void; from: "bag" | "library" }) {
  const drag = (event: DragEvent) => {
    event.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ name: breadlet.name, from }));
    event.dataTransfer.effectAllowed = "move";
  };
  return (
    <div className="creator-card" draggable onDragStart={drag} style={{ ["--rarity" as string]: RARITY_COLORS[breadlet.rarity] || "#a8a29e" }}>
      <button type="button" className="creator-card-main" onClick={onClick} title={onClick ? (from === "library" ? `Add ${breadlet.name}` : `Edit ${breadlet.name}`) : breadlet.name}>
        <img src={breadlet.art} alt="" draggable={false} />
        <b>{breadlet.name}</b>
        <small>{breadlet.rarity}{chance !== undefined ? ` · ${formatChance(chance)}` : ""}</small>
      </button>
      {onRemove && <button type="button" className="creator-card-x" onClick={onRemove} aria-label={`Take ${breadlet.name} out`}>×</button>}
    </div>
  );
}

const formatChance = (chance: number) => (chance >= 1 ? `${chance.toFixed(1)}%` : chance >= 0.01 ? `${chance.toFixed(2)}%` : `${chance.toFixed(4)}%`);
// Odds sliders go from 0.001% to 100% on a log scale, so tiny Secret odds are as easy to set as Common.
const toSlider = (percent: number) => Math.round(((Math.log10(Math.max(0.001, percent)) + 3) / 5) * 1000);
const fromSlider = (position: number) => Number((10 ** (position / 200 - 3)).toPrecision(3));

// How much opening a bag and selling everything gives back, at worst (any day, with or without a
// Luck Potion). Must stay under 90% of the price.
function paybackOf(edit: PackEdit) {
  if (!edit.items.length) return 0;
  const capsule = capsuleFromEdit(edit);
  let worst = 0;
  for (let day = 0; day < 14; day += 1) {
    const date = new Date(Date.now() + day * 86400000);
    worst = Math.max(worst, packPaybackFor(capsule, date, false), packPaybackFor(capsule, date, true));
  }
  return worst;
}

function BagEditor({ start, isNew, edits, breadlets, back }: { start: PackEdit; isNew: boolean; edits: CatalogEdits; breadlets: Breadlet[]; back: () => void }) {
  const [draft, setDraft] = useState<PackEdit>(start);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [dropping, setDropping] = useState<"" | "bag" | "library">("");
  const byName = useMemo(() => new Map(breadlets.map((entry) => [entry.name, entry])), [breadlets]);
  const preview = useMemo(() => (draft.items.length ? capsuleFromEdit(draft) : null), [draft]);
  const payback = useMemo(() => paybackOf(draft), [draft]);
  const limit = draft.price * MAX_PACK_RESALE_RATE;
  const safe = draft.price <= 0 || payback < limit;
  const inBag = new Set(draft.items.map((item) => item.name));
  const library = breadlets.filter((entry) => !inBag.has(entry.name) && entry.name.toLowerCase().includes(search.toLowerCase()));
  const tiers = BAG_RARITIES.filter((rarity) => draft.items.some((item) => item.rarity === rarity));
  const chanceOf = (name: string) => {
    const reward = preview?.pool.find((entry) => entry.name === name);
    return preview && reward ? chanceFor(preview, reward) : undefined;
  };

  const update = (changes: Partial<PackEdit>) => setDraft((current) => ({ ...current, ...changes }));
  const add = (name: string) => {
    const breadlet = byName.get(name);
    if (!breadlet || inBag.has(name)) return;
    const rarity = BAG_RARITIES.includes(breadlet.rarity) ? breadlet.rarity : "Legendary";
    update({ items: [...draft.items, { name, rarity }] });
  };
  const remove = (name: string) => update({ items: draft.items.filter((item) => item.name !== name) });
  const setTierChance = (rarity: string, chance: number | undefined) => {
    const rarityChances = { ...draft.rarityChances };
    if (chance === undefined) delete rarityChances[rarity]; else rarityChances[rarity] = chance;
    update({ rarityChances });
  };
  const drop = (zone: "bag" | "library") => (event: DragEvent) => {
    event.preventDefault();
    setDropping("");
    const raw = event.dataTransfer.getData(DRAG_TYPE);
    if (!raw) return;
    const { name, from } = JSON.parse(raw) as { name: string; from: string };
    if (zone === "bag" && from === "library") add(name);
    if (zone === "library" && from === "bag") remove(name);
  };
  const over = (zone: "bag" | "library") => (event: DragEvent) => {
    if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
    event.preventDefault();
    setDropping(zone);
  };

  const store = async (packs: Record<string, PackEdit>, done: string) => {
    setBusy(true);
    const error = await saveEdits({ catalog: { ...edits, packs } });
    setBusy(false);
    setStatus(error || done);
    return !error;
  };
  const save = async () => {
    const name = draft.name.trim();
    if (!name) return setStatus("Give the bag a name first.");
    if (isNew && liveCapsules.some((capsule) => capsule.name.toLowerCase() === name.toLowerCase())) return setStatus("A bag already has that name.");
    if (!draft.items.length) return setStatus("Drag at least one Breadlet into the bag.");
    if (!safe) return setStatus("This bag would make Tokens when opened and sold. Lower the rare odds or raise the price.");
    const pack = { ...draft, name };
    const order = edits.shop?.order;
    const packs = { ...edits.packs, [name]: pack };
    // A new bag goes first on the shelf, so you can see it straight away.
    const shop = isNew ? { ...edits.shop, order: [name, ...(order || liveCapsules.map((capsule) => capsule.name)).filter((entry) => entry !== name)] } : edits.shop;
    setBusy(true);
    const error = await saveEdits({ catalog: { ...edits, packs, ...(shop ? { shop } : {}) } });
    setBusy(false);
    setStatus(error || `${name} saved! It's in Ted's Shop for everyone in a few seconds.`);
    if (!error && isNew) back();
  };
  const takeOut = async () => {
    if (!window.confirm(`Take ${draft.name} out of Ted's Shop? You can bring it back from the shelf screen.`)) return;
    if (await store({ ...edits.packs, [draft.name]: { ...draft, removed: true } }, `${draft.name} is out of the shop.`)) back();
  };
  const undo = async () => {
    if (!window.confirm(`Put ${draft.name} back to how it was before you changed it?`)) return;
    const packs = { ...edits.packs };
    delete packs[draft.name];
    if (await store(packs, `${draft.name} is back to how it was.`)) back();
  };

  const percent = draft.price > 0 ? (payback / draft.price) * 100 : 0;
  const total = preview ? preview.pool.reduce((sum, reward) => sum + chanceFor(preview, reward), 0) : 0;
  return (
    <div className="creator-editor">
      <div className="creator-editor-top">
        <button type="button" className="creator-link" onClick={back}>← Shelf</button>
        <h2>{isNew ? "New bag" : draft.name}</h2>
      </div>
      <div className="creator-columns">
        <section className="creator-column creator-settings">
          <div className="creator-bag-preview"><img src={draft.art} alt="" /></div>
          {isNew && <label className="creator-field"><span>Name</span><input value={draft.name} maxLength={40} onChange={(event) => update({ name: event.target.value })} placeholder="Super Bag" /></label>}
          <label className="creator-field"><span>Price (Tokens)</span><input type="number" min={0} value={draft.price} onChange={(event) => update({ price: Math.max(0, Math.floor(Number(event.target.value) || 0)) })} /></label>
          <div className="creator-field"><span>Bag picture</span><ImageField value={draft.art} onChange={(art) => update({ art })} /></div>

          <div className={`creator-meter${safe ? "" : " is-bad"}`}>
            <b>{safe ? "✓ Can't be farmed" : "✗ Makes Tokens: can't save"}</b>
            <div className="creator-meter-bar"><span style={{ width: `${Math.min(100, percent / 1.2)}%` }} /><i style={{ left: `${(MAX_PACK_RESALE_RATE * 100) / 1.2}%` }} /></div>
            <small>Opening one and selling everything gives back about <b>{Math.round(payback * 10) / 10}</b> of {draft.price} Tokens ({Math.round(percent)}%). It has to stay under {Math.round(MAX_PACK_RESALE_RATE * 100)}%, even with a Luck Potion.</small>
          </div>

          <h3>Odds for each rarity</h3>
          <p className="creator-help">Slide to set how likely a whole rarity is (shared by its Breadlets). &quot;Normal&quot; uses the game&apos;s usual odds.</p>
          {tiers.map((rarity) => {
            const set = draft.rarityChances[rarity];
            const shown = set ?? draft.items.filter((item) => item.rarity === rarity).reduce((sum, item) => sum + (chanceOf(item.name) || 0), 0);
            return (
              <div key={rarity} className="creator-odds" style={{ ["--rarity" as string]: RARITY_COLORS[rarity] }}>
                <span className="creator-odds-name">{rarity}</span>
                <input type="range" min={0} max={1000} value={toSlider(shown)} onChange={(event) => setTierChance(rarity, fromSlider(Number(event.target.value)))} aria-label={`${rarity} odds`} />
                <input type="number" min={0} max={100} step="any" value={set ?? ""} placeholder={formatChance(shown)} onChange={(event) => setTierChance(rarity, event.target.value === "" ? undefined : Math.min(100, Math.max(0, Number(event.target.value))))} aria-label={`${rarity} odds in %`} />
                <button type="button" className={`creator-chip${set === undefined ? " is-on" : ""}`} onClick={() => setTierChance(rarity, undefined)}>Normal</button>
              </div>
            );
          })}
          {!tiers.length && <p className="creator-help">Drag Breadlets into the bag to set their odds.</p>}
          {preview && <p className="creator-help">All the odds add up to {total.toFixed(2)}%.</p>}

          <div className="creator-actions">
            <button type="button" className="creator-button is-save" disabled={busy || !safe} onClick={() => void save()}>{busy ? "Saving..." : isNew ? "Put it in the shop" : "Save bag"}</button>
            {!isNew && edits.packs[draft.name] && <button type="button" className="creator-button" disabled={busy} onClick={() => void undo()}>Undo my changes</button>}
            {!isNew && <button type="button" className="creator-button is-danger" disabled={busy} onClick={() => void takeOut()}>Take out of shop</button>}
          </div>
          {status && <p className="creator-status">{status}</p>}
        </section>

        <section className={`creator-column creator-drop${dropping === "bag" ? " is-over" : ""}`} onDragOver={over("bag")} onDragLeave={() => setDropping("")} onDrop={drop("bag")}>
          <h3>In this bag ({draft.items.length})</h3>
          <p className="creator-help">Drag Breadlets here from the right (or tap them). Drag one back out, or press ×, to take it out.</p>
          {tiers.map((rarity) => (
            <div key={rarity} className="creator-tier">
              <h4 style={{ ["--rarity" as string]: RARITY_COLORS[rarity] }}>{rarity}</h4>
              <div className="creator-grid">
                {draft.items.filter((item) => item.rarity === rarity).map((item) => {
                  const breadlet = byName.get(item.name) || { name: item.name, rarity: item.rarity, art: "/assets/Bread.svg", bags: [] };
                  return <BreadletCard key={item.name} breadlet={{ ...breadlet, rarity: item.rarity }} chance={chanceOf(item.name)} from="bag" onRemove={() => remove(item.name)} />;
                })}
              </div>
            </div>
          ))}
          {!draft.items.length && <div className="creator-empty">Empty bag. Drag Breadlets in!</div>}
        </section>

        <section className={`creator-column creator-library${dropping === "library" ? " is-over" : ""}`} onDragOver={over("library")} onDragLeave={() => setDropping("")} onDrop={drop("library")}>
          <h3>All Breadlets</h3>
          <input className="creator-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a Breadlet..." />
          <div className="creator-grid">
            {library.slice(0, 120).map((breadlet) => <BreadletCard key={breadlet.name} breadlet={breadlet} from="library" onClick={() => add(breadlet.name)} />)}
          </div>
          {library.length > 120 && <p className="creator-help">Search to find the rest ({library.length - 120} more).</p>}
          <p className="creator-help">Need a brand-new one? Make it in the Breadlets tab first.</p>
        </section>
      </div>
    </div>
  );
}

function ShelfTab({ edits, breadlets }: { edits: CatalogEdits; breadlets: Breadlet[] }) {
  const [order, setOrder] = useState<string[]>(() => liveCapsules.map((capsule) => capsule.name));
  const [glow, setGlow] = useState<string | null>(shopLook.newBag);
  const [editing, setEditing] = useState<{ pack: PackEdit; isNew: boolean } | null>(null);
  const [dragged, setDragged] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const live = liveCapsules.map((capsule) => capsule.name);
  const changed = order.join("|") !== live.join("|") || glow !== shopLook.newBag;
  const removed = Object.values(edits.packs).filter((pack) => pack.removed);
  const half = Math.ceil(order.length / 2);

  if (editing) {
    return <BagEditor start={editing.pack} isNew={editing.isNew} edits={edits} breadlets={breadlets} back={() => { setEditing(null); setOrder(liveCapsules.map((capsule) => capsule.name)); }} />;
  }
  const move = (name: string, before: string) => {
    if (name === before) return;
    const next = order.filter((entry) => entry !== name);
    next.splice(next.indexOf(before), 0, name);
    setOrder(next);
  };
  const nudge = (name: string, step: number) => {
    const at = order.indexOf(name);
    const to = at + step;
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    [next[at], next[to]] = [next[to], next[at]];
    setOrder(next);
  };
  const saveShelf = async () => {
    setBusy(true);
    const error = await saveEdits({ catalog: { ...edits, shop: { order, newBag: glow } } });
    setBusy(false);
    setStatus(error || "Shelf saved! Ted's Shop updates for everyone in a few seconds.");
  };
  const bringBack = async (name: string) => {
    const packs = { ...edits.packs };
    delete packs[name];
    setBusy(true);
    const error = await saveEdits({ catalog: { ...edits, packs } });
    setBusy(false);
    setStatus(error || `${name} is back in the shop.`);
    if (!error) setOrder(liveCapsules.map((capsule) => capsule.name));
  };
  const newBag = () => setEditing({ pack: { name: "", price: 25, art: "/assets/Bread.svg", stock: 1, rarityChances: {}, items: [] }, isNew: true });

  return (
    <div className="creator-shelf-tab">
      <div className="creator-toolbar">
        <button type="button" className="creator-button is-save" onClick={newBag}>+ Make a new bag</button>
        <p className="creator-help">Click a bag to change it. Drag bags (or use the arrows) to change the shelf order. ✨ picks the bag with the rainbow glow.</p>
      </div>
      {[order.slice(0, half), order.slice(half)].map((shelf, index) => (
        <div key={index} className="creator-shelf">
          <span className="creator-shelf-label">{index === 0 ? "Top shelf" : "Bottom shelf"}</span>
          <div className="creator-shelf-row">
            {shelf.map((name) => {
              const capsule = liveCapsules.find((entry) => entry.name === name);
              if (!capsule) return null;
              return (
                <div key={name} className={`creator-bag${glow === name ? " is-glow" : ""}${dragged === name ? " is-dragged" : ""}`} draggable onDragStart={() => setDragged(name)} onDragEnd={() => setDragged("")} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (dragged) move(dragged, name); setDragged(""); }}>
                  <button type="button" className="creator-bag-main" onClick={() => setEditing({ pack: packEditFor(capsule), isNew: false })}>
                    <img src={capsule.art} alt="" draggable={false} />
                    <b>{name}</b>
                    <small>{capsule.price} Tokens · {capsule.pool.length} Breadlets{edits.packs[name] ? " · edited" : ""}</small>
                  </button>
                  <div className="creator-bag-tools">
                    <button type="button" onClick={() => nudge(name, -1)} aria-label={`Move ${name} left`}>◀</button>
                    <button type="button" className={glow === name ? "is-on" : ""} onClick={() => setGlow(glow === name ? null : name)} aria-label={glow === name ? `Turn off ${name}'s glow` : `Give ${name} the rainbow glow`} title="Rainbow glow">✨</button>
                    <button type="button" onClick={() => nudge(name, 1)} aria-label={`Move ${name} right`}>▶</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {changed && (
        <div className="creator-actions">
          <button type="button" className="creator-button is-save" disabled={busy} onClick={() => void saveShelf()}>{busy ? "Saving..." : "Save shelf"}</button>
          <button type="button" className="creator-button" disabled={busy} onClick={() => { setOrder(live); setGlow(shopLook.newBag); }}>Cancel</button>
        </div>
      )}
      {removed.length > 0 && (
        <>
          <h3>Taken out of the shop</h3>
          <div className="creator-shelf-row">
            {removed.map((pack) => (
              <div key={pack.name} className="creator-bag is-out">
                <b>{pack.name}</b>
                <button type="button" className="creator-button" disabled={busy} onClick={() => void bringBack(pack.name)}>Bring back</button>
              </div>
            ))}
          </div>
        </>
      )}
      {status && <p className="creator-status">{status}</p>}
    </div>
  );
}

function BreadletsTab({ edits, breadlets }: { edits: CatalogEdits; breadlets: Breadlet[] }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState<{ name: string; rarity: string; art: string; isNew: boolean } | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const shown = breadlets.filter((entry) => (!filter || entry.rarity === filter) && entry.name.toLowerCase().includes(search.toLowerCase()));

  const save = async () => {
    if (!form) return;
    const name = form.name.trim().replace(/\s+/g, " ");
    if (!name || name.length > 40) return setStatus("Give it a name (up to 40 letters).");
    if (form.isNew && breadlets.some((entry) => entry.name.toLowerCase() === name.toLowerCase())) return setStatus("There's already a Breadlet with that name. Find it in the list to change it.");
    if (form.isNew && !form.art) return setStatus("Upload a picture for it first.");
    setBusy(true);
    const error = await saveEdits({ catalog: { ...edits, blooks: { ...edits.blooks, [name]: { rarity: form.rarity, ...(form.art ? { art: form.art } : {}) } } } });
    setBusy(false);
    setStatus(error || (form.isNew ? `${name} is made! Put it in a bag from the Bags tab.` : `${name} saved!`));
    if (!error) setForm(null);
  };

  if (form) {
    const current = breadlets.find((entry) => entry.name === form.name);
    return (
      <div className="creator-breadlet-form">
        <button type="button" className="creator-link" onClick={() => setForm(null)}>← All Breadlets</button>
        <h2>{form.isNew ? "New Breadlet" : form.name}</h2>
        <div className="creator-breadlet-preview" style={{ ["--rarity" as string]: RARITY_COLORS[form.rarity] }}>
          <img src={form.art || current?.art || "/assets/Bread.svg"} alt="" />
          <small>{form.rarity}</small>
        </div>
        {form.isNew && <label className="creator-field"><span>Name</span><input value={form.name} maxLength={40} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Toaster Dragon" /></label>}
        <div className="creator-field">
          <span>Rarity</span>
          <div className="creator-rarity-pick">
            {rarityOrder.map((rarity) => <button key={rarity} type="button" className={form.rarity === rarity ? "is-on" : ""} style={{ ["--rarity" as string]: RARITY_COLORS[rarity] }} onClick={() => setForm({ ...form, rarity })}>{rarity}</button>)}
          </div>
        </div>
        <div className="creator-field"><span>Picture{form.isNew ? "" : " (blank keeps the normal one)"}</span><ImageField value={form.art} onChange={(art) => setForm({ ...form, art })} /></div>
        {!form.isNew && <p className="creator-help">{current?.bags.length ? `In: ${current.bags.join(", ")}.` : "Not in any bag right now."} Changing the rarity changes it for everyone who owns one, and its odds in every bag.</p>}
        <div className="creator-actions">
          <button type="button" className="creator-button is-save" disabled={busy} onClick={() => void save()}>{busy ? "Saving..." : form.isNew ? "Make it" : "Save Breadlet"}</button>
        </div>
        {status && <p className="creator-status">{status}</p>}
      </div>
    );
  }
  return (
    <div className="creator-breadlets-tab">
      <div className="creator-toolbar">
        <button type="button" className="creator-button is-save" onClick={() => { setForm({ name: "", rarity: "Common", art: "", isNew: true }); setStatus(""); }}>+ Make a new Breadlet</button>
        <input className="creator-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a Breadlet..." />
        <select className="creator-select" value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="">Every rarity</option>
          {rarityOrder.map((rarity) => <option key={rarity}>{rarity}</option>)}
        </select>
      </div>
      {status && <p className="creator-status">{status}</p>}
      <div className="creator-grid is-big">
        {shown.slice(0, 200).map((breadlet) => (
          <BreadletCard key={breadlet.name} breadlet={breadlet} from="library" onClick={() => { setForm({ name: breadlet.name, rarity: breadlet.rarity, art: edits.blooks[breadlet.name]?.art || "", isNew: false }); setStatus(""); }} />
        ))}
      </div>
      {shown.length > 200 && <p className="creator-help">Search to find the rest ({shown.length - 200} more).</p>}
    </div>
  );
}

// Beta features the owner can turn on for every player at once.
const FEATURES: { key: keyof FeatureFlags; title: string; description: string }[] = [
  { key: "multiOpen", title: "Open lots of bags at once", description: "Players pick how many bags to open (up to 25), the bags line up on one screen, and they tap each one to open it (or open them all). Right now only players who turn it on in Settings > Beta have it." },
];

function FeaturesTab({ features }: { features: FeatureFlags }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const flip = async (key: keyof FeatureFlags) => {
    const on = !features[key];
    if (!window.confirm(on ? "Turn this on for every player?" : "Turn this off? Players who turned it on in Settings > Beta keep it.")) return;
    setBusy(true);
    const error = await saveEdits({ features: { ...features, [key]: on } });
    setBusy(false);
    setStatus(error || (on ? "On for everyone! Players get it when they refresh." : "Back to Beta only."));
  };
  return (
    <div className="creator-features">
      <p className="creator-help">Beta features start in Settings &gt; Beta for players who want to try them. When one is ready, turn it on for everyone here.</p>
      {FEATURES.map((feature) => (
        <div key={feature.key} className="creator-feature">
          <div>
            <h3>{feature.title}</h3>
            <p className="creator-help">{feature.description}</p>
          </div>
          <button type="button" className={`creator-button${features[feature.key] ? " is-save" : ""}`} disabled={busy} onClick={() => void flip(feature.key)}>
            {features[feature.key] ? "On for everyone ✓" : "Beta only: turn on for everyone"}
          </button>
        </div>
      ))}
      {status && <p className="creator-status">{status}</p>}
    </div>
  );
}

export function Creator({ close, artFor, rarityFor }: Props) {
  const siteEdits = useSiteEdits();
  const [tab, setTab] = useState<"bags" | "breadlets" | "features">("bags");
  const breadlets = useBreadlets(siteEdits.catalog, artFor, rarityFor);
  return createPortal(
    <div className="creator" role="dialog" aria-modal="true" aria-label="Creator">
      <header className="creator-header">
        <h1>🛠️ Creator</h1>
        <nav className="creator-tabs">
          <button type="button" aria-pressed={tab === "bags"} onClick={() => setTab("bags")}>Bags</button>
          <button type="button" aria-pressed={tab === "breadlets"} onClick={() => setTab("breadlets")}>Breadlets</button>
          <button type="button" aria-pressed={tab === "features"} onClick={() => setTab("features")}>Features</button>
        </nav>
        <button type="button" className="creator-close" onClick={close} aria-label="Close the Creator">×</button>
      </header>
      {!siteEdits.ready && <p className="creator-status is-bad">Nothing can be saved until migration 0076_edit_mode.sql is run in Supabase.</p>}
      <main className="creator-body">
        {tab === "bags" && <ShelfTab key="bags" edits={siteEdits.catalog} breadlets={breadlets} />}
        {tab === "breadlets" && <BreadletsTab key="breadlets" edits={siteEdits.catalog} breadlets={breadlets} />}
        {tab === "features" && <FeaturesTab features={siteEdits.features} />}
      </main>
    </div>,
    document.body,
  );
}
