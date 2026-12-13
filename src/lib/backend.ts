import {
  acknowledgeAlert,
  addAudio,
  addNote,
  addChat,
  addPosition,
  applyAlertPin,
  createAlert,
  engageCommunity,
  stepAlert,
  toPublic,
  type AlertRecord,
  type PublicAlert,
} from "../shared/alertModel";
import { verifyChain } from "../shared/evidence";
import { randomCode } from "../shared/codes";
import {
  HELPERS,
  PLACES,
  type Helper,
  type SafePlace,
  type Verification,
} from "../shared/demoData";
import { isDispatchableHelper, nearest } from "../shared/geo";
import { buildZip } from "../shared/zip";
import type { TrustedContact } from "../shared/escalation";
import type { PinScreen } from "../shared/session";

const DB_KEY = "vigiemorse.local.v1";
const QUEUE_KEY = "vigiemorse.queue";
const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("vigiemorse");

export class OfflineError extends Error {
  constructor() {
    super("Hors réseau");
    this.name = "OfflineError";
  }
}

interface LocalDb {
  helpers: Helper[];
  places: SafePlace[];
  alerts: Record<string, AlertRecord>;
  verifications: Verification[];
}

export interface AlertDraft {
  code?: string;
  trigger: AlertRecord["trigger"];
  role: AlertRecord["role"];
  origin: string;
  displayName: string;
  phone: string;
  note: string;
  contacts: TrustedContact[];
  persist48h: boolean;
  delayMs: number;
  normalPin: string;
  duressPin: string;
  lat?: number;
  lng?: number;
  accuracy?: number;
  duress?: boolean;
}

export interface CommunityView {
  helpers: { item: Helper; distanceKm: number }[];
  places: { item: SafePlace; distanceKm: number }[];
  radiusKm: number;
  alerts: PublicAlert[];
}

export interface Backend {
  mode: "server" | "local";
  createAlert(draft: AlertDraft): Promise<PublicAlert>;
  getAlert(code: string): Promise<PublicAlert | null>;
  pushLocation(code: string, fix: { lat: number; lng: number; accuracy: number; timestamp: string }): Promise<PublicAlert | null>;
  pushAudio(code: string, bytes: Uint8Array, timestamp: string, demo: boolean, scream?: boolean): Promise<void>;
  addNote(code: string, text: string): Promise<PublicAlert | null>;
  applyPin(code: string, deviceId: string, pin: string, secrets: { normal: string; duress: string }): Promise<{ screen: PinScreen; alert: PublicAlert | null }>;
  ack(code: string, name: string, stopEscalation: boolean): Promise<PublicAlert | null>;
  chat(code: string, author: string, role: AlertRecord["chats"][number]["role"], text: string): Promise<PublicAlert | null>;
  escalate(code: string): Promise<PublicAlert | null>;
  community(lat: number, lng: number): Promise<CommunityView>;
  saveProfile(deviceId: string, body: Record<string, unknown>): Promise<void>;
  proposePlace(place: Omit<SafePlace, "id" | "status">): Promise<SafePlace>;
  setPlaceStatus(id: string, status: SafePlace["status"]): Promise<void>;
  submitVerification(body: Omit<Verification, "id" | "status" | "createdAt" | "updatedAt">): Promise<Verification>;
  verifications(deviceId: string): Promise<Verification[]>;
  setVerificationStatus(id: string, status: Verification["status"]): Promise<void>;
  subscribe(code: string, onAlert: (alert: PublicAlert) => void, onAudio: (audio: { timestamp: string; base64: string }) => void): () => void;
  exportEvidence(code: string): Promise<Blob>;
  pump(now: number): PublicAlert[];
  catalog(): Promise<{ helpers: Helper[]; places: SafePlace[] }>;
}

function seed(): LocalDb {
  return {
    helpers: HELPERS.map((item) => ({ ...item })),
    places: PLACES.map((item) => ({ ...item })),
    alerts: {},
    verifications: [],
  };
}

