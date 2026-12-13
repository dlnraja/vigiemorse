import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export const sensorGate = { pausedUntil: 0 };
import { DEMO_RHYTHM, type RhythmTemplate } from "./shared/morse";
import { CITIES, DEFAULT_CONTACTS, DEFAULT_PROFILE, type DemoCity } from "./shared/demoData";
import type { TrustedContact } from "./shared/escalation";
import { journeyOutcome, type Journey } from "./shared/journey";
import type { PublicAlert } from "./shared/alertModel";
import { bootstrapDevice, connectBackend, flushQueue, type Backend } from "./lib/backend";
import { appOrigin } from "./lib/format";
import { startAmbientCapture } from "./lib/capture";
import { toneWav } from "./lib/wav";
import { bytesToBase64, createSealKey, importSealKey, sealBytes } from "./shared/e2e";
import { coarseForPerimeter } from "./shared/geohash";
import { channelEvidence } from "./shared/dispatcher";
import { dispatchAlert } from "./lib/dispatchAlert";
import { Capacitor } from "@capacitor/core";
import type { BeaconFix } from "./shared/beacon";
import { CANCEL_WINDOW_MS, DEFAULT_FEATURES, shouldAutoArm } from "./shared/features";
import { isScream } from "./shared/scream";
import { VigieNative } from "./lib/native";

export interface Settings {
  displayName: string;
  phone: string;
  note: string;
  normalPin: string;
  duressPin: string;
  tolerance: number;
  sensitivity: number;
  idleCutoffMs: number;
  escalationDelayMs: number;
  persist48h: boolean;
  rhythm: RhythmTemplate | null;
  camouflage: "calculator" | "weather";
  callerName: string;
  armed: boolean;
  city: DemoCity;
  beaconEnabled: boolean;
  beaconEndpoint: string;
  findHubEndpoint: string;
  tagTrackUrl: string;
  allowDirectCall: boolean;
  allowDirectSms: boolean;
  ntfyUrl: string;
  crowdEnabled: boolean;
  meshEnabled: boolean;
  channelsEnabled: boolean;
  unifiedPushEnabled: boolean;
  e2ePositions: boolean;
  autoArmEnabled: boolean;
  autoArmPaused: boolean;
  rhythmAutocalibrate: boolean;
  findHubGuidance: boolean;
  gadgetbridgeEnabled: boolean;
  helpAlarm: boolean;
  rootBeaconAuto: boolean;
}

const SETTINGS_KEY = "vigiemorse.settings";
const DEVICE_KEY = "vigiemorse.device";
const JOURNEY_KEY = "vigiemorse.journey";

function readBeaconFixes(): BeaconFix[] {
  try {
    return JSON.parse(localStorage.getItem("vigiemorse.beacon.fixes") || "[]") as BeaconFix[];
  } catch {
    return [];
  }
}

export function readSeal(code: string): string | null {
  return localStorage.getItem(`vigiemorse.seal.${code}`);
}

async function sealAudio(code: string, bytes: Uint8Array): Promise<Uint8Array> {
  const raw = readSeal(code);
  if (!raw) return bytes;
  return sealBytes(await importSealKey(raw), bytes);
}

export function deviceId(): string {
  const existing = localStorage.getItem(DEVICE_KEY);
  if (existing) return existing;
  const created = crypto.randomUUID();
  localStorage.setItem(DEVICE_KEY, created);
  return created;
}

