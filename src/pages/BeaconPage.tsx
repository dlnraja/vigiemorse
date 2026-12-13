import { useState } from "react";
import {
  BEACON_WARNING,
  beaconHeader,
  bytesToHex,
  esptoolCommand,
  generateFindMyBeacon,
  phoneEmissionCapability,
  publicKeyBase64,
  serialKeyFrame,
  type BeaconFix,
  type FindMyBeacon,
} from "../shared/beacon";
import { findHubUrl, findMyUrl } from "../shared/offgrid";
import { useVigie } from "../state";

export function BeaconPage() {
  const { settings, updateSettings } = useVigie();
  const [accepted, setAccepted] = useState(settings.beaconEnabled);
  const [beacon, setBeacon] = useState<FindMyBeacon | null>(null);
  const [fixes, setFixes] = useState<BeaconFix[]>([]);
  const [message, setMessage] = useState("Le module est actif. Un compte secondaire est recommandé. Sans root, le téléphone n'émet pas : une balise ESP32 ou nRF reste optionnelle.");
  const emission = phoneEmissionCapability();

  function download(name: string, content: string) {
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function fetchFixes() {
    if (!beacon || !settings.beaconEndpoint) {
      setMessage("Indiquez l'adresse de votre pont auto-hébergé.");
      return;
    }
    const url = `${settings.beaconEndpoint.replace(/\/$/, "")}/positions?publicKey=${bytesToHex(beacon.publicKey)}`;
    const response = await fetch(url);
    const data = (await response.json()) as { positions?: BeaconFix[] };
    const next = data.positions ?? [];
    setFixes(next);
    localStorage.setItem("vigiemorse.beacon.fixes", JSON.stringify(next));
    setMessage(next.length ? `${next.length} position(s) reçue(s) du pont.` : "Le pont n'a pas encore de position.");
  }

  async function flashSerial() {
    const serial = (navigator as Navigator & { serial?: { requestPort: () => Promise<{ open: (options: { baudRate: number }) => Promise<void>; writable: WritableStream<Uint8Array> | null; close: () => Promise<void> }> } }).serial;
    if (!serial || !beacon) {
      setMessage("Web Serial n'est pas disponible dans ce navigateur. Utilisez la commande esptool.");
      return;
    }
    const port = await serial.requestPort();
    await port.open({ baudRate: 115200 });
    const writer = port.writable?.getWriter();
    if (!writer) {
      setMessage("Port série ouvert sans écriture.");
      return;
    }
    await writer.write(serialKeyFrame(beacon.publicKey));
    writer.releaseLock();
    await port.close();
    setMessage("Clé envoyée sur le port série. Le firmware VigieMorse doit être déjà flashé.");
  }

  return (
    <main className="page" data-testid="balise-screen">
      <p className="kicker">Expérimental</p>
      <h2>Balise Find My / Find Hub</h2>
      <section className="card">
        {BEACON_WARNING.map((line) => <p key={line}>{line}</p>)}
        <p>{emission.reason}</p>
        <p>Référence : <a href="https://korben.info/en/openhaystack-track-belongings-apple-find-my-network.html">OpenHaystack, suivre un objet via le réseau Find My</a>.</p>
        <label className="row">
          <input type="checkbox" checked={accepted} onChange={(event) => { setAccepted(event.target.checked); updateSettings({ beaconEnabled: event.target.checked }); }} />
          Je comprends les risques et j'utilise un compte secondaire
        </label>
      </section>
      {accepted && (
        <div className="stack">
          <button type="button" className="btn-brass" onClick={() => { const next = generateFindMyBeacon(); setBeacon(next); setMessage("Paire P-224 générée sur cet appareil. La clé privée n'est pas envoyée au serveur."); }}>
            Générer une paire de clés
          </button>
          {beacon && (
            <>
              <p className="hash">Publique {publicKeyBase64(beacon.publicKey)}</p>
              <button type="button" className="btn-ghost" onClick={() => download("vigie_beacon.h", beaconHeader(beacon.mac, beacon.advertisement))}>Télécharger l'en-tête firmware</button>
              <button type="button" className="btn-ghost" onClick={() => download("vigie-findmy-prive.hex", bytesToHex(beacon.privateKey))}>Télécharger la clé privée</button>
              <p className="lede">{esptoolCommand()}</p>
              <button type="button" className="btn-ghost" onClick={() => void flashSerial().catch((error: Error) => setMessage(error.message))}>Envoyer la clé en Web Serial</button>
            </>
          )}
          <label className="field"><span>Pont Find My (macless-haystack)</span><input value={settings.beaconEndpoint} onChange={(event) => updateSettings({ beaconEndpoint: event.target.value })} placeholder="https://pont.exemple" /></label>
          <label className="field"><span>Pont Find Hub</span><input value={settings.findHubEndpoint} onChange={(event) => updateSettings({ findHubEndpoint: event.target.value })} placeholder="https://pont.exemple/find-hub" /></label>
          <label className="field"><span>Lien de suivi du tag</span><input value={settings.tagTrackUrl} onChange={(event) => updateSettings({ tagTrackUrl: event.target.value })} placeholder="https://…" /></label>
          <button type="button" className="btn-brass" onClick={() => void fetchFixes().catch((error: Error) => setMessage(error.message))}>Lire les positions du pont</button>
          <a className="btn-ghost" href={findMyUrl()}>Ouvrir Localiser</a>
          <a className="btn-ghost" href={findHubUrl()}>Ouvrir Find Hub</a>
          <p>{message}</p>
          {fixes.map((fix) => <p key={fix.timestamp} className="list-item">{fix.source} · {fix.lat.toFixed(5)}, {fix.lng.toFixed(5)}</p>)}
        </div>
      )}
    </main>
  );
}
