"use client";

import { useEffect, useState } from "react";

export type Settings = {
  incomingTrades: boolean;
  tradeOffers: boolean;
  friendRequests: boolean;
  chatMentions: boolean;
  chatNotifications: boolean;
  popups: boolean;
  sounds: boolean;
  // How the tabs are laid out (Settings > Layout). Classic is the normal sidebar.
  navLayout: NavLayout;
  // Garden performance mode: a plainer map for slower devices (toggled at the top of the garden).
  gardenPerformance: boolean;
  // How the Bazaar shows what's for sale: market booths, or paper notes on a notice board.
  bazaarStyle: "tags" | "booths" | "notices";
  // Beta: garden crops grow with an animation (app/components/garden-art.tsx GrowingCrop).
  plantGrowthAnimations: boolean;
  // Beta: pick how many bags to open (up to 25) and tap them open in one line-up. The owner can
  // turn it on for everyone in the Creator (features.multiOpen in lib/site-edits.ts).
  multiOpenBeta: boolean;
};

export const defaultSettings: Settings = {
  incomingTrades: true,
  tradeOffers: true,
  friendRequests: true,
  chatMentions: true,
  chatNotifications: true,
  popups: true,
  sounds: true,
  navLayout: "rail",
  gardenPerformance: false,
  bazaarStyle: "notices",
  plantGrowthAnimations: false,
  multiOpenBeta: false,
};

const storageKey = "breadlet-settings";
const changeEvent = "breadlet-settings-changed";