function loadDb(): LocalDb {
  try {
    const parsed = JSON.parse(localStorage.getItem(DB_KEY) || "") as LocalDb;
    parsed.helpers ||= seed().helpers;
    parsed.places ||= seed().places;
    parsed.alerts ||= {};
    parsed.verifications ||= [];
    return parsed;
  } catch {
    return seed();
  }
}

function saveDb(db: LocalDb) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function publish(alert: PublicAlert) {
  channel?.postMessage({ type: "alert", alert });
}

async function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("vigiemorse-audio", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("chunks");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idbPut(key: string, bytes: Uint8Array) {
  const db = await idb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("chunks", "readwrite");
    tx.objectStore("chunks").put(bytes, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function idbGet(key: string): Promise<Uint8Array | null> {
  const db = await idb();
  const value = await new Promise<Uint8Array | null>((resolve, reject) => {
    const tx = db.transaction("chunks", "readonly");
    const request = tx.objectStore("chunks").get(key);
    request.onsuccess = () => resolve((request.result as Uint8Array | undefined) ?? null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return value;
}

function remember(path: string, body: unknown) {
  const queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]") as { path: string; body: unknown }[];
  queue.push({ path, body });
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export async function flushQueue() {
  const queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]") as { path: string; body: unknown }[];
  const keep: typeof queue = [];
  for (const item of queue) {
    try {
      const response = await fetch(item.path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(item.body),
      });
      if (!response.ok && response.status >= 500) keep.push(item);
    } catch {
      keep.push(item);
    }
  }
  localStorage.setItem(QUEUE_KEY, JSON.stringify(keep));
}

async function http<T>(path: string, body?: unknown, method = "POST"): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new OfflineError();
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Requête refusée.");
  return data;
}

class LocalBackend implements Backend {
  mode = "local" as const;

  private write(db: LocalDb, alert?: AlertRecord) {
    saveDb(db);
    if (alert) publish(toPublic(alert));
  }

  async createAlert(draft: AlertDraft): Promise<PublicAlert> {
    const db = loadDb();
    const code = draft.code && !db.alerts[draft.code] ? draft.code : randomCode();
    const record = createAlert({ ...draft, code, deviceId: "local", now: Date.now() });
    db.alerts[code] = record;
    this.write(db, record);
    return toPublic(record);
  }

  async getAlert(code: string): Promise<PublicAlert | null> {
    const alert = loadDb().alerts[code];
    return alert ? toPublic(alert) : null;
  }

  async pushLocation(code: string, fix: { lat: number; lng: number; accuracy: number; timestamp: string }) {
    const db = loadDb();
    const current = db.alerts[code];
    if (!current) return null;
    const result = addPosition(current, fix, Date.now());
    if (result.accepted) this.write(db, (db.alerts[code] = result.alert));
    return toPublic(db.alerts[code]);
  }

  async addNote(code: string, text: string) {
    const db = loadDb();
    const current = db.alerts[code];
    if (!current) return null;
    db.alerts[code] = addNote(current, text, Date.now());
    this.write(db, db.alerts[code]);
    return toPublic(db.alerts[code]);
  }

  async pushAudio(code: string, bytes: Uint8Array, timestamp: string, demo: boolean, scream = false) {
    const db = loadDb();
    const current = db.alerts[code];
    if (!current) return;
    const result = addAudio(current, bytes, timestamp, demo, Date.now(), scream);
    if (!result.accepted) return;
    db.alerts[code] = result.alert;
    const ref = result.alert.audio.at(-1);
    if (ref) await idbPut(`${code}:${ref.index}`, bytes);
    this.write(db, result.alert);
    channel?.postMessage({ type: "audio", code, timestamp, base64: await blobBase64(bytes) });
  }

  async applyPin(code: string, _deviceId: string, pin: string, secrets: { normal: string; duress: string }) {
    const db = loadDb();
    const current = db.alerts[code];
    if (!current) return { screen: "rejected" as const, alert: null };
    const result = applyAlertPin(current, pin, secrets, Date.now());
    db.alerts[code] = result.alert;
    this.write(db, result.alert);
    return { screen: result.screen, alert: toPublic(result.alert) };
  }

  async ack(code: string, name: string, stopEscalation: boolean) {
    const db = loadDb();
    const current = db.alerts[code];
    if (!current) return null;
    db.alerts[code] = acknowledgeAlert(current, name, stopEscalation, Date.now());
    this.write(db, db.alerts[code]);
    return toPublic(db.alerts[code]);
  }

  async chat(code: string, author: string, role: AlertRecord["chats"][number]["role"], text: string) {
    const db = loadDb();
    const current = db.alerts[code];
    if (!current) return null;
    db.alerts[code] = addChat(current, author, role, text, Date.now());
    this.write(db, db.alerts[code]);
    return toPublic(db.alerts[code]);
  }

  async escalate(code: string) {
    const db = loadDb();
    const current = db.alerts[code];
    if (!current) return null;
    db.alerts[code] = engageCommunity(current, db.helpers, Date.now());
    this.write(db, db.alerts[code]);
    return toPublic(db.alerts[code]);
  }

  async community(lat: number, lng: number): Promise<CommunityView> {
    const db = loadDb();
    const helpers = nearest({ lat, lng }, db.helpers.filter(isDispatchableHelper), 50);
    const places = nearest({ lat, lng }, db.places.filter((place) => place.status === "verified"), 50);
    const alerts = Object.values(db.alerts).filter((alert) => alert.community).map(toPublic);
    return { helpers: helpers.ranked, places: places.ranked, radiusKm: helpers.radiusKm, alerts };
  }

  async saveProfile() {}

  async proposePlace(place: Omit<SafePlace, "id" | "status">) {
    const db = loadDb();
    const created: SafePlace = { ...place, id: crypto.randomUUID(), status: "pending" };
    db.places.push(created);
    saveDb(db);
    return created;
  }

  async setPlaceStatus(id: string, status: SafePlace["status"]) {
    const db = loadDb();
    const place = db.places.find((item) => item.id === id);
    if (place) place.status = status;
    saveDb(db);
  }

  async submitVerification(body: Omit<Verification, "id" | "status" | "createdAt" | "updatedAt">) {
    const db = loadDb();
    const now = Date.now();
    const record: Verification = { ...body, id: crypto.randomUUID(), status: "pending", createdAt: now, updatedAt: now };
    db.verifications.push(record);
    saveDb(db);
    return record;
  }

  async verifications(deviceId: string) {
    return loadDb().verifications.filter((item) => item.deviceId === deviceId);
  }

  async setVerificationStatus(id: string, status: Verification["status"]) {
    const db = loadDb();
    const record = db.verifications.find((item) => item.id === id);
    if (!record) return;
    record.status = status;
    record.updatedAt = Date.now();
    if (status === "verified") {
      db.helpers.push({
        id: `user-${record.id}`,
        name: record.legalName,
        city: "Profil vérifié",
        lat: record.lat,
        lng: record.lng,
        status: "verified",
        note: "Identité vérifiée sur cet appareil",
      });
    }
    saveDb(db);
  }

  subscribe(code: string, onAlert: (alert: PublicAlert) => void, onAudio: (audio: { timestamp: string; base64: string }) => void) {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; code?: string; alert?: PublicAlert; timestamp?: string; base64?: string };
      if (data.type === "alert" && data.alert?.code === code) onAlert(data.alert);
      if (data.type === "audio" && data.code === code && data.timestamp) onAudio({ timestamp: data.timestamp, base64: data.base64 || "" });
    };
    channel?.addEventListener("message", onMessage);
    const onStorage = () => {
      const alert = loadDb().alerts[code];
      if (alert) onAlert(toPublic(alert));
    };
    window.addEventListener("storage", onStorage);
    return () => {
      channel?.removeEventListener("message", onMessage);
      window.removeEventListener("storage", onStorage);
    };
  }

  async exportEvidence(code: string) {
    const alert = loadDb().alerts[code];
    if (!alert) throw new Error("Dossier introuvable.");
    const manifest = {
      code,
      algorithm: "SHA-256",
      verified: verifyChain(alert.evidence).valid,
      entries: alert.evidence,
      files: alert.audio.map((item) => ({ name: `audio-${item.index}.wav`, contentHash: item.contentHash, demo: item.demo })),
    };
    const files = [{ name: "manifest.json", data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)) }];
    for (const item of alert.audio) {
      const bytes = await idbGet(`${code}:${item.index}`);
      if (bytes) files.push({ name: `audio-${item.index}.wav`, data: Uint8Array.from(bytes) });
    }
    const zip = buildZip(files);
    return new Blob([zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength) as ArrayBuffer], { type: "application/zip" });
  }

  pump(now: number) {
    const db = loadDb();
    const changed: PublicAlert[] = [];
    for (const alert of Object.values(db.alerts)) {
      if (alert.escalation.stopped || alert.escalation.communityNotified || !alert.liveTracking) continue;
      const next = stepAlert(alert, now, db.helpers);
      if (next.smsLog.length !== alert.smsLog.length || next.community !== alert.community) {
        db.alerts[alert.code] = next;
        changed.push(toPublic(next));
        publish(toPublic(next));
      }
    }
    if (changed.length) saveDb(db);
    return changed;
  }

  async catalog() {
    const db = loadDb();
    return { helpers: db.helpers, places: db.places };
  }
}

