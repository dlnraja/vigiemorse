import { useRef, useState, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useVigie } from "../state";

export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="14" fill="#14211c" />
      <path d="M24 8l10 8v6H14v-6l10-8z" fill="#e4b15a" />
      <rect x="20" y="22" width="8" height="12" fill="#f3d7a1" />
      <circle cx="16" cy="40" r="2.2" fill="#e4b15a" />
      <circle cx="24" cy="40" r="2.2" fill="#ff5a45" />
      <circle cx="32" cy="40" r="2.2" fill="#e4b15a" />
    </svg>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { discreet, alert, settings } = useVigie();
  const live = Boolean(alert?.liveTracking && !discreet);
  return (
    <div className="app-shell">
      <header className="page" style={{ paddingBottom: 0 }}>
        <div className="spread">
          <div className="row">
            <Mark />
            <strong style={{ fontFamily: "var(--font-display)", fontSize: "1.25rem" }}>VigieMorse</strong>
          </div>
          {live ? <span className="pill pill-live"><i className="dot" /> Alerte</span> : settings.armed ? <span className="pill pill-ok"><i className="dot" /> Armé</span> : <span className="pill">Veille</span>}
        </div>
      </header>
      {children}
      <nav className="dock" aria-label="Navigation">
        <NavLink to="/" end><strong>⌂</strong>Accueil</NavLink>
        <NavLink to="/armer"><strong>◉</strong>Armer</NavLink>
        <NavLink to="/communaute"><strong>◎</strong>Carte</NavLink>
        <NavLink to="/preuves"><strong>{discreet ? "✎" : "▣"}</strong>{discreet ? "Notes" : "Preuves"}</NavLink>
        <NavLink to="/plus"><strong>⋯</strong>Plus</NavLink>
      </nav>
    </div>
  );
}

export function HoldButton({ label, onHold, tone = "danger" }: { label: string; onHold: () => void; tone?: "danger" | "brass" }) {
  const frame = useRef<number>(0);
  const [progress, setProgress] = useState(0);
  function start() {
    const t0 = performance.now();
    const tick = (now: number) => {
      const ratio = Math.min(1, (now - t0) / 2000);
      setProgress(ratio);
      if (ratio >= 1) {
        setProgress(0);
        onHold();
        return;
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(frame.current);
    setProgress(0);
  }
  return (
    <button type="button" className={`hold ${tone === "danger" ? "btn-danger" : "btn-brass"}`} onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}>
      {label}
      <span className="progress" style={{ width: `${progress * 100}%` }} />
    </button>
  );
}

export function PinPad({ onSubmit }: { onSubmit: (pin: string) => void }) {
  const [pin, setPin] = useState("");
  function press(digit: string) {
    const next = (pin + digit).slice(0, 4);
    setPin(next);
    if (next.length === 4) {
      onSubmit(next);
      setPin("");
    }
  }
  return (
    <div>
      <p aria-live="polite" style={{ letterSpacing: "0.4em", textAlign: "center", fontSize: "1.4rem" }}>{pin.padEnd(4, "·")}</p>
      <div className="pad">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "effacer", "0", "ok"].map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              if (key === "effacer") setPin((value) => value.slice(0, -1));
              else if (key === "ok" && pin.length === 4) onSubmit(pin);
              else if (key !== "ok") press(key);
            }}
          >
            {key === "effacer" ? "⌫" : key === "ok" ? "OK" : key}
          </button>
        ))}
      </div>
    </div>
  );
}

export function MorePage() {
  const navigate = useNavigate();
  const links = [
    ["/lieux", "Lieux sûrs", "Refuges du plus proche au plus loin"],
    ["/outils", "Outils d'urgence", "Alarme, message, faux appel, camouflage"],
    ["/trajet", "Trajet sécurisé", "Minuteur qui alerte si vous ne confirmez pas"],
    ["/rythme", "Rythme Morse", "Apprendre ou confirmer votre cadence"],
    ["/verifier", "Vérification", "Selfie, pièce d'identité, statuts"],
    ["/reglages", "Réglages", "Proches, PIN, sensibilité, escalade"],
    ["/profils", "Profils", "Nuit, isolé, adolescent, témoin"],
    ["/etalonner", "Étalonnage", "Bureau, poche ou sac, sans enregistrement"],
    ["/accompagnement", "Accompagnement", "Un proche suit le trajet sans alerte"],
    ["/relais", "Relais hors réseau", "Bluetooth, Wi-Fi Direct ou simulation"],
    ["/incident", "Carte d'incident", "Texte prêt pour le 114"],
    ["/canaux", "Canaux", "SMS, BLE, LoRa, Briar, en parallèle"],
    ["/balise", "Balise expérimentale", "Find My / Find Hub, actif, compte secondaire"],
    ["/activer", "Tout activer", "Permissions en un écran, repli si refus"],
  ];
  return (
    <main className="page">
      <p className="kicker">Plus</p>
      <h2>Tout le dispositif</h2>
      <div className="stack">
        {links.map(([to, title, text]) => (
          <button key={to} type="button" className="card" style={{ width: "100%", textAlign: "left" }} onClick={() => navigate(to)}>
            <strong>{title}</strong>
            <p className="lede" style={{ margin: "0.2rem 0 0" }}>{text}</p>
          </button>
        ))}
      </div>
    </main>
  );
}