export function readSettings(): Settings {
  if (typeof window === "undefined") return defaultSettings;
  try {
    return { ...defaultSettings, ...JSON.parse(window.localStorage.getItem(storageKey) || "{}") };
  } catch {
    return defaultSettings;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  useEffect(() => {
    const sync = () => setSettings(readSettings());
    sync();
    window.addEventListener(changeEvent, sync);
    return () => window.removeEventListener(changeEvent, sync);
  }, []);
  const update = (patch: Partial<Settings>) => {
    window.localStorage.setItem(storageKey, JSON.stringify({ ...readSettings(), ...patch }));
    window.dispatchEvent(new Event(changeEvent));
  };
  return { settings, update };
}

const sections = ["Account", "Layout", "Chat", "Trading & Social", "Kid mode", "Beta", "Account Management"] as const;

export type NavLayout = "classic" | "grouped" | "rail" | "bottom" | "home";
export const NAV_LAYOUTS: { id: NavLayout; title: string; description: string; preview: string }[] = [
  { id: "classic", title: "Classic", description: "The full sidebar with every tab name listed.", preview: "▮ ☰☰☰" },
  { id: "grouped", title: "Grouped sidebar", description: "The sidebar, with tabs sorted under Play, Collection, Social and Market.", preview: "▮ Play · Social" },
  { id: "rail", title: "Icon rail (default)", description: "A slim strip of big icons, so pages get more room. Hover an icon to see its name.", preview: "▏○○○" },
  { id: "bottom", title: "Bottom bar", description: "The main tabs along the bottom of the screen, with everything else under More.", preview: "▁○○○○⋯" },
  { id: "home", title: "Home tiles", description: "A home screen with a big tile for each tab, and a Home button to get back.", preview: "▦▦▦" },
];

type Row = { key: keyof Settings; title: string; description: string };

const chatRows: Row[] = [
  { key: "chatNotifications", title: "Chat notifications", description: "Get notified about new messages in chat." },
  { key: "chatMentions", title: "Chat mentions", description: "You'll get a notification when someone @mentions you in chat." },
];

const socialRows: Row[] = [
  { key: "incomingTrades", title: "Incoming trades", description: "Other players can send you trade requests and live trade invites." },
  { key: "tradeOffers", title: "Trade offer notifications", description: "Get notified when a trade offer is updated or completed." },
  { key: "friendRequests", title: "Friend requests", description: "Other players can send you friend requests." },
  { key: "popups", title: "Pop-up notifications", description: "Breadlet shows a pop-up in the corner when something happens." },
  { key: "sounds", title: "Notification sounds", description: "A short chime plays with each pop-up notification." },
];

const inputClass = "w-full max-w-sm rounded-xl border border-[#3c3a34] bg-[#27251F] px-4 py-2 text-white outline-none focus:border-[#e9bd67]";
const saveClass = "rounded-xl border border-[#e9bd67] bg-[#27251F] px-4 py-2 text-sm font-black text-[#e9bd67] disabled:opacity-50";

async function changeAccount(body: Record<string, string>) {
  try {
    const response = await fetch("/api/account", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json().catch(() => ({}));
    return response.ok ? { ok: true, message: "" } : { ok: false, message: result.error || "That change didn't save." };
  } catch {
    return { ok: false, message: "Could not reach the server." };
  }
}

function AccountForms({ username, onRenamed }: { username: string; onRenamed: () => void }) {
  const [newName, setNewName] = useState("");
  const [nameNote, setNameNote] = useState({ ok: false, message: "" });
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [passwordNote, setPasswordNote] = useState({ ok: false, message: "" });
  const [busy, setBusy] = useState(false);

  const rename = async () => {
    setBusy(true);
    const result = await changeAccount({ action: "username", username: newName.trim() });
    setBusy(false);
    setNameNote(result.ok ? { ok: true, message: "Username changed! You can change it again in 7 days." } : result);
    if (result.ok) { setNewName(""); onRenamed(); }
  };
  const changePassword = async () => {
    if (passwords.next !== passwords.confirm) return setPasswordNote({ ok: false, message: "The new passwords don't match." });
    setBusy(true);
    const result = await changeAccount({ action: "password", currentPassword: passwords.current, newPassword: passwords.next });
    setBusy(false);
    setPasswordNote(result.ok ? { ok: true, message: "Password changed! Use it next time you log in." } : result);
    if (result.ok) setPasswords({ current: "", next: "", confirm: "" });
  };
  const note = (value: { ok: boolean; message: string }) => value.message && <p role="status" className={`mt-2 text-sm font-bold ${value.ok ? "text-[#9be38f]" : "text-red-300"}`}>{value.message}</p>;

  return (
    <>
      <div className="mb-8">
        <h3 className="text-2xl font-black text-white">Change username</h3>
        <p className="mb-2 text-sm text-[#c9c7c0]">3-20 letters, numbers or underscores. You can change it once every 7 days, and you'll log in with the new name.</p>
        <div className="flex flex-wrap gap-2">
          <input value={newName} maxLength={20} onChange={(event) => setNewName(event.target.value.replace(/[^a-zA-Z0-9_]/g, ""))} placeholder={username} aria-label="New username" className={inputClass} />
          <button type="button" disabled={busy || newName.trim().length < 3} onClick={() => void rename()} className={saveClass}>Save</button>
        </div>
        {note(nameNote)}
      </div>
      <RecoveryEmail />
      <div>
        <h3 className="text-2xl font-black text-white">Change password</h3>
        <p className="mb-2 text-sm text-[#c9c7c0]">At least 4 characters.</p>
        <div className="grid gap-2">
          <input type="password" autoComplete="current-password" value={passwords.current} onChange={(event) => setPasswords({ ...passwords, current: event.target.value })} placeholder="Current password" aria-label="Current password" className={inputClass} />
          <input type="password" autoComplete="new-password" value={passwords.next} onChange={(event) => setPasswords({ ...passwords, next: event.target.value })} placeholder="New password" aria-label="New password" className={inputClass} />
          <input type="password" autoComplete="new-password" value={passwords.confirm} onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })} placeholder="Confirm new password" aria-label="Confirm new password" className={inputClass} />
          <div><button type="button" disabled={busy || !passwords.current || passwords.next.length < 4} onClick={() => void changePassword()} className={saveClass}>Change password</button></div>
        </div>
        {note(passwordNote)}
      </div>
    </>
  );
}

