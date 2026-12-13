import { useState } from "react";
import { dispatchAlert } from "../lib/dispatchAlert";
import { appOrigin } from "../lib/format";
import { channelEvidence } from "../shared/dispatcher";
import { coarseForPerimeter } from "../shared/geohash";
import { findHubIntent } from "../shared/offgrid";
import { smsHref } from "../shared/sms";
import { readSeal, useVigie } from "../state";
import type { BeaconFix } from "../shared/beacon";
import { Capacitor } from "@capacitor/core";

export function ChannelsPage() {
  const { alert, here, settings, backend } = useVigie();
  const [log, setLog] = useState("");
  const coarse = coarseForPerimeter(here.lat, here.lng);
  const fixes = readFixes();

  async function run() {
    if (!alert) return;
    const key = readSeal(alert.code);
    const url = `${appOrigin()}/watch/${alert.code}${key ? `#k=${encodeURIComponent(key)}` : ""}`;
    const result = await dispatchAlert({
      code: alert.code,
      name: alert.displayName,
      phone: alert.phone,
      note: alert.note,
      url,
      preciseLat: here.lat,
      preciseLng: here.lng,
      tagUrl: settings.tagTrackUrl,
      beaconEnabled: settings.beaconEnabled,
      beaconFixes: fixes,
      allowDirectCall: settings.allowDirectCall,
      allowDirectSms: settings.allowDirectSms,
      ntfyUrl: settings.ntfyUrl,
      native: Capacitor.isNativePlatform(),
    });
    setLog(channelEvidence(result.log));
    await backend?.addNote(alert.code, channelEvidence(result.log));
  }

  return (
    <main className="page" data-testid="canaux-screen">
      <p className="kicker">Tous les canaux</p>
      <h2>Répartiteur</h2>
      <p className="lede">Chaque canal part en parallèle. L'accusé est écrit dans le coffre. Le serveur ne reçoit que la position approximative {coarse.geohash} ({coarse.lat.toFixed(3)}, {coarse.lng.toFixed(3)}). Le SMS 114 garde la position précise.</p>
      <button type="button" className="btn-brass" onClick={() => void run()} disabled={!alert}>Lancer tous les canaux</button>
      <pre className="card" style={{ whiteSpace: "pre-wrap" }}>{log || "En attente d'une alerte."}</pre>
      <a className="btn-ghost" href={findHubIntent()}>Ouvrir Find Hub</a>
      {alert && <a className="btn-danger" href={smsHref("114", `URGENCE ${alert.displayName} ${here.lat.toFixed(5)},${here.lng.toFixed(5)}`)}>SMS 114 en clair</a>}
    </main>
  );
}

function readFixes(): BeaconFix[] {
  try {
    return JSON.parse(localStorage.getItem("vigiemorse.beacon.fixes") || "[]") as BeaconFix[];
  } catch {
    return [];
  }
}
