import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { MapView } from "../components/MapView";
import { appOrigin, formatClock, formatDistance } from "../lib/format";
import { base64ToBytes } from "../lib/wav";
import { importSealKey, isSealed, openBytes } from "../shared/e2e";
import { readSeal } from "../state";
import { sms114Body, smsHref, trustedSmsBody } from "../shared/sms";
import { HELPER_REMINDER } from "../shared/demoData";
import type { PublicAlert } from "../shared/alertModel";
import { useVigie } from "../state";

export function WatchPage() {
  const { code = "" } = useParams();
  const { backend, here } = useVigie();
  const [alert, setAlert] = useState<PublicAlert | null>(null);
  const [missing, setMissing] = useState(false);
  const [connected, setConnected] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [name, setName] = useState("Marie");
  const [text, setText] = useState("");

  useEffect(() => {
    if (!backend || !code) return;
    let stop = false;
    void backend.getAlert(code).then((found) => {
      if (stop) return;
      setAlert(found);
      setMissing(!found);
    });
    const unsubscribe = backend.subscribe(
      code,
      (next) => {
        setConnected(true);
        setAlert(next);
        setMissing(false);
      },
      (audio) => {
        setAudioOn(true);
        window.setTimeout(() => setAudioOn(false), 4000);
        if (!audio.base64) return;
        void (async () => {
        let wav = base64ToBytes(audio.base64);
        const keyRaw = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("k") || readSeal(code);
        if (isSealed(wav) && keyRaw) {
          const opened = await openBytes(await importSealKey(keyRaw), wav);
          if (opened) wav = opened;
        }
        const blob = new Blob([wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength) as ArrayBuffer], { type: "audio/wav" });
        const url = URL.createObjectURL(blob);
        const player = new Audio(url);
        void player.play().catch(() => undefined);
        player.onended = () => URL.revokeObjectURL(url);
        })();
      },
    );
    setConnected(backend.mode === "local");
    return () => {
      stop = true;
      unsubscribe();
    };
  }, [backend, code]);

  if (!alert) {
    return (
      <main className="page" data-testid="watch-screen">
        <p className="kicker">Surveillance</p>
        <h2>{missing ? "Lien inactif" : "Connexion…"}</h2>
        <p className="lede">{missing ? "Cette alerte n'est pas sur ce serveur, ou le mode autonome ne partage le suivi qu'entre les onglets du même appareil." : "Ouverture du suivi en direct."}</p>
      </main>
    );
  }

  const last = alert.positions.at(-1);
  const audioLive = audioOn || Boolean(alert.lastAudioAt && Date.now() - Date.parse(alert.lastAudioAt) < 60_000);
  const point = last ?? here;
  const url = `${appOrigin()}/watch/${alert.code}`;
  const sms = trustedSmsBody({ name: alert.displayName, url, lat: point.lat, lng: point.lng });
  const urgent = sms114Body({ name: alert.displayName, url, lat: point.lat, lng: point.lng });

  return (
    <main className="page" data-testid="watch-screen">
      <div className="spread">
        <div>
          <p className="kicker">Surveillance d'urgence</p>
          <h2 style={{ margin: 0 }}>{alert.code}</h2>
        </div>
        <div className="row">
          <span className={connected ? "pill pill-ok" : "pill"}>{connected ? "Connecté" : "En liaison"}</span>
          <span className={audioLive ? "pill pill-live" : "pill"}>{audioLive ? "ACTIF" : "Audio"}</span>
        </div>
      </div>
      {alert.duress && <p className="card">Suivi silencieux. L'écran de la personne peut afficher une fausse annulation.</p>}
      <MapView
        center={point}
        trace={alert.positions}
        points={[{ id: "victim", ...point, color: "#ff5a45", label: alert.displayName }]}
        height={210}
      />
      <div className="grid-2" style={{ marginTop: "0.7rem" }}>
        <article className="card"><span className="kicker">Session</span><p>{formatClock(alert.createdAt)}</p></article>
        <article className="card"><span className="kicker">Position</span><p>{last ? formatClock(last.timestamp) : "—"}</p></article>
      </div>
      <p className="lede">Session démarrée {formatClock(alert.createdAt)} · dernière position {last ? formatClock(last.timestamp) : "—"} · dernier audio {alert.lastAudioAt ? formatClock(alert.lastAudioAt) : "en attente"}</p>
      <article className="card" data-testid="rescue-card">
        <div className="spread">
          <strong>{alert.displayName}</strong>
          <span className="pill">{alert.role === "witness" ? "Témoin" : "Personne"}</span>
        </div>
        <p className="lede">{alert.note}</p>
        <p className="hash">{point.lat.toFixed(5)}, {point.lng.toFixed(5)} · ±{Math.round(point.accuracy)} m</p>
        <div className="grid-2">
          {["17", "112", "15", "18"].map((number) => (
            <a key={number} className="btn-danger btn-tiny" href={`tel:${number}`}>Appeler le {number}</a>
          ))}
        </div>
        <a className="btn-ghost" style={{ marginTop: "0.5rem" }} href={smsHref("114", urgent)}>SMS 114 prérempli</a>
        <a className="btn-ghost" style={{ marginTop: "0.5rem" }} href={smsHref(alert.phone, sms)}>Écrire à {alert.displayName}</a>
      </article>
      <article className="card">
        <h2>Prise en charge</h2>
        <p className="lede">{HELPER_REMINDER}</p>
        {alert.acks.length > 0 && <p>Dernier acquittement : {alert.acks.at(-1)?.name}</p>}
        <label className="field"><span>Votre prénom</span><input value={name} onChange={(event) => setName(event.target.value)} /></label>
        <button type="button" className="btn-safe" onClick={() => void backend?.ack(alert.code, name, true).then((next) => next && setAlert(next))}>J'ai pris en charge l'alerte</button>
        {alert.community && <p className="lede">{alert.targeted.length} aidants · rayon informatif {formatDistance(alert.radiusKm)}</p>}
        <div className="list-item">
          {alert.chats.slice(-3).map((chat) => <p key={chat.id}><strong>{chat.author}.</strong> {chat.text}</p>)}
        </div>
        <div className="row">
          <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Message à l'incident" />
          <button type="button" className="btn-ghost btn-tiny" onClick={() => { void backend?.chat(alert.code, name, "trusted", text).then((next) => next && setAlert(next)); setText(""); }}>Envoyer</button>
        </div>
      </article>
      <details className="card">
        <summary>Journal SMS simulé</summary>
        {alert.smsLog.map((entry) => (
          <p key={entry.id} className="list-item"><strong>{entry.toName}</strong> · {entry.toPhone || "périmètre"}<br />{entry.body}</p>
        ))}
        <button type="button" className="btn-ghost" onClick={() => void navigator.share?.({ title: "VigieMorse", text: sms, url }).catch(() => navigator.clipboard?.writeText(sms))}>Partager le lien</button>
      </details>
    </main>
  );
}