// Recovery email: where "Forgot password?" sends a reset link. Accounts made without one can add it here.
function RecoveryEmail() {
  const [current, setCurrent] = useState<string | null | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState({ ok: false, message: "" });
  useEffect(() => {
    fetch("/api/account", { cache: "no-store" }).then((response) => response.json()).then((data) => setCurrent(typeof data.email === "string" ? data.email : null)).catch(() => setCurrent(null));
  }, []);
  const save = async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/account", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "email", email: email.trim(), currentPassword: password }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) setNote({ ok: false, message: result.error || "That email didn't save." });
      else { setCurrent(result.email); setEmail(""); setPassword(""); setNote({ ok: true, message: "Saved! If you forget your password, \"Forgot password?\" will email a reset link there." }); }
    } catch {
      setNote({ ok: false, message: "Could not reach the server." });
    }
    setBusy(false);
  };
  return (
    <div className="mb-8">
      <h3 className="text-2xl font-black text-white">Recovery email</h3>
      {current === undefined ? <p className="mb-2 text-sm text-[#c9c7c0]">Checking...</p>
        : current ? <p className="mb-2 text-sm text-[#c9c7c0]">Reset links go to <b className="text-white">{current}</b>. You can change it below.</p>
        : <p className="mb-2 text-sm font-bold text-[#ffcf7a]">Your account has no email, so you can&apos;t reset your password if you forget it. Add one so you never get locked out.</p>}
      <div className="grid gap-2">
        <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" aria-label="Recovery email" className={inputClass} />
        <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Current password" aria-label="Current password for recovery email" className={inputClass} />
        <div><button type="button" disabled={busy || !email.includes("@") || !password} onClick={() => void save()} className={saveClass}>{current ? "Change email" : "Add email"}</button></div>
      </div>
      {note.message && <p role="status" className={`mt-2 text-sm font-bold ${note.ok ? "text-[#9be38f]" : "text-red-300"}`}>{note.message}</p>}
    </div>
  );
}