export const DEFAULT_SETTINGS: Settings = {
  displayName: DEFAULT_PROFILE.displayName,
  phone: DEFAULT_PROFILE.phone,
  note: DEFAULT_PROFILE.note,
  normalPin: "1234",
  duressPin: "0000",
  tolerance: 0.28,
  sensitivity: 0.35,
  idleCutoffMs: 1600,
  escalationDelayMs: DEFAULT_PROFILE.escalationDelayMs,
  persist48h: DEFAULT_PROFILE.persist48h,
  rhythm: DEMO_RHYTHM,
  camouflage: "calculator",
  callerName: "Maman",
  armed: DEFAULT_FEATURES.armed,
  city: "paris",
  beaconEnabled: DEFAULT_FEATURES.beaconEnabled,
  beaconEndpoint: "",
  findHubEndpoint: "",
  tagTrackUrl: "",
  allowDirectCall: DEFAULT_FEATURES.allowDirectCall,
  allowDirectSms: DEFAULT_FEATURES.allowDirectSms,
  ntfyUrl: "",
  crowdEnabled: DEFAULT_FEATURES.crowdEnabled,
  meshEnabled: DEFAULT_FEATURES.meshEnabled,
  channelsEnabled: DEFAULT_FEATURES.channelsEnabled,
  unifiedPushEnabled: DEFAULT_FEATURES.unifiedPushEnabled,
  e2ePositions: DEFAULT_FEATURES.e2ePositions,
  autoArmEnabled: DEFAULT_FEATURES.autoArmEnabled,
  autoArmPaused: false,
  rhythmAutocalibrate: DEFAULT_FEATURES.rhythmAutocalibrate,
  findHubGuidance: DEFAULT_FEATURES.findHubGuidance,
  gadgetbridgeEnabled: DEFAULT_FEATURES.gadgetbridgeEnabled,
  helpAlarm: DEFAULT_FEATURES.helpAlarm,
  rootBeaconAuto: DEFAULT_FEATURES.rootBeaconAuto,
};

function loadSettings(): Settings {
  try {
    const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "") as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...parsed, rhythm: parsed.rhythm ?? DEMO_RHYTHM };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface VigieValue {
  ready: boolean;
  mode: "server" | "local";
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  here: { lat: number; lng: number; accuracy: number };
  usingDemoPosition: boolean;
  alert: PublicAlert | null;
  discreet: boolean;
  notice: string;
  level: number;
  setLevel: (value: number) => void;
  registerTap: (fn: (at: number) => void) => () => void;
  pushTap: (at?: number) => void;
  playRhythm: () => void;
  onRhythmMatched: () => void;
  cancelUntil: number | null;
  submitCancelPin: (pin: string) => void;
  confirmSend: () => void;
  beginCountdown: (input: { trigger: PublicAlert["trigger"]; role: PublicAlert["role"]; duress?: boolean }, onSent?: () => void) => void;
  sendAlert: (input: { trigger: PublicAlert["trigger"]; role: PublicAlert["role"]; duress?: boolean }) => Promise<void>;
  closeWithPin: (pin: string) => Promise<"closed" | "decoy" | "rejected">;
  escalate: () => Promise<void>;
  sendTestClip: () => Promise<void>;
  refresh: () => Promise<void>;
  journey: Journey | null;
  startJourney: (durationMs: number) => void;
  confirmJourney: (pin: string) => "ok" | "duress" | "rejected";
  backend: Backend | null;
}

const VigieContext = createContext<VigieValue | null>(null);

export function useVigie(): VigieValue {
  const value = useContext(VigieContext);
  if (!value) throw new Error("Vigie hors contexte");
  return value;
}