class RemoteBackend implements Backend {
  mode = "server" as const;
  private local = new LocalBackend();

  async createAlert(draft: AlertDraft) {
    const code = draft.code || randomCode();
    const body = { ...draft, code, deviceId: localStorage.getItem("vigiemorse.device") };
    try {
      const data = await http<{ alert: PublicAlert }>("/api/alerts", body);
      return data.alert;
    } catch (error) {
      if (!(error instanceof OfflineError)) throw error;
      remember("/api/alerts", body);
      return this.local.createAlert({ ...draft, code });
    }
  }

  async getAlert(code: string) {
    try {
      const data = await http<{ alert: PublicAlert }>(`/api/alerts/${code}`, undefined, "GET");
      return data.alert;
    } catch (error) {
      if (error instanceof OfflineError) return this.local.getAlert(code);
      if (error instanceof Error && error.message.includes("introuvable")) return this.local.getAlert(code);
      return null;
    }
  }

  async pushLocation(code: string, fix: { lat: number; lng: number; accuracy: number; timestamp: string }) {
    try {
      const data = await http<{ alert: PublicAlert }>(`/api/alerts/${code}/location`, fix);
      return data.alert;
    } catch (error) {
      if (!(error instanceof OfflineError)) throw error;
      remember(`/api/alerts/${code}/location`, fix);
      return this.local.pushLocation(code, fix);
    }
  }

