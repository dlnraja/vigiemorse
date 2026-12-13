import { useEffect, useState } from "react";
import { PinPad } from "../components/ui";
import { useVigie } from "../state";

const CHOICES = [
  { label: "1 min · essai", ms: 60_000 },
  { label: "10 min", ms: 10 * 60_000 },
  { label: "20 min", ms: 20 * 60_000 },
  { label: "30 min", ms: 30 * 60_000 },
];

export function JourneyPage() {
  const { journey, startJourney, confirmJourney } = useVigie();
  const [left, setLeft] = useState(0);
  const [ask, setAsk] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!journey) return;
    const tick = () => setLeft(Math.max(0, journey.startedAt + journey.durationMs - Date.now()));
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [journey]);

  const minutes = Math.floor(left / 60000);
  const seconds = Math.floor((left % 60000) / 1000);

  return (
    <main className="page" data-testid="journey-screen">
      <p className="kicker">Dead-man's switch</p>
      <h2>Trajet sécurisé</h2>
      <p className="lede">Sans confirmation d'arrivée par PIN, l'alerte part toute seule. Le PIN de contrainte affiche une arrivée, puis déclenche quand même.</p>
      {!journey && CHOICES.map((choice) => (
        <button key={choice.ms} type="button" className="btn-brass" style={{ marginBottom: "0.5rem" }} onClick={() => startJourney(choice.ms)}>{choice.label}</button>
      ))}
      {journey && (
        <section className="card">
          <p className="display" style={{ fontSize: "3rem", margin: 0 }}>{journey.confirmed ? "Arrivée confirmée" : `${minutes}:${String(seconds).padStart(2, "0")}`}</p>
          <p className="lede">{journey.confirmed ? "Le minuteur est clos." : "Confirmez avec votre PIN en arrivant."}</p>
          {!journey.confirmed && <button type="button" className="btn-safe" onClick={() => setAsk(true)}>Je suis arrivé·e</button>}
        </section>
      )}
      {message && <p>{message}</p>}
      {ask && (
        <div className="overlay">
          <div className="sheet">
            <h2>PIN d'arrivée</h2>
            <PinPad onSubmit={(pin) => {
              const result = confirmJourney(pin);
              setAsk(false);
              setMessage(result === "rejected" ? "PIN incorrect." : "Arrivée enregistrée.");
            }} />
          </div>
        </div>
      )}
    </main>
  );
}
