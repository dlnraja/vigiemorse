import { Link } from "react-router-dom";
import { PinPad } from "../components/ui";
import { smsHref, trustedSmsBody } from "../shared/sms";
import { appOrigin } from "../lib/format";
import { useVigie } from "../state";
import { useState } from "react";

export function AlertPage() {
  const { alert, discreet, closeWithPin, escalate, sendTestClip, refresh } = useVigie();
  const [message, setMessage] = useState("");
  if (!alert || discreet) {
    return (
      <main className="page">
        <h2>Rien à signaler</h2>
        <p className="lede">Aucune alerte affichée.</p>
        <Link className="btn-ghost" to="/">Retour</Link>
      </main>
    );
  }
  const last = alert.positions.at(-1);
  const url = `${appOrigin()}/watch/${alert.code}`;
  const body = trustedSmsBody({ name: alert.displayName, url, lat: last?.lat, lng: last?.lng });
  return (
    <main className="page">
      <p className="kicker">Alerte {alert.code}</p>
      <h2>{alert.apparentStatus === "closed" ? "Alerte close" : "En cours"}</h2>
      <Link className="btn-brass" to={`/watch/${alert.code}`}>Page de surveillance</Link>
      <div className="stack">
        {alert.smsLog.map((entry) => (
          <article key={entry.id} className="card">
            <strong>{entry.channel === "community" ? "Périmètre" : `SMS simulé · ${entry.toName}`}</strong>
            <p>{entry.body}</p>
            {entry.toPhone && <a href={smsHref(entry.toPhone, entry.body)}>Ouvrir l'app SMS</a>}
          </article>
        ))}
        <a className="btn-ghost" href={smsHref("", body)}>SMS de secours prérempli</a>
        <button type="button" className="btn-ghost" onClick={() => void sendTestClip().then(() => setMessage("Extrait de test ajouté au coffre."))}>Envoyer un extrait de test</button>
        {!alert.community && <button type="button" className="btn-danger" onClick={() => void escalate().then(() => refresh())}>Escalader vers le périmètre</button>}
        {message && <p>{message}</p>}
        <section className="card">
          <h2>Clôturer</h2>
          <PinPad onSubmit={(pin) => void closeWithPin(pin).then((screen) => setMessage(screen === "closed" ? "Alerte clôturée." : screen === "decoy" ? "Alerte annulée." : "PIN incorrect."))} />
        </section>
      </div>
    </main>
  );
}