// Kid mode: a grown-up sets a 4-number PIN to turn it on, and needs that PIN to turn it off.
function KidModeSection({ kidMode, onChanged }: { kidMode: boolean; onChanged: (kidMode: boolean) => void }) {
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState({ ok: false, message: "" });
  const send = async () => {
    if (!kidMode && pin !== confirm) return setNote({ ok: false, message: "The PINs don't match." });
    setBusy(true);
    const response = await fetch("/api/kid-mode", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: kidMode ? "off" : "on", pin }) }).catch(() => null);
    const result = await response?.json().catch(() => ({})) || {};
    setBusy(false);
    if (!response?.ok) return setNote({ ok: false, message: result.error || "Kid mode could not be changed." });
    setPin(""); setConfirm("");
    setNote({ ok: true, message: result.kidMode ? "Kid mode is on." : "Kid mode is off." });
    onChanged(Boolean(result.kidMode));
  };
  const pinInput = (value: string, set: (value: string) => void, label: string) => (
    <input type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={value} onChange={(event) => set(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder={label} aria-label={label} className={`${inputClass} kid-pin-input`} />
  );
  return (
    <>
      <p className="mb-4 text-[#c9c7c0]">{kidMode ? "Kid mode is on. 🧸" : "A safer Breadlet for young kids."}</p>
      <ul className="kid-mode-list mb-6">
        <li><b>Still on:</b> opening bags, collecting Breadlets, claims, events and the leaderboard.</li>
        <li><b>Turned off:</b> chat, trading, the Bazaar, friends, clans, reactions, coin flips, Explore and links to other websites.</li>
        <li>Other players can't send kid accounts trades or friend requests.</li>
      </ul>
      <h3 className="text-2xl font-black text-white">{kidMode ? "Turn off kid mode" : "Turn on kid mode"}</h3>
      <p className="mb-2 text-sm text-[#c9c7c0]">{kidMode ? "Grown-ups only: enter the PIN that was set when kid mode was turned on." : "Grown-ups: pick a 4-number PIN. You'll need it to turn kid mode off again."}</p>
      <div className="flex flex-wrap gap-2">
        {pinInput(pin, setPin, kidMode ? "PIN" : "New PIN")}
        {!kidMode && pinInput(confirm, setConfirm, "PIN again")}
        <button type="button" disabled={busy || pin.length !== 4 || (!kidMode && confirm.length !== 4)} onClick={() => void send()} className={saveClass}>{kidMode ? "Turn off" : "Turn on"}</button>
      </div>
      {note.message && <p role="status" className={`mt-2 text-sm font-bold ${note.ok ? "text-[#9be38f]" : "text-red-300"}`}>{note.message}</p>}
    </>
  );
}

export function SettingsTab({ username, onLogout, isGuest, onRenamed, kidMode = false, onKidModeChanged, blockedPlayers = [], onUnblock, birthday = null, onBirthdaySaved }: { username: string; onLogout: () => void; isGuest: boolean; onRenamed: () => void; kidMode?: boolean; onKidModeChanged?: (kidMode: boolean) => void; blockedPlayers?: { id: string; username: string }[]; onUnblock?: (player: { id: string; username: string }) => void; birthday?: string | null; onBirthdaySaved?: (birthday: string) => void }) {
  const { settings, update } = useSettings();
  const [section, setSection] = useState<(typeof sections)[number]>("Account");

  const renderRows = (rows: Row[]) => rows.map((row) => (
    <div key={row.key} className="mb-6">
      <h3 className="text-2xl font-black text-white">{row.title}</h3>
      <p className="mb-2 text-sm text-[#c9c7c0]">{row.description}</p>
      <button
        type="button"
        onClick={() => update({ [row.key]: !settings[row.key] } as Partial<Settings>)}
        className={`rounded-xl border px-4 py-2 text-sm font-black ${settings[row.key] ? "border-[#e9bd67] bg-[#27251F] text-[#e9bd67]" : "border-[#3c3a34] bg-[#13120F] text-white/70"}`}
      >
        {settings[row.key] ? "On — click to turn off" : "Off — click to turn on"}
      </button>
    </div>
  ));

  return (
    <div className="settings-workspace mx-auto grid w-full max-w-5xl gap-4 md:grid-cols-[14rem_minmax(0,1fr)]">
      <nav className="ui-panel rounded-2xl bg-[#13120F] p-3" aria-label="Settings sections">
        {sections.filter((name) => (kidMode ? name !== "Chat" && name !== "Trading & Social" : true) && (name !== "Kid mode" || !isGuest)).map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setSection(name)}
            className={`mb-1 block w-full rounded-xl px-4 py-3 text-left font-black ${section === name ? "bg-[#27251F] text-[#e9bd67]" : "text-white/80 hover:bg-[#1b1a17]"}`}
          >
            {name}
          </button>
        ))}
      </nav>
      <section className="ui-panel rounded-2xl bg-[#13120F] p-6 text-white">
        <h2 className="page-sign mb-5 text-4xl font-black">{section}</h2>
        {section === "Account" && (
          <>
            <p className="mb-5 text-[#c9c7c0]">Who you are in Breadlet.</p>
            <p className="text-xs text-[#c9c7c0]">Username</p>
            <p className="mb-6 text-xl font-black">{username}</p>
            {!isGuest && <AccountForms username={username} onRenamed={onRenamed} />}
            {!isGuest && <BirthdaySetting birthday={birthday} onSaved={(value) => onBirthdaySaved?.(value)} />}
          </>
        )}
        {section === "Kid mode" && !isGuest && <KidModeSection kidMode={kidMode} onChanged={(value) => onKidModeChanged?.(value)} />}
        {section === "Layout" && (
          <>
            <p className="mb-4 text-[#c9c7c0]">Try a different way to get around Breadlet. It only changes this device, and you can switch back any time.</p>
            <div className="layout-options">
              {NAV_LAYOUTS.map((layout) => (
                <button key={layout.id} type="button" onClick={() => update({ navLayout: layout.id })} aria-pressed={settings.navLayout === layout.id} className="layout-option">
                  <span className={`layout-preview layout-preview-${layout.id}`} aria-hidden="true"><i /><i /><i /><i /></span>
                  <span className="layout-option-text"><b>{layout.title}{settings.navLayout === layout.id ? " ✓" : ""}</b><small>{layout.description}</small></span>
                </button>
              ))}
            </div>
            <h3 className="mb-2 mt-7 text-lg font-black">Bazaar style</h3>
            <p className="mb-4 text-[#c9c7c0]">How the Bazaar shows what&apos;s for sale.</p>
            <div className="layout-options">
              {([
                { id: "notices", title: "Paper notices (default)", description: "A pinned paper notice for every Breadlet. Hover one to see its name and price." },
                { id: "tags", title: "Price tags", description: "Small dark tags with the Breadlet, its name and price, easy to scan." },
                { id: "booths", title: "Market booths", description: "The old look: a booth for every Breadlet, like a street market." },
              ] as const).map((style) => (
                <button key={style.id} type="button" onClick={() => update({ bazaarStyle: style.id })} aria-pressed={settings.bazaarStyle === style.id} className="layout-option">
                  <span className={`layout-preview bazaar-style-preview bazaar-style-${style.id}`} aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
                  <span className="layout-option-text"><b>{style.title}{settings.bazaarStyle === style.id ? " ✓" : ""}</b><small>{style.description}</small></span>
                </button>
              ))}
            </div>
          </>
        )}
        {section === "Beta" && (
          <>
            <p className="mb-5 text-[#c9c7c0]">Try things that aren&apos;t finished yet. They only change this device.</p>
            {renderRows([
              { key: "plantGrowthAnimations", title: "Plant growth animations", description: "Every crop in the Garden grows its own way: carrots push up out of the soil, pumpkins swell on a vine, avocados swing from a little tree, ghost peppers fade in and float." },
              { key: "multiOpenBeta", title: "Open lots of bags at once", description: "Pick how many bags to open (up to 25). They line up on one screen and you tap each one to open it, or open them all at once." },
            ])}
          </>
        )}
        {section === "Chat" && renderRows(chatRows)}
        {section === "Trading & Social" && (
          <>
            {renderRows(socialRows)}
            {!isGuest && (
              <div className="mb-6">
                <h3 className="text-2xl font-black text-white">Blocked players</h3>
                <p className="mb-2 text-sm text-[#c9c7c0]">You won&apos;t see their chat messages, and you can&apos;t friend, trade, visit gardens or give crops to each other. Block someone from their profile.</p>
                {blockedPlayers.length === 0
                  ? <p className="text-sm font-bold text-white/60">You haven&apos;t blocked anyone.</p>
                  : blockedPlayers.map((blocked) => (
                    <div key={blocked.id} className="mb-2 flex max-w-sm items-center gap-3 rounded-xl border border-[#3c3a34] bg-[#27251F] px-4 py-2">
                      <span className="min-w-0 flex-1 truncate font-black">{blocked.username}</span>
                      <button type="button" onClick={() => onUnblock?.(blocked)} className={saveClass}>Unblock</button>
                    </div>
                  ))}
              </div>
            )}
          </>
        )}
        {section === "Account Management" && (
          <>
            <p className="mb-5 text-[#c9c7c0]">Manage your session on this device.</p>
            <button type="button" onClick={onLogout} className="rounded-xl border border-red-400/50 bg-[#27251F] px-4 py-2 font-black text-red-200">{isGuest ? "End guest session" : "Log out"}</button>
          </>
        )}
      </section>
    </div>
  );
}

