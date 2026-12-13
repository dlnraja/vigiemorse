import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useVigie } from "../state";

export function ToolsPage() {
  const navigate = useNavigate();
  const { settings } = useVigie();
  const [help, setHelp] = useState(false);
  const [call, setCall] = useState<"idle" | "ring" | "talk">("idle");
  const [seconds, setSeconds] = useState(0);
  const [sounding, setSounding] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);

  function siren() {
    const context = new AudioContext();
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = "square";
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain).connect(context.destination);
    osc.start();
    const timer = window.setInterval(() => {
      osc.frequency.value = osc.frequency.value > 700 ? 440 : 988;
    }, 180);
    setSounding(true);
    stopRef.current = () => {
      window.clearInterval(timer);
      osc.stop();
      void context.close();
      stopRef.current = null;
      setSounding(false);
    };
  }

  function ring() {
    setCall("ring");
    const context = new AudioContext();
    const a = context.createOscillator();
    const b = context.createOscillator();
    const gain = context.createGain();
    a.frequency.value = 440;
    b.frequency.value = 480;
    gain.gain.value = 0.05;
    a.connect(gain);
    b.connect(gain);
    gain.connect(context.destination);
    a.start();
    b.start();
    stopRef.current = () => {
      a.stop();
      b.stop();
      void context.close();
      stopRef.current = null;
    };
  }

  return (
    <main className="page" data-testid="tools-screen">
      <p className="kicker">Immédiat</p>
      <h2>Outils d'urgence</h2>
      <p className="lede">Tout fonctionne sans réseau : le son est généré dans le téléphone.</p>
      <div className="stack">
        <button type="button" className="btn-danger" onClick={siren}>Alarme sonore</button>
        {sounding && <button type="button" className="btn-ghost" onClick={() => stopRef.current?.()}>Stopper le son</button>}
        <button type="button" className="btn-brass" onClick={() => { stopRef.current?.(); setHelp(true); }}>Message plein écran</button>
        <button type="button" className="btn-ghost" onClick={ring}>Faux appel de {settings.callerName}</button>
        <button type="button" className="btn-ghost" onClick={() => navigate("/camouflage")}>Mode camouflage</button>
        <button type="button" className="btn-ghost" onClick={() => navigate("/trajet")}>Minuteur de trajet</button>
      </div>
      {help && (
        <div className="help-screen" onPointerDown={() => setHelp(false)}>
          <div>
            <p className="kicker">À voix haute</p>
            <h2>J'ai besoin d'aide — appelez le 17</h2>
            <a href="tel:17">Appeler le 17</a>
          </div>
        </div>
      )}
      {call !== "idle" && (
        <div className="call-screen">
          <p>appel entrant</p>
          <h2>{settings.callerName}</h2>
          <p>{call === "talk" ? `00:${String(seconds).padStart(2, "0")}` : "mobile"}</p>
          <div className="grid-2">
            <button type="button" className="btn-danger" onClick={() => { stopRef.current?.(); setCall("idle"); }}>Refuser</button>
            <button type="button" className="btn-safe" onClick={() => { stopRef.current?.(); setCall("talk"); window.setInterval(() => setSeconds((value) => value + 1), 1000); }}>Répondre</button>
          </div>
        </div>
      )}
    </main>
  );
}
