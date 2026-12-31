"use client";

import { useCallback, useEffect, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { shrinkImage } from "../../lib/shrink-image";
import { APPLICATION_IMAGE_MAX, APPLICATION_IMAGES, OPEN_POSITIONS } from "../../lib/applications";

// Account > Applications: apply for a position (Artist for now) with a message, your Discord
// username and pictures of past artwork. It goes to the owner, who sees every application here.

type Mine = { id: string; position: string; status: string; createdAt: string };
type Received = Mine & { username: string; discord: string; message: string; images: string[] };
type State = { ready: boolean; owner: boolean; mine: Mine[]; received: Received[] };

const STATUS_TEXT: Record<string, string> = { pending: "Waiting for the owner", accepted: "Accepted", declined: "Declined" };
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export function ApplicationsTab({ isGuest }: { isGuest: boolean }) {
  const [state, setState] = useState<State | null>(null);
  const [position, setPosition] = useState<string>(OPEN_POSITIONS[0].id);
  const [discord, setDiscord] = useState("");
  const [message, setMessage] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await fetch("/api/applications", { cache: "no-store" }).catch(() => null);
    const data = await response?.json().catch(() => null);
    if (response?.ok && data) setState(data);
  }, []);
  useEffect(() => { if (!isGuest) void load(); }, [isGuest, load]);

  const addImages = async (files: FileList | null) => {
    if (!files?.length) return;
    setError("");
    const room = APPLICATION_IMAGES - images.length;
    const picked = Array.from(files).slice(0, room);
    if (files.length > room) setError(`You can add up to ${APPLICATION_IMAGES} pictures.`);
    const added: string[] = [];
    for (const file of picked) {
      try { added.push(await shrinkImage(file, { maxLength: APPLICATION_IMAGE_MAX, maxSide: 1400 })); }
      catch (problem) { setError(problem instanceof Error ? problem.message : "Could not read that image."); }
    }
    setImages((current) => [...current, ...added].slice(0, APPLICATION_IMAGES));
  };

  const submit = async () => {
    if (busy) return;
    setError("");
    setBusy(true);
    const response = await fetch("/api/applications", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "apply", position, discord, message, images }),
    }).catch(() => null);
    const result = await response?.json().catch(() => null);
    setBusy(false);
    if (!response?.ok) { setError(result?.error || "Could not send your application. Try again."); return; }
    setSent(true);
    setMessage(""); setImages([]);
    void load();
  };

  const setStatus = async (id: string, status: "accepted" | "declined") => {
    const response = await fetch("/api/applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "status", id, status }) }).catch(() => null);
    if (response?.ok) void load();
  };

  const waiting = state?.mine.some((item) => item.status === "pending");
  const chosen = OPEN_POSITIONS.find((item) => item.id === position) || OPEN_POSITIONS[0];
  return (
    <div className="resources-workspace refer-page apply-page mx-auto w-full max-w-3xl">
      <p className="resources-eyebrow text-xs font-black uppercase tracking-[0.25em]">Account / Applications</p>
      <h1 className="page-sign mt-2 text-4xl font-black">Applications</h1>

      {state?.owner && (
        <section className="refer-card apply-received">
          <p className="refer-label">Applications sent to you ({state.received.length})</p>
          {!state.received.length ? <p className="refer-note">Nobody has applied yet.</p> : state.received.map((item) => (
            <article key={item.id} className={`apply-entry is-${item.status}`}>
              <header>
                <b>{item.username}</b>
                <span className="apply-chip">{item.position}</span>
                <span className={`apply-status is-${item.status}`}>{STATUS_TEXT[item.status] || item.status}</span>
                <small>{day(item.createdAt)}</small>
              </header>
              <p className="apply-discord">Discord: <b>{item.discord}</b></p>
              <p className="apply-message">{item.message}</p>
              <div className="apply-thumbs">
                {item.images.map((image, index) => (
                  <button key={index} type="button" onClick={() => setZoom(image)} aria-label={`Open picture ${index + 1}`}><img src={image} alt="" /></button>
                ))}
              </div>
              {item.status === "pending" && (
                <div className="refer-buttons">
                  <button type="button" className="apply-accept" onClick={() => void setStatus(item.id, "accepted")}>Accept</button>
                  <button type="button" className="apply-decline" onClick={() => void setStatus(item.id, "declined")}>Decline</button>
                </div>
              )}
            </article>
          ))}
        </section>
      )}

      <section className="refer-card">
        <p className="refer-label">Open positions</p>
        <div className="apply-positions">
          {OPEN_POSITIONS.map((item) => (
            <button key={item.id} type="button" className={`apply-position${position === item.id ? " is-picked" : ""}`} onClick={() => setPosition(item.id)}>
              <b>{item.name}</b><small>{item.blurb}</small>
            </button>
          ))}
        </div>
        <p className="apply-more">More positions open in the future!</p>
      </section>

      {isGuest ? (
        <section className="refer-card"><p className="refer-note">Log in to apply.</p></section>
      ) : state && !state.ready ? (
        <section className="refer-card"><p className="refer-note">Applications are still being set up. Check back soon!</p></section>
      ) : sent || waiting ? (
        <section className="refer-card apply-done">
          <h2>{sent ? "Application sent!" : "Your application is waiting"}</h2>
          <p className="refer-note">The owner will look at it and contact you on Discord if you get the position. You'll get a message in your Inbox either way.</p>
        </section>
      ) : (
        <section className="refer-card apply-form">
          <p className="refer-label">Apply for {chosen.name}</p>
          <label className="apply-field">
            <span>Discord username</span>
            <input value={discord} onChange={(event) => setDiscord(event.target.value)} maxLength={33} placeholder="yourname" autoComplete="off" />
          </label>
          <label className="apply-field">
            <span>Message</span>
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={1500} rows={5} placeholder="Tell the owner about yourself, your art style and why you want to help." />
            <small>{message.trim().length} / 1500 (at least 20)</small>
          </label>
          <div className="apply-field">
            <span>Past artwork ({images.length} / {APPLICATION_IMAGES})</span>
            <div className="apply-thumbs">
              {images.map((image, index) => (
                <div key={index} className="apply-thumb">
                  <img src={image} alt={`Artwork ${index + 1}`} />
                  <button type="button" aria-label="Remove picture" onClick={() => setImages((current) => current.filter((_, at) => at !== index))}><X size={14} /></button>
                </div>
              ))}
              {images.length < APPLICATION_IMAGES && (
                <label className="apply-add">
                  <ImagePlus size={22} />
                  <span>Add pictures</span>
                  <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden onChange={(event) => { void addImages(event.target.files); event.target.value = ""; }} />
                </label>
              )}
            </div>
          </div>
          {error && <p className="refer-error" role="alert">{error}</p>}
          <button type="button" className="apply-send" disabled={busy || !discord.trim() || message.trim().length < 20 || !images.length} onClick={() => void submit()}>
            {busy ? "Sending…" : "Send application"}
          </button>
        </section>
      )}

      {!!state?.mine.length && (
        <section className="refer-card">
          <p className="refer-label">Your applications</p>
          {state.mine.map((item) => (
            <p key={item.id} className="apply-mine"><b>{item.position}</b><span className={`apply-status is-${item.status}`}>{STATUS_TEXT[item.status] || item.status}</span><small>{day(item.createdAt)}</small></p>
          ))}
        </section>
      )}

      {zoom && (
        <button type="button" className="apply-zoom" onClick={() => setZoom(null)} aria-label="Close picture"><img src={zoom} alt="" /></button>
      )}
    </div>
  );
}
