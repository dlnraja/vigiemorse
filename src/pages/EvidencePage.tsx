import { verifyChain } from "../shared/evidence";
import { formatWhen } from "../lib/format";
import { useVigie } from "../state";

export function EvidencePage() {
  const { alert, discreet, backend } = useVigie();
  if (discreet || !alert) {
    return (
      <main className="page" data-testid="evidence-screen">
        <p className="kicker">{discreet ? "Notes" : "Coffre"}</p>
        <h2>{discreet ? "Bloc-notes" : "Aucune preuve"}</h2>
        <p className="lede">{discreet ? "Rien d'écrit pour le moment." : "Le coffre se remplit dès qu'une alerte démarre : points GPS et extraits audio, chaînés en SHA-256."}</p>
      </main>
    );
  }
  const check = verifyChain(alert.evidence);
  return (
    <main className="page" data-testid="evidence-screen">
      <p className="kicker">Coffre-fort</p>
      <h2>Preuves {alert.code}</h2>
      <p className={check.valid ? "pill pill-ok" : "pill pill-live"}>{check.valid ? "Chaîne SHA-256 intègre" : `Chaîne rompue au maillon ${check.brokenAt}`}</p>
      <p className="lede">Chaque entrée cite le hash précédent. Le manifeste exporté permet de revérifier les fichiers audio.</p>
      {alert.evidence.map((entry) => (
        <article key={entry.hash} className="list-item">
          <div className="spread"><strong>#{entry.index} · {entry.type}</strong><span>{formatWhen(entry.timestamp)}</span></div>
          <p className="lede" style={{ margin: "0.2rem 0" }}>{entry.meta}</p>
          <p className="hash">{entry.hash}</p>
        </article>
      ))}
      <button
        type="button"
        className="btn-brass"
        onClick={() => void backend?.exportEvidence(alert.code).then((blob) => {
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = `preuves-${alert.code}.zip`;
          link.click();
          URL.revokeObjectURL(url);
        })}
      >
        Télécharger le dossier
      </button>
    </main>
  );
}
