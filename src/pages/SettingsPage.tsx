import { useState } from "react";
import { readContacts, saveContacts, useVigie } from "../state";
import type { TrustedContact } from "../shared/escalation";
import { PinPad } from "../components/ui";

export function SettingsPage() {
  const { settings, updateSettings, closeWithPin, alert, discreet } = useVigie();
  const [contacts, setContacts] = useState<TrustedContact[]>(readContacts);
  const [message, setMessage] = useState("");

  function commit(next: TrustedContact[]) {
    const ordered = next.map((item, index) => ({ ...item, order: index + 1 })).slice(0, 5);
    setContacts(ordered);
    saveContacts(ordered);
    updateSettings({});
  }

  return (
    <main className="page">
      <p className="kicker">Réglages</p>
      <h2>Proches et codes</h2>
      <label className="field"><span>Prénom affiché aux secours</span><input value={settings.displayName} onChange={(event) => updateSettings({ displayName: event.target.value })} /></label>
      <label className="field"><span>Téléphone</span><input value={settings.phone} onChange={(event) => updateSettings({ phone: event.target.value })} /></label>
      <label className="field"><span>Infos utiles</span><textarea value={settings.note} onChange={(event) => updateSettings({ note: event.target.value })} /></label>
      {contacts.map((contact, index) => (
        <div key={contact.id} className="card">
          <div className="spread"><strong>Proche {index + 1}</strong>
            <span className="row">
              <button type="button" className="btn-ghost btn-tiny" onClick={() => { if (index === 0) return; const next = [...contacts]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; commit(next); }}>↑</button>
              <button type="button" className="btn-ghost btn-tiny" onClick={() => { if (index === contacts.length - 1) return; const next = [...contacts]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; commit(next); }}>↓</button>
            </span>
          </div>
          <label className="field"><span>Nom</span><input value={contact.name} onChange={(event) => commit(contacts.map((item) => item.id === contact.id ? { ...item, name: event.target.value } : item))} /></label>
          <label className="field"><span>Téléphone</span><input value={contact.phone} onChange={(event) => commit(contacts.map((item) => item.id === contact.id ? { ...item, phone: event.target.value } : item))} /></label>
        </div>
      ))}
      {contacts.length < 5 && <button type="button" className="btn-ghost" onClick={() => commit([...contacts, { id: crypto.randomUUID(), name: "", phone: "", order: contacts.length + 1 }])}>Ajouter un proche</button>}
      <label className="field"><span>PIN normal (clôt vraiment)</span><input value={settings.normalPin} inputMode="numeric" onChange={(event) => updateSettings({ normalPin: event.target.value.replace(/\D/g, "").slice(0, 8) })} /></label>
      <label className="field"><span>PIN de contrainte</span><input value={settings.duressPin} inputMode="numeric" onChange={(event) => updateSettings({ duressPin: event.target.value.replace(/\D/g, "").slice(0, 8) })} /></label>
      <label className="field"><span>Tolérance du rythme ({Math.round(settings.tolerance * 100)} %)</span><input type="range" min={0.1} max={0.45} step={0.01} value={settings.tolerance} onChange={(event) => updateSettings({ tolerance: Number(event.target.value) })} /></label>
      <label className="field">
        <span>Délai d'escalade</span>
        <select value={settings.escalationDelayMs} onChange={(event) => updateSettings({ escalationDelayMs: Number(event.target.value) })}>
          <option value={30000}>30 secondes</option>
          <option value={45000}>45 secondes</option>
          <option value={60000}>60 secondes</option>
        </select>
      </label>
      <label className="row"><input type="checkbox" checked={settings.persist48h} onChange={(event) => updateSettings({ persist48h: event.target.checked })} /> Conserver l'historique 48 h après une vraie clôture</label>
      <section className="card">
        <h2>Canaux actifs</h2>
        <p className="lede">Tout est ouvert au départ. Décochez ce que vous ne voulez pas.</p>
        {([
          ["armed", "Écoute du rythme"],
          ["channelsEnabled", "Répartiteur multi-canaux"],
          ["crowdEnabled", "Relais crowd BLE et Wi-Fi Aware"],
          ["meshEnabled", "Maillage hors réseau"],
          ["allowDirectSms", "SMS automatique"],
          ["allowDirectCall", "Appel automatique"],
          ["unifiedPushEnabled", "UnifiedPush"],
          ["e2ePositions", "Position précise chiffrée"],
          ["autoArmEnabled", "Auto-armement"],
          ["rhythmAutocalibrate", "Auto-calibration du rythme"],
          ["findHubGuidance", "Guidage Find Hub / Localiser"],
          ["gadgetbridgeEnabled", "Montre Gadgetbridge"],
          ["helpAlarm", "Alarme d'aide"],
          ["beaconEnabled", "Balise Find My / Find Hub"],
          ["rootBeaconAuto", "Mode root si le téléphone est rooté"],
        ] as const).map(([key, label]) => (
          <label key={key} className="row"><input type="checkbox" checked={Boolean(settings[key])} onChange={(event) => updateSettings({ [key]: event.target.checked })} /> {label}</label>
        ))}
      </section>
      <label className="field">
        <span>Camouflage</span>
        <select value={settings.camouflage} onChange={(event) => updateSettings({ camouflage: event.target.value === "weather" ? "weather" : "calculator" })}>
          <option value="calculator">Calculatrice</option>
          <option value="weather">Météo</option>
        </select>
      </label>
      <label className="field"><span>Nom du faux appel</span><input value={settings.callerName} onChange={(event) => updateSettings({ callerName: event.target.value })} /></label>
      {(alert || discreet) && (
        <section className="card">
          <h2>Code personnel</h2>
          <p className="lede">Le PIN normal arrête le suivi. L'autre code affiche un écran ordinaire.</p>
          <PinPad onSubmit={(pin) => void closeWithPin(pin).then((screen) => setMessage(screen === "rejected" ? "Code refusé." : screen === "closed" ? "Suivi arrêté." : "Retour à l'écran normal."))} />
          {message && <p>{message}</p>}
        </section>
      )}
    </main>
  );
}
