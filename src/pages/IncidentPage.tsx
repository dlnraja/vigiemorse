import { appOrigin } from "../lib/format";
import { incidentCard } from "../shared/incident";
import { smsHref } from "../shared/sms";
import { readSeal, useVigie } from "../state";

export function IncidentPage() {
  const { alert, here } = useVigie();
  if (!alert) {
    return (
      <main className="page" data-testid="incident-screen">
        <h2>Carte d'incident</h2>
        <p className="lede">Elle se remplit dès qu'une alerte existe.</p>
      </main>
    );
  }
  const last = alert.positions.at(-1) ?? here;
  const key = readSeal(alert.code);
  const url = `${appOrigin()}/watch/${alert.code}${key ? `#k=${encodeURIComponent(key)}` : ""}`;
  const card = incidentCard({
    name: alert.displayName,
    phone: alert.phone,
    note: alert.note,
    code: alert.code,
    url,
    startedAt: alert.createdAt,
    role: alert.role,
    lat: last.lat,
    lng: last.lng,
    accuracy: last.accuracy,
  });
  return (
    <main className="page" data-testid="incident-screen">
      <p className="kicker">Pour les secours</p>
      <h2>{card.title}</h2>
      <pre className="card" style={{ whiteSpace: "pre-wrap" }}>{card.body}</pre>
      <a className="btn-danger" href={smsHref("114", card.sms114)}>Envoyer au 114</a>
      <button type="button" className="btn-ghost" onClick={() => void navigator.clipboard?.writeText(card.body)}>Copier la carte</button>
    </main>
  );
}
