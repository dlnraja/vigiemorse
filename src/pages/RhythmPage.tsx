import { useState } from "react";
import { autocalibrateTolerance } from "../shared/features";
import { DEMO_RHYTHM, RhythmGuard, learnRhythm } from "../shared/morse";
import { useVigie } from "../state";

export function RhythmPage() {
  const { settings, updateSettings } = useVigie();
  const [taps, setTaps] = useState<number[]>([]);
  const [message, setMessage] = useState("Sept à neuf frappes, par exemple 2-3-4.");
  const learned = taps.length >= 4 ? learnRhythm(taps, settings.idleCutoffMs) : null;

  function tap() {
    const now = performance.now();
    setTaps((current) => {
      if (current.length && now - current[current.length - 1] > settings.idleCutoffMs) return [now];
      return [...current, now];
    });
  }

  function save() {
    if (!learned?.ok) {
      setMessage(learned && !learned.ok ? "Rythme refusé : pause trop longue ou tempo illisible." : "Tapez encore.");
      return;
    }
    updateSettings({
      rhythm: learned.template,
      tolerance: settings.rhythmAutocalibrate ? autocalibrateTolerance(settings.tolerance, 1) : settings.tolerance,
    });
    const guard = new RhythmGuard(learned.template, { tolerance: settings.tolerance, idleCutoffMs: settings.idleCutoffMs });
    setMessage(learned.advice === "recommended" ? "Rythme enregistré. Rejouez-le pour confirmer." : "Enregistré. Sept à neuf frappes restent plus sûres.");
    setTaps([]);
    void guard;
  }

  return (
    <main className="page" data-testid="rhythm-screen">
      <p className="kicker">Apprentissage</p>
      <h2>Votre rythme</h2>
      <p className="lede">{message}</p>
      {settings.rhythm && (
        <div className="card">
          <div className="bars" aria-label="Ratios du rythme">
            {settings.rhythm.ratios.map((ratio, index) => <i key={index} style={{ height: `${Math.max(12, ratio * 280)}%` }} />)}
          </div>
          <p className="lede" style={{ marginBottom: 0 }}>{settings.rhythm.tapCount} frappes · comparaison par ratios, indépendante de la vitesse.</p>
        </div>
      )}
      <button type="button" className="touch-zone" onPointerDown={tap}>
        <span><strong>{taps.length} frappe{taps.length > 1 ? "s" : ""}</strong><br />Tapez ici votre cadence</span>
      </button>
      <div className="stack">
        <button type="button" className="btn-brass" onClick={save}>Enregistrer ce rythme</button>
        <button type="button" className="btn-ghost" onClick={() => { setTaps([]); updateSettings({ rhythm: DEMO_RHYTHM }); setMessage("Rythme de démonstration 2-3-4 chargé."); }}>Utiliser le 2-3-4 de démonstration</button>
        <button type="button" className="btn-ghost" onClick={() => setTaps([])}>Effacer l'essai</button>
      </div>
    </main>
  );
}