  async addNote(code: string, text: string) {
    try {
      const data = await http<{ alert: PublicAlert }>(`/api/alerts/${code}/note`, { text });
      return data.alert;
    } catch (error) {
      if (!(error instanceof OfflineError)) throw error;
      return this.local.addNote(code, text);
    }
  }

  async pushAudio(code: string, bytes: Uint8Array, timestamp: string, demo: boolean, scream = false) {
    const body = { timestamp, demo, scream, base64: await blobBase64(bytes) };
    try {
      await http(`/api/alerts/${code}/audio`, body);
    } catch (error) {
      if (!(error instanceof OfflineError)) throw error;
      await this.local.pushAudio(code, bytes, timestamp, demo, scream);
    }
  }

  async applyPin(code: string, deviceId: string, pin: string, secrets: { normal: string; duress: string }) {
    try {
      return await http<{ screen: PinScreen; alert: PublicAlert }>(`/api/alerts/${code}/pin`, { deviceId, pin });
    } catch (error) {
      if (!(error instanceof OfflineError)) throw error;
      return this.local.applyPin(code, deviceId, pin, secrets);
    }
  }

  async ack(code: string, name: string, stopEscalation: boolean) {
    const data = await http<{ alert: PublicAlert }>(`/api/alerts/${code}/ack`, { name, stopEscalation });
    return data.alert;
  }

  async chat(code: string, author: string, role: AlertRecord["chats"][number]["role"], text: string) {
    const data = await http<{ alert: PublicAlert }>(`/api/alerts/${code}/chat`, { author, role, text });
    return data.alert;
  }

  async escalate(code: string) {
    const data = await http<{ alert: PublicAlert }>(`/api/alerts/${code}/community`, {});
    return data.alert;
  }

