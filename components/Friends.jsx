"use client";
import { useCallback, useEffect, useState } from "react";
import { labels, match } from "../lib/social";
import { friendsCall } from "../lib/store";
import { Portrait } from "./Buddy";

/* Echte Freunde für angemeldete Nutzer. Gäste sehen die Demo in Social.jsx. */

const OFFLINE = "Der Server ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.";

/* Lädt den Freunde-Stand vom Server. live = alle 15 Sekunden neu, solange der Bildschirm offen ist. */
export function useFriends(account, screen) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    if (!account) return;
    try {
      const r = await friendsCall("overview");
      if (!r) return setError("Bitte melde dich neu an.");
      setData({ ...r, owner: account }); setError("");
    } catch (e) { console.warn(e); setError(OFFLINE); }
  }, [account]);
  useEffect(() => {
    reload();
    if (screen !== "community") return;
    const t = setInterval(reload, 15000);
    return () => clearInterval(t);
  }, [reload, screen]);

  /* Aktion ausführen, Fehlertext zurückgeben (oder null) und danach neu laden. */
  const run = async (name, args) => {
    try {
      const r = await friendsCall(name, args);
      await reload();
      return r?.ok === false ? r.error : r === false ? "Das hat nicht geklappt." : null;
    } catch (e) { console.warn(e); return OFFLINE; }
  };
  // Nach einem Kontowechsel nie die Daten des vorherigen Kontos zeigen.
  return { data: account && data?.owner === account ? data : null, error, run, reload };
}

const facts = (p) => [labels.GOAL[p.goal], labels.TIME[p.time], p.loc && (p.loc === "gym" ? "Studio" : "Zuhause")].filter(Boolean).join(" · ");

function Card({ p, answers, children }) {
  const m = answers ? match(p, answers) : null;
  return (
    <article className="card stack-sm">
      <div className="person-head static">
        <Portrait look={p.look} label={p.name} size={52} />
        <span className="grow"><b className="lg">{p.name}</b><span className="muted small block">Lv {p.level}{p.paused ? " · pausiert" : ""}</span><span className="muted small block">{facts(p)}</span></span>
        {m?.score > 0 && <span className="match"><b>{m.score}%</b><span className="small">passt</span></span>}
      </div>
      {children}
    </article>
  );
}

/* Sichtbarkeit und eigene UserID; steht im Freunde-Tab und im Profil. */
export function Visibility({ friends, toast }) {
  const { data, error, run } = friends;
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!data) return <p className="muted small">{error || "Wird geladen …"}</p>;
  const copy = async () => {
    try { await navigator.clipboard.writeText(data.code); toast("UserID kopiert."); }
    catch { toast("Kopieren geht hier nicht. Bitte schreib die UserID ab."); }
  };
  return (
    <div className="stack-sm">
      <label className="toggle">
        <input type="checkbox" checked={data.isPublic} disabled={busy} onChange={async (e) => { setBusy(true); const msg = await run("setPublic", { isPublic: e.target.checked }); setBusy(false); if (msg) toast(msg); }} />
        <span>Öffentliches Profil: andere dürfen mich als Gym Buddy finden<span className="muted small block">Sichtbar sind nur Profilname, Ziel, Trainingszeit, Trainingsort, dein Buddy-Aussehen und Level (und ob du pausierst).</span></span>
      </label>
      {show ? (<>
        <p className="userid" aria-label="Deine UserID">{data.code}</p>
        <p className="muted small">Wer diese UserID kennt, findet dich direkt und kann dir eine Anfrage senden, auch wenn dein Profil nicht öffentlich ist. Gib sie nur Leuten, die du kennst.</p>
        <div className="row2"><button className="btn secondary" onClick={() => setShow(false)}>Verbergen</button><button className="btn secondary" onClick={copy}>Kopieren</button></div>
      </>) : <button className="btn secondary" disabled={!data.code} onClick={() => setShow(true)}>Meine UserID anzeigen</button>}
    </div>
  );
}

