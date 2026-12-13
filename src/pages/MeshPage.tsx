import { useState } from "react";
import { bytesToBase64 } from "../shared/e2e";
import { decodeMesh, encodeMesh, relayDecision, type MeshPacket } from "../shared/mesh";
import { VigieNative } from "../lib/native";
import { useVigie } from "../state";

export function MeshPage() {
  const { here, alert } = useVigie();
  const [log, setLog] = useState<string[]>(["Aucun téléphone voisin pour l'instant."]);
  const [seen, setSeen] = useState<string[]>([]);

  function push(line: string) {
    setLog((current) => [line, ...current].slice(0, 6));
  }

  function accept(packet: MeshPacket, transport: string) {
    const decision = relayDecision(seen, packet);
    setSeen(decision.seen);
    if (!decision.relay) {
      push(`${packet.code} déjà relayé.`);
      return;
    }
    push(`${transport} : ${packet.code} · ${packet.lat.toFixed(4)}, ${packet.lng.toFixed(4)}`);
  }

  async function publish() {
    const packet = { code: alert?.code ?? "VGM-DEMO", lat: here.lat, lng: here.lng, ttl: 4 };
    const payload = bytesToBase64(encodeMesh(packet));
    const native = await VigieNative.advertise({ payload }).catch(() => ({ mode: "simulation" }));
    if (native.mode === "simulation") {
      push("Simulation : le paquet est prêt. Le Bluetooth du navigateur ne diffuse pas en arrière-plan.");
      accept(packet, "Simulation");
      return;
    }
    push("Annonce Bluetooth LE démarrée sur cet Android.");
    await VigieNative.scan();
    await VigieNative.addListener("mesh", (event) => {
      if (!event.payload) return;
      const decoded = decodeMesh(Uint8Array.from(atob(event.payload), (char) => char.charCodeAt(0)));
      if (decoded) accept(decoded, "Bluetooth");
    });
  }

  return (
    <main className="page" data-testid="relais-screen">
      <p className="kicker">Zone blanche</p>
      <h2>Relais hors réseau</h2>
      <p className="lede">Sans Internet, un téléphone proche peut porter l'alerte en Bluetooth LE. Le Wi-Fi Direct se limite à la découverte des appareils. Dans le navigateur, le relais est simulé et étiqueté comme tel.</p>
      <button type="button" className="btn-brass" onClick={() => void publish()}>Préparer le relais</button>
      <button type="button" className="btn-ghost" onClick={() => void VigieNative.startWifiDirect().then((result) => push(result.mode === "simulation" ? "Wi-Fi Direct simulé : 0 appareil." : `Wi-Fi Direct : ${result.peers ?? 0} appareil(s).`)).catch((error: Error) => push(error.message))}>
        Chercher en Wi-Fi Direct
      </button>
      {log.map((line) => <p key={line} className="list-item">{line}</p>)}
    </main>
  );
}
