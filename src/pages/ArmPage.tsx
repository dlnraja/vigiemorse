import { Link } from "react-router-dom";
import { useVigie } from "../state";

export function ArmPage() {
  const { settings, updateSettings, level, playRhythm, pushTap } = useVigie();
  return (
    <main className="page" data-testid="arm-screen">
      <p className="kicker">Déclenchement discret</p>
      <h2>Armer avant le trajet</h2>
      <p className="lede">Le micro ne sert qu'à repérer des pics. Rien n'est enregistré ni transmis tant que votre rythme n'est pas reconnu.</p>
      {!settings.rhythm ? (
        <Link className="btn-brass" to="/rythme">Enregistrer un rythme d'abord</Link>
      ) : (
        <div className="stack">
          <button type="button" className={settings.armed ? "btn-danger" : "btn-brass"} onClick={() => { updateSettings({ armed: !settings.armed }); void Notification.requestPermission?.(); }}>
            {settings.armed ? "Désactiver l'écoute" : "Activer le déclenchement"}
          </button>
          {settings.armed && (
            <>
              <div className="meter" aria-hidden="true"><span style={{ width: `${Math.round(level * 100)}%` }} /></div>
              <button type="button" className="touch-zone" onPointerDown={() => pushTap()}>
                <span><strong>Zone discrète</strong><br />Touchez, ou tapez près du téléphone</span>
              </button>
              <button type="button" className="btn-ghost" onClick={playRhythm}>Rejouer mon rythme (test clavier / souris)</button>
              <label className="field">
                <span>Sensibilité · bureau, poche, sac</span>
                <input type="range" min={0} max={1} step={0.05} value={settings.sensitivity} onChange={(event) => updateSettings({ sensitivity: Number(event.target.value) })} />
              </label>
              <p className="lede">Tolérance du rythme : {Math.round(settings.tolerance * 100)} %. Un rythme très régulier demande deux réussites de suite.</p>
            </>
          )}
          <Link className="btn-ghost" to="/rythme">Modifier le rythme</Link>
        </div>
      )}
    </main>
  );
}