export function RealCommunity({ app, friends }) {
  const { S, toast } = app;
  const { data, error, run, reload } = friends;
  const [tab, setTab] = useState("friends");
  const [code, setCode] = useState("");
  const [found, setFound] = useState(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null);

  const act = async (name, args, done) => {
    if (busy) return;
    setBusy(true);
    const msg = await run(name, args);
    setBusy(false);
    toast(msg || done);
    return !msg;
  };

  async function search(e) {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true); setNote(""); setFound(null);
    try {
      const r = await friendsCall("find", { code });
      if (!r) setNote("Keine Person mit dieser UserID gefunden.");
      else if (r.self) setNote("Das ist deine eigene UserID.");
      else setFound({ ...r, code });
    } catch (e2) { console.warn(e2); setNote(OFFLINE); }
    setBusy(false);
  }

  const has = (list, id) => data?.[list].some((p) => p.id === id);
  const actions = (p) => {
    if (has("friends", p.id)) return <p className="muted small">Ihr seid schon befreundet.</p>;
    if (has("incoming", p.id)) return (
      <div className="row2">
        <button className="btn secondary" disabled={busy} onClick={() => act("respond", { userId: p.id, accept: false }, "Anfrage abgelehnt.")}>Ablehnen</button>
        <button className="btn" disabled={busy} onClick={() => act("respond", { userId: p.id, accept: true }, `Du bist jetzt mit ${p.name} befreundet.`)}>Annehmen</button>
      </div>
    );
    if (has("outgoing", p.id)) return <button className="btn secondary" disabled={busy} onClick={() => act("remove", { userId: p.id }, "Anfrage zurückgezogen.")}>Anfrage zurückziehen</button>;
    return <button className="btn secondary" disabled={busy} onClick={() => act("request", { userId: p.id, ...(p.code ? { code: p.code } : {}) }, `Anfrage an ${p.name} gesendet.`)}>Anfrage senden</button>;
  };

  return (
    <div className="stack">
      <div><h1>Freunde</h1><p className="muted small">Trainiert zusammen, motiviert euch gegenseitig.</p></div>
      <div className="segmented" role="tablist">
        <button role="tab" aria-selected={tab === "friends"} onClick={() => setTab("friends")}>Meine Freunde{data?.friends.length ? ` (${data.friends.length})` : ""}</button>
        <button role="tab" aria-selected={tab === "find"} onClick={() => setTab("find")}>Gym Buddys finden</button>
      </div>
      {error && <p className="err" role="alert">{error} <button className="linkbtn inline" onClick={reload}>Erneut laden</button></p>}
      {!data && !error && <p className="muted small center-text">Wird geladen …</p>}

      {data && tab === "friends" && (<>
        {data.incoming.length > 0 && <h3>Anfragen an dich ({data.incoming.length})</h3>}
        {data.incoming.map((p) => <Card key={p.id} p={p}>{actions(p)}</Card>)}
        {data.friends.map((p) => (
          <Card key={p.id} p={p}>
            {removing === p.id ? (
              <div className="row2">
                <button className="btn secondary" onClick={() => setRemoving(null)}>Behalten</button>
                <button className="btn danger" disabled={busy} onClick={() => { setRemoving(null); act("remove", { userId: p.id }, `${p.name} ist nicht mehr in deinen Freunden.`); }}>Beenden</button>
              </div>
            ) : <button className="linkbtn small muted" onClick={() => setRemoving(p.id)}>Freundschaft beenden</button>}
          </Card>
        ))}
        {data.outgoing.length > 0 && <h3>Gesendete Anfragen</h3>}
        {data.outgoing.map((p) => <Card key={p.id} p={p}>{actions(p)}</Card>)}
        {!data.friends.length && !data.incoming.length && !data.outgoing.length && (
          <div className="empty">
            <b>Noch keine Freunde.</b>
            <p className="muted small">Such Gym Buddys oder gib eine UserID ein.</p>
            <button className="btn" onClick={() => setTab("find")}>Gym Buddys finden</button>
          </div>
        )}
      </>)}

      {data && tab === "find" && (<>
        <form className="stack-sm" onSubmit={search}>
          <label className="label" htmlFor="userid">Mit UserID finden</label>
          <div className="row2">
            <input id="userid" className="field" value={code} maxLength={12} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={(e) => { setCode(e.target.value); setNote(""); setFound(null); }} />
            <button className="btn secondary compact" type="submit" disabled={busy || !code.trim()}>Suchen</button>
          </div>
          {note && <p className="muted small" role="status">{note}</p>}
        </form>
        {found && <Card p={found} answers={S.answers}>{actions(found)}</Card>}

        <h3>Öffentliche Profile</h3>
        {data.discover.length
          ? [...data.discover].sort((a, b) => match(b, S.answers).score - match(a, S.answers).score).map((p) => <Card key={p.id} p={p} answers={S.answers}>{actions(p)}</Card>)
          : <div className="empty small">Gerade gibt es keine weiteren öffentlichen Profile.</div>}

        <section className="card"><Visibility friends={friends} toast={toast} /></section>
      </>)}
    </div>
  );
}
