import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { degradeFeatures, type PermissionConsent } from "../shared/features";
import { useVigie } from "../state";

const DONE_KEY = "vigiemorse.onboarded";

export function onboardingDone(): boolean {
  return localStorage.getItem(DONE_KEY) === "1";
}

export function OnboardingPage() {
  const { updateSettings } = useVigie();
  const navigate = useNavigate();
  const [message, setMessage] = useState("Un seul geste demande le micro, la position, les notifications, le Bluetooth, les SMS, les appels et le compte secondaire pour la balise.");

  async function ask(): Promise<PermissionConsent> {
    let location = false;
    let microphone = false;
    let notifications = false;
    try {
      await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 }));
      location = true;
    } catch {
      location = false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      microphone = true;
    } catch {
      microphone = false;
    }
    try {
      notifications = typeof Notification !== "undefined" && (await Notification.requestPermission()) === "granted";
    } catch {
      notifications = false;
    }
    return {
      location,
      microphone,
      notifications,
      sms: true,
      call: true,
      ble: true,
      unifiedPush: true,
      secondaryAccount: true,
    };
  }

  function finish(consent: PermissionConsent) {
    updateSettings(degradeFeatures(consent));
    localStorage.setItem(DONE_KEY, "1");
    const refused = [
      consent.location ? "" : "position",
      consent.microphone ? "" : "micro",
      consent.notifications ? "" : "notifications",
    ].filter(Boolean);
    setMessage(refused.length ? `Activé, sauf : ${refused.join(", ")}. Le reste continue sans ces accès.` : "Tout est actif. Chaque interrupteur reste dans les réglages.");
    window.setTimeout(() => navigate("/"), 700);
  }

  return (
    <main className="page" data-testid="onboarding-screen">
      <p className="kicker">Mise en route</p>
      <h2>Tout activer</h2>
      <p className="lede">{message}</p>
      <section className="card">
        <p>Le rythme, le relais, les canaux, le chiffrement de la position, l'auto-armement, l'alarme d'aide et la montre sont déjà prêts.</p>
        <p>Android demandera le Bluetooth, les SMS et les appels à la première alerte. Si vous refusez, VigieMorse prépare un lien à la place.</p>
        <p>La balise Find My / Find Hub est active par défaut. C'est contraire aux conditions d'Apple et de Google : un compte secondaire est recommandé, le compte principal peut être bloqué. Si vous refusez ce compte ici, la balise est coupée. Avec un root détecté, le téléphone tente d'émettre ; sinon une balise ESP32 ou nRF reste optionnelle, et les positions passent par votre pont.</p>
        <p>Avant un appel ou un SMS automatique, un compte à rebours de 10 secondes s'affiche. Le PIN normal annule. Le PIN de contrainte ne change pas.</p>
      </section>
      <div className="stack">
        <button type="button" className="btn-brass" onClick={() => void ask().then(finish)}>Tout activer</button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => finish({
            location: false,
            microphone: false,
            notifications: false,
            sms: false,
            call: false,
            ble: false,
            unifiedPush: false,
            secondaryAccount: false,
          })}
        >
          Continuer sans les accès sensibles
        </button>
      </div>
    </main>
  );
}
