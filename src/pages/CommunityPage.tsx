import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapView, type MapPoint } from "../components/MapView";
import { formatDistance } from "../lib/format";
import type { CommunityView } from "../lib/backend";
import { KIND_LABEL, type SafePlace } from "../shared/demoData";
import { useVigie } from "../state";

export function CommunityPage({ placesFirst = false }: { placesFirst?: boolean }) {
  const { backend, here, alert, usingDemoPosition, settings, updateSettings } = useVigie();
  const [view, setView] = useState<CommunityView | null>(null);
  const [tab, setTab] = useState<"refuges" | "aidants">(placesFirst ? "refuges" : "refuges");
  const [form, setForm] = useState({ name: "", kind: "commerce" as SafePlace["kind"], address: "", details: "" });

  useEffect(() => {
    if (!backend) return;
    void backend.community(here.lat, here.lng).then(setView);
  }, [backend, here.lat, here.lng, alert?.community]);

  const nearbyAlarm = (view?.alerts ?? []).find((item) => item.community && item.code !== alert?.code);
  useEffect(() => {
    if (!nearbyAlarm || !settings.helpAlarm) return;
    const key = `vigie-alarm-${nearbyAlarm.code}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    const context = new AudioContext();
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain).connect(context.destination);
    osc.start();
    window.setTimeout(() => {
      osc.stop();
      void context.close();
    }, 1200);
    if (Notification.permission === "granted") {
      new Notification("Alerte à proximité", { body: `${nearbyAlarm.displayName} a besoin d'aide. N'intervenez pas seul·e.` });
    }
  }, [nearbyAlarm, settings.helpAlarm]);

  const points: MapPoint[] = [
    { id: "me", ...here, color: "#e4b15a", label: "Vous" },
    ...(alert?.positions.at(-1) ? [{ id: "alert", ...alert.positions.at(-1)!, color: "#ff5a45", label: alert?.code ?? "Alerte" }] : []),
    ...(view?.helpers.slice(0, 12).map((item) => ({ id: item.item.id, lat: item.item.lat, lng: item.item.lng, color: "#3dce8e", label: item.item.name })) ?? []),
    ...(view?.places.slice(0, 12).map((item) => ({ id: item.item.id, lat: item.item.lat, lng: item.item.lng, color: "#f0a3bb", label: item.item.name })) ?? []),
  ];

  return (
    <main className="page" data-testid="community-screen">
      <p className="kicker">Entraide</p>
      <h2>{placesFirst ? "Lieux sûrs" : "Périmètre"}</h2>
      <p className="lede">
        {view ? `${view.helpers.length} aidants vérifiés · rayon informatif ${formatDistance(view.radiusKm)} · aucun plafond de distance.` : "Calcul des distances…"}
        {usingDemoPosition ? " Position de démonstration." : ""}
      </p>
      <div className="legend">
        <span className="pill pill-live"><i className="swatch" style={{ background: "#ff5a45" }} /> Alerte</span>
        <span className="pill pill-ok"><i className="swatch" style={{ background: "#3dce8e" }} /> Aidant</span>
        <span className="pill pill-rose"><i className="swatch" style={{ background: "#f0a3bb" }} /> Lieu sûr</span>
      </div>
      {nearbyAlarm && (
        <section className="card">
          <strong>Alerte à proximité · {nearbyAlarm.code}</strong>
          <p className="lede">Alarme locale. Appelez {nearbyAlarm.displayName} par son prénom et ne partez pas seul·e.</p>
          <a className="btn-danger" href={`tel:${nearbyAlarm.phone || "17"}`}>Appeler</a>
          <Link className="btn-ghost" to={`/watch/${nearbyAlarm.code}`}>Ouvrir le chat</Link>
        </section>
      )}
      <MapView center={here} points={points} trace={alert?.positions ?? []} />
      <div className="row" style={{ margin: "0.8rem 0" }}>
        <button type="button" className={tab === "refuges" ? "btn-brass btn-tiny" : "btn-ghost btn-tiny"} onClick={() => setTab("refuges")}>Refuges</button>
        <button type="button" className={tab === "aidants" ? "btn-brass btn-tiny" : "btn-ghost btn-tiny"} onClick={() => setTab("aidants")}>Aidants</button>
        <button type="button" className="btn-ghost btn-tiny" onClick={() => updateSettings({ city: settings.city === "paris" ? "montpellier" : "paris" })}>
          Démo {settings.city === "paris" ? "Montpellier" : "Paris"}
        </button>
      </div>
      {tab === "refuges" && view?.places.map((place) => (
        <article key={place.item.id} className="list-item">
          <div className="spread">
            <strong>{place.item.name}</strong>
            <span>{formatDistance(place.distanceKm)}</span>
          </div>
          <p className="lede" style={{ margin: "0.2rem 0" }}>{KIND_LABEL[place.item.kind]} · {place.item.city} · {place.item.hours}</p>
          <p style={{ margin: 0 }}>{place.item.address}</p>
          <p className="lede">{place.item.details}</p>
          <a className="btn-ghost btn-tiny" href={`https://www.openstreetmap.org/directions?from=${here.lat},${here.lng}&to=${place.item.lat},${place.item.lng}`} target="_blank" rel="noreferrer">Itinéraire</a>
        </article>
      ))}
      {tab === "aidants" && view?.helpers.map((helper) => (
        <article key={helper.item.id} className="list-item">
          <div className="spread"><strong>{helper.item.name}</strong><span>{formatDistance(helper.distanceKm)}</span></div>
          <p className="lede" style={{ margin: 0 }}>{helper.item.city} · {helper.item.note}. Ne jamais intervenir seul·e.</p>
        </article>
      ))}
      <section className="card">
        <h2>Je propose un lieu sûr</h2>
        <label className="field"><span>Nom</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label className="field">
          <span>Type</span>
          <select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value as SafePlace["kind"] })}>
            <option value="commerce">Commerce</option>
            <option value="association">Association</option>
            <option value="particulier">Particulier</option>
          </select>
        </label>
        <label className="field"><span>Adresse</span><input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label>
        <label className="field"><span>Infos pratiques</span><textarea value={form.details} onChange={(event) => setForm({ ...form, details: event.target.value })} /></label>
        <button
          type="button"
          className="btn-brass"
          onClick={() => void backend?.proposePlace({ ...form, city: settings.city === "paris" ? "Paris" : "Montpellier", hours: "À confirmer", lat: here.lat, lng: here.lng }).then(() => setForm({ name: "", kind: "commerce", address: "", details: "" }))}
        >
          Envoyer la proposition
        </button>
        <p className="lede">Elle reste en attente tant qu'elle n'est pas vérifiée. <Link to="/verifier">Ouvrir la modération de démonstration</Link></p>
      </section>
    </main>
  );
}
