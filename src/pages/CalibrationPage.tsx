import { useState } from "react";
import { calibrateNoise } from "../shared/detectors";
import { recommendSensitivity } from "../shared/scream";
import { useVigie } from "../state";

export function CalibrationPage() {
  const { updateSettings } = useVigie();
  const [message, setMessage] = useState("Placez le téléphone comme pendant le trajet, puis lancez l'écoute de deux secondes.");
  const [level, setLevel] = useState(0);

  async function calibrate() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const samples: number[] = [];
    await new Promise<void>((resolve) => {
      const started = performance.now();
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const value of data) {
          const sample = (value - 128) / 128;
          sum += sample * sample;
        }
        const rms = Math.sqrt(sum / data.length);
        samples.push(rms);
        setLevel(rms);
        if (performance.now() - started < 2000) requestAnimationFrame(tick);
        else resolve();
      };
      tick();
    });
    stream.getTracks().forEach((track) => track.stop());
    await context.close();
    const floor = calibrateNoise(samples);
    const advice = recommendSensitivity(floor);
    updateSettings({ sensitivity: advice.sensitivity });
    const place = advice.place === "bureau" ? "un bureau" : advice.place === "poche" ? "une poche" : "un sac";
    setMessage(`Bruit mesuré. Réglage proposé pour ${place}. Rien n'a été enregistré.`);
  }

  return (
    <main className="page" data-testid="etalonnage-screen">
      <p className="kicker">Anti-faux-positifs</p>
      <h2>Étalonnage</h2>
      <p className="lede">{message}</p>
      <div className="meter" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.round(level * 400))}%` }} /></div>
      <button type="button" className="btn-brass" onClick={() => void calibrate().catch(() => setMessage("Micro refusé. Choisissez bureau, poche ou sac dans Armer."))}>
        Écouter le silence deux secondes
      </button>
    </main>
  );
}
