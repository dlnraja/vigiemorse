import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { CommunityView } from "../lib/backend";
import { appOrigin, formatDistance } from "../lib/format";
import { useVigie } from "../state";

export function AccompanimentPage() {
  const { backend, here, sendAlert, alert } = useVigie();
  const [view, setView] = useState<CommunityView | null>(null);
  const [helper, setHelper] = useState("");
  useEffect(() => {
    if (!backend) return;
    void backend.community(here.lat, here.lng).then((next) => {
      setView(next);
      setHelper((current) => current || next.helpers[0]?.item.name || "");
    });
  }, [backend, here.lat, here.lng]);
  const share = alert?.trigger === "accompagnement" ? alert : null;
  return (
    <main className="page" data-testid="accompagnement-screen">
      <p className="kicker">Sans sirène</p>
      <h2>Accompagnement</h2>
      <p className="lede">Un membre proche suit le trajet en direct, sans alerte d'urgence ni escalade. L'alarme et le périmètre restent éteints.</p>
      <label className="field">
        <span>Personne qui accompagne</span>
        <select value={helper} onChange={(event) => setHelper(event.target.value)}>
          {(view?.helpers ?? []).slice(0, 8).map((item) => (
            <option key={item.item.id} value={item.item.name}>{item.item.name} · {formatDistance(item.distanceKm)}</option>
          ))}
        </select>
      </label>
      <button type="button" className="btn-brass" onClick={() => void sendAlert({ trigger: "accompagnement", role: "victim" })}>
        Partager le trajet avec {helper || "un aidant"}
      </button>
      {share && (
        <section className="card">
          <p>Suivi calme {share.code}. Aucun SMS d'urgence n'est parti.</p>
          <Link className="btn-ghost" to={`/watch/${share.code}`}>Ouvrir le suivi</Link>
          <p className="lede">{appOrigin()}/watch/{share.code}</p>
        </section>
      )}
    </main>
  );
}
