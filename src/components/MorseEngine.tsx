import { useEffect, useRef } from "react";
import { calibrateNoise, isMotionStrike, isPercussivePeak, linearDelta, motionThreshold } from "../shared/detectors";
import { RhythmGuard } from "../shared/morse";
import { sensorGate, useVigie } from "../state";

/** Écoute locale : aucun échantillon n'est enregistré ni envoyé avant le déclenchement. */
export function MorseEngine() {
  const vigie = useVigie();
  const pushRef = useRef(vigie.pushTap);
  pushRef.current = vigie.pushTap;
  const armed = vigie.settings.armed && Boolean(vigie.settings.rhythm) && !vigie.alert?.liveTracking;

  useEffect(() => {
    if (!armed || !vigie.settings.rhythm) return;
    const guard = new RhythmGuard(vigie.settings.rhythm, {
      tolerance: vigie.settings.tolerance,
      idleCutoffMs: vigie.settings.idleCutoffMs,
    });
    let last = 0;
    return vigie.registerTap((at) => {
      if (at - last < 90) return;
      const result = guard.push(at);
      last = result.triggered ? at + 600 : at;
      if (result.triggered) vigie.onRhythmMatched();
    });
  }, [armed, vigie.settings.rhythm, vigie.settings.tolerance, vigie.settings.idleCutoffMs, vigie.registerTap, vigie.onRhythmMatched]);

  useEffect(() => {
    if (!armed) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let audio: AudioContext | null = null;
    const samples: number[] = [];
    let floor = 0.02;
    let baseline = { x: 0, y: 0, z: 9.8 };
    let lastUi = 0;
    let lastHit = 0;

    const hit = () => {
      const now = performance.now();
      if (now < sensorGate.pausedUntil) return;
      if (now - lastHit < 90) return;
      lastHit = now;
      pushRef.current(now);
    };

    const listen = (analyser: AnalyserNode) => {
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        if (stopped) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const value of data) {
          const sample = (value - 128) / 128;
          sum += sample * sample;
        }
        const rms = Math.sqrt(sum / data.length);
        samples.push(rms);
        if (samples.length > 48) samples.shift();
        if (samples.length >= 24) floor = calibrateNoise(samples);
        const now = performance.now();
        if (now - lastUi > 120) {
          lastUi = now;
          vigie.setLevel(Math.min(1, rms * 8));
        }
        if (isPercussivePeak(rms, floor, vigie.settings.sensitivity)) hit();
        requestAnimationFrame(tick);
      };
      tick();
    };

    void navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((mic) => {
        if (stopped) {
          mic.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = mic;
        audio = new AudioContext();
        const source = audio.createMediaStreamSource(mic);
        const analyser = audio.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        listen(analyser);
      })
      .catch(() => undefined);

    const onMotion = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity;
      if (!acc || acc.x == null || acc.y == null || acc.z == null) return;
      const current = { x: acc.x, y: acc.y, z: acc.z };
      const delta = linearDelta(current, baseline);
      baseline = {
        x: baseline.x * 0.86 + current.x * 0.14,
        y: baseline.y * 0.86 + current.y * 0.14,
        z: baseline.z * 0.86 + current.z * 0.14,
      };
      if (isMotionStrike(delta, motionThreshold(vigie.settings.sensitivity))) hit();
    };
    window.addEventListener("devicemotion", onMotion);
    return () => {
      stopped = true;
      stream?.getTracks().forEach((track) => track.stop());
      void audio?.close();
      window.removeEventListener("devicemotion", onMotion);
    };
  }, [armed, vigie.settings.sensitivity, vigie.setLevel]);

  return null;
}