  async community(lat: number, lng: number) {
    try {
      return await http<CommunityView>(`/api/community?lat=${lat}&lng=${lng}`, undefined, "GET");
    } catch {
      return this.local.community(lat, lng);
    }
  }

  async saveProfile(deviceId: string, body: Record<string, unknown>) {
    try {
      await http("/api/profile", { deviceId, ...body }, "PUT");
    } catch (error) {
      if (!(error instanceof OfflineError)) throw error;
    }
  }

  async proposePlace(place: Omit<SafePlace, "id" | "status">) {
    try {
      const data = await http<{ place: SafePlace }>("/api/places", place);
      return data.place;
    } catch {
      return this.local.proposePlace(place);
    }
  }

  async setPlaceStatus(id: string, status: SafePlace["status"]) {
    try {
      await http(`/api/places/${id}/status`, { status });
    } catch {
      await this.local.setPlaceStatus(id, status);
    }
  }

  async submitVerification(body: Omit<Verification, "id" | "status" | "createdAt" | "updatedAt">) {
    try {
      const data = await http<{ verification: Verification }>("/api/verification", body);
      return data.verification;
    } catch {
      return this.local.submitVerification(body);
    }
  }

  async verifications(deviceId: string) {
    try {
      const data = await http<{ verifications: Verification[] }>(`/api/verification?deviceId=${deviceId}`, undefined, "GET");
      return data.verifications;
    } catch {
      return this.local.verifications(deviceId);
    }
  }

  async setVerificationStatus(id: string, status: Verification["status"]) {
    try {
      await http(`/api/verification/${id}/status`, { status });
    } catch {
      await this.local.setVerificationStatus(id, status);
    }
  }

  subscribe(code: string, onAlert: (alert: PublicAlert) => void, onAudio: (audio: { timestamp: string; base64: string }) => void) {
    const stopLocal = this.local.subscribe(code, onAlert, onAudio);
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const socket = new WebSocket(`${proto}://${location.host}/ws`);
    socket.onopen = () => socket.send(JSON.stringify({ type: "subscribe", code }));
    socket.onmessage = (event) => {
      const data = JSON.parse(String(event.data)) as { type?: string; code?: string; alert?: PublicAlert; timestamp?: string; base64?: string };
      if (data.type === "alert" && data.alert?.code === code) onAlert(data.alert);
      if (data.type === "audio" && data.code === code && data.timestamp && data.base64) onAudio({ timestamp: data.timestamp, base64: data.base64 });
    };
    const poll = window.setInterval(() => {
      void this.getAlert(code).then((alert) => {
        if (alert) onAlert(alert);
      });
    }, 4000);
    return () => {
      stopLocal();
      window.clearInterval(poll);
      socket.close();
    };
  }

  async exportEvidence(code: string) {
    const response = await fetch(`/api/alerts/${code}/export`);
    if (!response.ok) return this.local.exportEvidence(code);
    return response.blob();
  }

  pump() {
    return [];
  }

  async catalog() {
    try {
      return await http<{ helpers: Helper[]; places: SafePlace[] }>("/api/helpers", undefined, "GET");
    } catch {
      return this.local.catalog();
    }
  }
}

async function blobBase64(bytes: Uint8Array): Promise<string> {
  let binary = "";
  const size = 0x8000;
  for (let i = 0; i < bytes.length; i += size) binary += String.fromCharCode(...bytes.subarray(i, i + size));
  return btoa(binary);
}

export async function connectBackend(): Promise<Backend> {
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 800);
    const response = await fetch("/api/health", { signal: ctrl.signal });
    window.clearTimeout(timer);
    if (!response.ok) return new LocalBackend();
    return new RemoteBackend();
  } catch {
    return new LocalBackend();
  }
}

export async function bootstrapDevice(deviceId: string) {
  try {
    return await http<{
      device: {
        displayName: string;
        phone: string;
        note: string;
        escalationDelayMs: number;
        persist48h: boolean;
        contacts: TrustedContact[];
      };
      active: PublicAlert | null;
    }>("/api/bootstrap", { deviceId });
  } catch {
    return null;
  }
}