export function VigieProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [backend, setBackend] = useState<Backend | null>(null);
  const [alert, setAlert] = useState<PublicAlert | null>(null);
  const [position, setPosition] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [notice, setNotice] = useState("");
  const [level, setLevel] = useState(0);
  const [cancelUntil, setCancelUntil] = useState<number | null>(null);
  const [journey, setJourney] = useState<Journey | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(JOURNEY_KEY) || "null") as Journey | null;
    } catch {
      return null;
    }
  });
  const tapRef = useRef<(at: number) => void>(() => {});
  const sendAlertRef = useRef<(input: { trigger: PublicAlert["trigger"]; role: PublicAlert["role"]; duress?: boolean }) => Promise<void>>(async () => {});
  const pendingSend = useRef<{ trigger: PublicAlert["trigger"]; role: PublicAlert["role"]; duress?: boolean } | null>(null);
  const pendingDone = useRef<(() => void) | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const here = position ?? { ...CITIES[settings.city], accuracy: 40 };

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem(JOURNEY_KEY, JSON.stringify(journey));
  }, [journey]);

  useEffect(() => {
    let stop = false;
    void (async () => {
      const next = await connectBackend();
      if (stop) return;
      setBackend(next);
      const id = deviceId();
      const boot = await bootstrapDevice(id);
      if (stop) return;
      if (boot?.device) {
        setSettings((current) => ({
          ...current,
          displayName: boot.device.displayName,
          phone: boot.device.phone,
          note: boot.device.note,
          escalationDelayMs: boot.device.escalationDelayMs,
          persist48h: boot.device.persist48h,
        }));
        if (boot.device.contacts?.length) localStorage.setItem("vigiemorse.contacts", JSON.stringify(boot.device.contacts));
      }
      if (boot?.active) setAlert(boot.active);
      else if (next.mode === "local") {
        const cached = localStorage.getItem("vigiemorse.active");
        if (cached) {
          const found = await next.getAlert(cached);
          if (found?.liveTracking) setAlert(found);
        }
      }
      await flushQueue();
    })();
    return () => {
      stop = true;
    };
  }, []);

  useEffect(() => {
    void VigieNative.setArmed({ armed: settings.armed }).catch(() => undefined);
    const subscription = VigieNative.addListener("trigger", (event) => {
      if (event.source === "gadgetbridge" && !settingsRef.current.gadgetbridgeEnabled) return;
      pendingSend.current = { trigger: "manual", role: "victim" };
      setCancelUntil(Date.now() + CANCEL_WINDOW_MS);
    });
    return () => {
      void subscription.then((handle) => handle.remove());
    };
  }, [settings.armed]);

  useEffect(() => {
    if (!navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition(
      (pos) => setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      () => setPosition(null),
      { enableHighAccuracy: true, maximumAge: 4000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, []);

  useEffect(() => {
    if (!backend) return;
    const timer = window.setInterval(() => {
      if (backend.mode === "local") {
        const changed = backend.pump(Date.now());
        setAlert((current) => changed.find((item) => item.code === current?.code) ?? current);
      }
      const currentJourney = JSON.parse(localStorage.getItem(JOURNEY_KEY) || "null") as Journey | null;
      if (!currentJourney) return;
      const outcome = journeyOutcome(currentJourney, Date.now());
      if (outcome === "due" || outcome === "duress-due") {
        localStorage.setItem(JOURNEY_KEY, "null");
        setJourney(null);
        pendingSend.current = { trigger: "timer", role: "victim", duress: outcome === "duress-due" };
        setCancelUntil(Date.now() + CANCEL_WINDOW_MS);
      }
    }, 1000);
    const onOnline = () => void flushQueue();
    window.addEventListener("online", onOnline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", onOnline);
    };
  }, [backend]);

  useEffect(() => {
    if (!backend || !alert?.liveTracking) return;
    const timer = window.setInterval(() => {
      const coarse = coarseForPerimeter(here.lat, here.lng);
      const timestamp = new Date().toISOString();
      const fix = settingsRef.current.e2ePositions
        ? { lat: coarse.lat, lng: coarse.lng, accuracy: coarse.accuracy, timestamp }
        : { lat: here.lat, lng: here.lng, accuracy: here.accuracy, timestamp };
      void backend
        .pushLocation(alert.code, fix)
        .then(async (next) => {
          if (next) setAlert(next);
          const key = readSeal(alert.code);
          if (!key) return;
          const sealed = await sealBytes(await importSealKey(key), new TextEncoder().encode(JSON.stringify({ lat: here.lat, lng: here.lng, accuracy: here.accuracy })));
          await backend.addNote(alert.code, `position-scellee:${bytesToBase64(sealed)}`);
        })
        .catch(() => setNotice("Position en attente de réseau."));
    }, 5000);
    return () => window.clearInterval(timer);
  }, [backend, alert?.code, alert?.liveTracking, here.lat, here.lng]);

  useEffect(() => {
    if (!backend || !alert?.liveTracking) return;
    let stop = () => {};
    let cancelled = false;
    void startAmbientCapture((bytes, rms) => {
      const scream = isScream(rms, 0.02, settingsRef.current.sensitivity);
      void sealAudio(alert.code, bytes)
        .then((sealed) => backend.pushAudio(alert.code, sealed, new Date().toISOString(), false, scream))
        .catch(() => undefined);
    })
      .then((cleanup) => {
        if (cancelled) cleanup();
        else stop = cleanup;
      })
      .catch(() => setNotice("Micro non autorisé : le suivi GPS et les extraits de test restent disponibles."));
    return () => {
      cancelled = true;
      stop();
    };
  }, [backend, alert?.code, alert?.liveTracking]);

  useEffect(() => {
    if (!cancelUntil) return;
    const timer = window.setInterval(() => {
      if (Date.now() >= cancelUntil) {
        const pending = pendingSend.current ?? { trigger: "morse" as const, role: "victim" as const };
        const done = pendingDone.current;
        pendingSend.current = null;
        pendingDone.current = null;
        setCancelUntil(null);
        void sendAlert(pending).then(() => done?.());
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [cancelUntil]);

  useEffect(() => {
    const decision = shouldAutoArm({
      enabled: settings.autoArmEnabled,
      paused: settings.autoArmPaused,
      insideSafe: false,
    });
    if (decision === "arm" && !settings.armed) updateSettings({ armed: true, autoArmPaused: false });
  }, [settings.autoArmEnabled, settings.autoArmPaused, settings.armed]);

  useEffect(() => {
    if (!settings.rootBeaconAuto || !Capacitor.isNativePlatform()) return;
    void VigieNative.probeRoot()
      .then((result) => {
        if (result.rooted) setNotice("Root détecté. Le mode balise téléphone est actif, et ne fait rien si le Bluetooth le refuse.");
      })
      .catch(() => undefined);
  }, [settings.rootBeaconAuto]);

  function updateSettings(patch: Partial<Settings>) {
    const armedPatch = "armed" in patch && !("autoArmPaused" in patch) ? { ...patch, autoArmPaused: patch.armed === false } : patch;
    const next = { ...settingsRef.current, ...armedPatch };
    setSettings(next);
    if (!backend || backend.mode === "local") return;
    const contacts = loadContacts(next);
    void backend.saveProfile(deviceId(), {
      displayName: next.displayName,
      phone: next.phone,
      note: next.note,
      normalPin: patch.normalPin,
      duressPin: patch.duressPin,
      escalationDelayMs: next.escalationDelayMs,
      persist48h: next.persist48h,
      contacts,
    });
  }

  function loadContacts(current = settingsRef.current): TrustedContact[] {
    try {
      const stored = JSON.parse(localStorage.getItem("vigiemorse.contacts") || "null") as TrustedContact[] | null;
      if (stored?.length) return stored;
    } catch {
      /* défaut */
    }
    void current;
    return DEFAULT_CONTACTS;
  }

  async function sendAlert(input: { trigger: PublicAlert["trigger"]; role: PublicAlert["role"]; duress?: boolean }) {
    if (!backend) return;
    const current = settingsRef.current;
    const contacts = loadContacts(current);
    await backend.saveProfile(deviceId(), {
      displayName: current.displayName,
      phone: current.phone,
      note: current.note,
      normalPin: current.normalPin,
      duressPin: current.duressPin,
      escalationDelayMs: current.escalationDelayMs,
      persist48h: current.persist48h,
      contacts,
    });
    const coarse = coarseForPerimeter(here.lat, here.lng);
    const published = current.e2ePositions ? coarse : { lat: here.lat, lng: here.lng, accuracy: here.accuracy };
    let created = await backend.createAlert({
      trigger: input.trigger,
      role: input.role,
      duress: input.duress,
      origin: appOrigin(),
      displayName: current.displayName,
      phone: current.phone,
      note: current.note,
      contacts,
      persist48h: current.persist48h,
      delayMs: current.escalationDelayMs,
      normalPin: current.normalPin,
      duressPin: current.duressPin,
      lat: published.lat,
      lng: published.lng,
      accuracy: published.accuracy,
    });
    if (input.trigger === "community") {
      const escalated = await backend.escalate(created.code);
      if (escalated) created = escalated;
    }
    const seal = await createSealKey();
    localStorage.setItem(`vigiemorse.seal.${created.code}`, seal.raw);
    if (current.e2ePositions) {
      const precise = await sealBytes(seal.key, new TextEncoder().encode(JSON.stringify({ lat: here.lat, lng: here.lng, accuracy: here.accuracy })));
      await backend.addNote(created.code, `position-scellee:${bytesToBase64(precise)}`);
    }
    const fixes = readBeaconFixes();
    const url = `${appOrigin()}/watch/${created.code}#k=${encodeURIComponent(seal.raw)}`;
    const dispatched = await dispatchAlert({
      code: created.code,
      name: current.displayName,
      phone: current.phone,
      note: current.note,
      url,
      preciseLat: here.lat,
      preciseLng: here.lng,
      tagUrl: current.tagTrackUrl,
      beaconEnabled: current.beaconEnabled && current.channelsEnabled,
      beaconFixes: fixes,
      allowDirectCall: current.allowDirectCall,
      allowDirectSms: current.allowDirectSms,
      ntfyUrl: current.unifiedPushEnabled ? current.ntfyUrl : "",
      meshEnabled: current.meshEnabled && current.channelsEnabled,
      crowdEnabled: current.crowdEnabled && current.channelsEnabled,
      channelsEnabled: current.channelsEnabled,
      native: Capacitor.isNativePlatform(),
    }).catch(() => null);
    if (dispatched) {
      const noted = await backend.addNote(created.code, channelEvidence(dispatched.log));
      if (noted) created = noted;
    }
    setAlert(created);
    localStorage.setItem("vigiemorse.active", created.code);
    if (input.duress) setNotice("Écran anodin affiché. Le suivi continue pour vos proches.");
    else setNotice(`Alerte ${created.code} lancée.`);
    if (backend.mode === "local") setNotice((value) => `${value} Mode autonome : le lien fonctionne sur cet appareil, le SMS contient déjà la position.`);
  }

  async function closeWithPin(pin: string) {
    if (!backend || !alert) return "rejected" as const;
    const result = await backend.applyPin(alert.code, deviceId(), pin, {
      normal: settingsRef.current.normalPin,
      duress: settingsRef.current.duressPin,
    });
    if (result.alert) setAlert(result.alert);
    if (result.screen === "closed") setNotice("Alerte clôturée. L'historique reste consultable si la rétention 48 h est active.");
    if (result.screen === "decoy") setNotice("");
    return result.screen;
  }

  function submitCancelPin(pin: string) {
    const current = settingsRef.current;
    if (pin === current.normalPin) {
      pendingSend.current = null;
      pendingDone.current = null;
      setCancelUntil(null);
      setNotice("Déclenchement annulé. Aucun appel ni SMS n'est parti.");
      return;
    }
    if (pin === current.duressPin && current.duressPin !== current.normalPin) {
      pendingSend.current = null;
      pendingDone.current = null;
      setCancelUntil(null);
      void sendAlert({ trigger: "morse", role: "victim", duress: true });
      return;
    }
    setNotice("PIN incorrect.");
  }

  function confirmJourney(pin: string) {
    if (!journey) return "rejected" as const;
    if (pin === settingsRef.current.normalPin) {
      setJourney({ ...journey, confirmed: true, duress: false });
      return "ok" as const;
    }
    if (pin === settingsRef.current.duressPin && settingsRef.current.duressPin !== settingsRef.current.normalPin) {
      setJourney({ ...journey, confirmed: true, duress: true });
      return "duress" as const;
    }
    return "rejected" as const;
  }

  sendAlertRef.current = sendAlert;

  const value = useMemo<VigieValue>(
    () => ({
      ready: Boolean(backend),
      mode: backend?.mode ?? "local",
      settings,
      updateSettings,
      here,
      usingDemoPosition: position == null,
      alert,
      discreet: Boolean(alert?.duress && alert.liveTracking),
      notice,
      level,
      setLevel,
      registerTap: (fn) => {
        tapRef.current = fn;
        return () => {
          if (tapRef.current === fn) tapRef.current = () => {};
        };
      },
      pushTap: (at) => tapRef.current(at ?? performance.now()),
      playRhythm: () => {
        const rhythm = settingsRef.current.rhythm;
        if (!rhythm) return;
        const start = performance.now() + 80;
        const stamps = replaySafe(rhythm, start);
        sensorGate.pausedUntil = stamps[stamps.length - 1] + 400;
        stamps.forEach((stamp) => window.setTimeout(() => tapRef.current(stamp), Math.max(0, stamp - performance.now())));
      },
      onRhythmMatched: () => {
        navigator.vibrate?.([20, 40, 20]);
        pendingSend.current = { trigger: "morse", role: "victim" };
        setCancelUntil(Date.now() + CANCEL_WINDOW_MS);
      },
      cancelUntil,
      submitCancelPin,
      confirmSend: () => {
        const pending = pendingSend.current ?? { trigger: "morse" as const, role: "victim" as const };
        const done = pendingDone.current;
        pendingSend.current = null;
        pendingDone.current = null;
        setCancelUntil(null);
        void sendAlert(pending).then(() => done?.());
      },
      beginCountdown: (input, onSent) => {
        pendingSend.current = input;
        pendingDone.current = onSent ?? null;
        setCancelUntil(Date.now() + CANCEL_WINDOW_MS);
      },
      sendAlert,
      closeWithPin,
      escalate: async () => {
        if (!backend || !alert) return;
        const next = await backend.escalate(alert.code);
        if (next) setAlert(next);
      },
      sendTestClip: async () => {
        if (!backend || !alert) return;
        const bytes = await sealAudio(alert.code, toneWav());
        await backend.pushAudio(alert.code, bytes, new Date().toISOString(), true, false);
        const next = await backend.getAlert(alert.code);
        if (next) setAlert(next);
      },
      refresh: async () => {
        if (!backend || !alert) return;
        const next = await backend.getAlert(alert.code);
        if (next) setAlert(next);
      },
      journey,
      startJourney: (durationMs) => setJourney({ startedAt: Date.now(), durationMs, confirmed: false, duress: false }),
      confirmJourney,
      backend,
    }),
    [backend, settings, here, position, alert, notice, level, cancelUntil, journey],
  );

  return <VigieContext.Provider value={value}>{children}</VigieContext.Provider>;
}

function replaySafe(rhythm: RhythmTemplate, start: number) {
  const stamps = [start];
  let cursor = start;
  for (const ratio of rhythm.ratios) {
    cursor += ratio * 2400;
    stamps.push(cursor);
  }
  return stamps;
}

export function saveContacts(contacts: TrustedContact[]) {
  localStorage.setItem("vigiemorse.contacts", JSON.stringify(contacts));
}

export function readContacts(): TrustedContact[] {
  try {
    const stored = JSON.parse(localStorage.getItem("vigiemorse.contacts") || "null") as TrustedContact[] | null;
    return stored?.length ? stored : DEFAULT_CONTACTS.map((item) => ({ ...item }));
  } catch {
    return DEFAULT_CONTACTS.map((item) => ({ ...item }));
  }
}
