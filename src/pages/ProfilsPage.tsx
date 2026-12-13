import { USAGE_PRESETS, type PresetId } from "../shared/presets";
import { useVigie } from "../state";
import { useState } from "react";

export function ProfilsPage() {
  const { updateSettings } = useVigie();
  const [chosen, setChosen] = useState<PresetId | null>(null);
  return (
    <main className="page" data-testid="profils-screen">
      <p className="kicker">Pour qui</p>
      <h2>Profils d'usage</h2>
      <p className="lede">Le même geste discret sert un trajet de nuit, un travailleur isolé, un adolescent ou un témoin. Le profil règle la sensibilité et le délai, pas l'identité.</p>
      {USAGE_PRESETS.map((preset) => (
        <article key={preset.id} className="card">
          <div className="spread"><strong>{preset.title}</strong><span className="pill">{preset.audience}</span></div>
          <p className="lede">{preset.detail}</p>
          <button
            type="button"
            className={chosen === preset.id ? "btn-safe" : "btn-brass"}
            onClick={() => {
              updateSettings({
                sensitivity: preset.sensitivity,
                escalationDelayMs: preset.escalationDelayMs,
                persist48h: preset.persist48h,
                idleCutoffMs: preset.idleCutoffMs,
              });
              setChosen(preset.id);
            }}
          >
            {chosen === preset.id ? "Profil actif" : "Utiliser ce profil"}
          </button>
        </article>
      ))}
    </main>
  );
}