// Birthday for the Birthday badge: month and day, set once.
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function BirthdaySetting({ birthday, onSaved }: { birthday: string | null; onSaved: (birthday: string) => void }) {
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (birthday) {
    const [m, d] = birthday.split("-").map(Number);
    return (
      <div className="mb-6 mt-6">
        <p className="text-xs text-[#c9c7c0]">Birthday</p>
        <p className="text-xl font-black">🎂 {MONTH_NAMES[m - 1]} {d}</p>
        <p className="text-sm text-[#c9c7c0]">You get the Birthday badge on this day.</p>
      </div>
    );
  }
  const days = month ? [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(month) - 1] : 31;
  const save = async () => {
    if (!month || !day) return setMessage("Pick a month and a day.");
    if (!window.confirm(`Set your birthday to ${MONTH_NAMES[Number(month) - 1]} ${Number(day)}? You can only set it once.`)) return;
    setBusy(true);
    const value = `${month}-${day}`;
    const response = await fetch("/api/player/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ birthday: value }) }).catch(() => null);
    const data = await response?.json().catch(() => null);
    setBusy(false);
    if (!response?.ok) return setMessage(data?.error || "Could not save your birthday.");
    onSaved(value);
  };
  return (
    <div className="mb-6 mt-6">
      <p className="mb-1 text-lg font-black">🎂 Birthday</p>
      <p className="mb-3 text-sm text-[#c9c7c0]">Set your birthday (no year) to get the Birthday badge on that day. You can only set it once.</p>
      <div className="birthday-picker">
        <div>
          <select value={month} onChange={(event) => { setMonth(event.target.value); if (day && Number(day) > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(event.target.value) - 1]) setDay(""); }} aria-label="Birthday month">
            <option value="">Month</option>
            {MONTH_NAMES.map((name, index) => <option key={name} value={String(index + 1).padStart(2, "0")}>{name}</option>)}
          </select>
          <select value={day} onChange={(event) => setDay(event.target.value)} aria-label="Birthday day">
            <option value="">Day</option>
            {Array.from({ length: days }, (_, index) => String(index + 1).padStart(2, "0")).map((number) => <option key={number} value={number}>{Number(number)}</option>)}
          </select>
        </div>
      </div>
      <button type="button" disabled={busy} onClick={() => void save()} className="dark-action-button mt-3 px-5 py-2">{busy ? "Saving…" : "Save birthday"}</button>
      {message && <p className="mt-2 text-sm text-[#ffb3a0]" role="alert">{message}</p>}
    </div>
  );
}
