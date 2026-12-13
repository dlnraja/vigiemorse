import { Link, useNavigate } from "react-router-dom";
import { HoldButton } from "../components/ui";
import { onboardingDone } from "./OnboardingPage";
import { CITIES } from "../shared/demoData";
import { useVigie } from "../state";

export function HomePage() {
  const navigate = useNavigate();
  const { settings, alert, discreet, mode, here, usingDemoPosition, beginCountdown, notice } = useVigie();
  const city = CITIES[settings.city].name;
  return (
    <main className="page" data-testid="home-screen">
      <p className="kicker">Sécurité personnelle</p>
      <h1>Un rythme.<br />Vos proches.<br />Sans un mot.</h1>
      <p className="lede">Tapez votre cadence près du téléphone. VigieMorse prévient vos proches, puis les aidants les plus proches, et conserve des preuves horodatées.</p>
      {!discreet && (
        <div className="demo-strip">
          <span className="pill">Démo · PIN 1234</span>
          <span className="pill">Contrainte 0000</span>
          <span className="pill">Rythme 2-3-4</span>
        </div>
      )}
      <section className="card">
        <div className="spread">
          <strong>{mode === "server" ? "Serveur local connecté" : "Mode autonome"}</strong>
          <span className="pill">{usingDemoPosition ? `Position démo · ${city}` : "GPS"}</span>
        </div>
        <p className="lede" style={{ marginBottom: 0 }}>{here.lat.toFixed(5)}, {here.lng.toFixed(5)}{here.accuracy >= 1 ? ` · ±${Math.round(here.accuracy)} m` : ""}</p>
      </section>
      {alert?.liveTracking && !discreet && (
        <section className="card">
          <div className="spread">
            <strong>Alerte {alert.code}</strong>
            <span className="pill pill-live">En cours</span>
          </div>
          <p className="lede">Proches prévenus dans l'ordre. Le lien de surveillance est prêt.</p>
          <Link className="btn-brass" to={`/watch/${alert.code}`}>Ouvrir la surveillance</Link>
        </section>
      )}
      <div className="stack">
        {!onboardingDone() && <Link className="btn-brass" to="/activer">Tout activer</Link>}
        <Link className="btn-ghost" to="/armer">{settings.armed ? "Déclenchement armé" : "Activer le déclenchement"}</Link>
        <div className="grid-2">
          <Link className="btn-ghost" to="/trajet">Trajet sécurisé</Link>
          <Link className="btn-ghost" to="/outils">Outils</Link>
        </div>
        <section className="card">
          <h2>Périmètre</h2>
          <p className="lede">Appui long de 2 secondes. Jusqu'à 50 aidants vérifiés, sans plafond de distance.</p>
          <div className="stack">
            <HoldButton label="Je suis en danger" onHold={() => beginCountdown({ trigger: "community", role: "victim" }, () => navigate("/alerte"))} />
            <HoldButton label="Je suis témoin" tone="brass" onHold={() => beginCountdown({ trigger: "community", role: "witness" }, () => navigate("/alerte"))} />
          </div>
        </section>
        {notice && !discreet && <p className="lede">{notice}</p>}
      </div>
    </main>
  );
}
