import fs from "node:fs";
import path from "node:path";
import {
  acknowledgeAlert,
  addAudio,
  addNote,
  addChat,
  addPosition,
  applyAlertPin,
  createAlert,
  engageCommunity,
  lifeOf,
  stepAlert,
  toPublic,
  type AlertRecord,
  type PositionFix,
  type PublicAlert,
} from "../../src/shared/alertModel";
import { isValidCode } from "../../src/shared/codes";
import {
  CITIES,
  DEFAULT_CONTACTS,
  DEFAULT_PROFILE,
  HELPERS,
  PLACES,
  type DemoCity,
  type Helper,
  type SafePlace,
  type Verification,
} from "../../src/shared/demoData";
import { sortedContacts, type TrustedContact } from "../../src/shared/escalation";
import { isDispatchableHelper, nearest } from "../../src/shared/geo";
import { hashPin } from "../../src/shared/sha256";
import { isConsultable, type PinScreen } from "../../src/shared/session";
import { buildZip } from "../../src/shared/zip";
import { verifyChain } from "../../src/shared/evidence";

export interface Device {
  id: string;
  displayName: string;
  phone: string;
  note: string;
  normalHash: string;
  duressHash: string;
  escalationDelayMs: number;
  persist48h: boolean;
  contacts: TrustedContact[];
  createdAt: number;
}

interface Database {
  devices: Record<string, Device>;
  helpers: Helper[];
  places: SafePlace[];
  alerts: Record<string, AlertRecord>;
  verifications: Verification[];
}

export interface ProfilePatch {
  displayName?: string;
  phone?: string;
  note?: string;
  normalPin?: string;
  duressPin?: string;
  escalationDelayMs?: number;
  persist48h?: boolean;
  contacts?: TrustedContact[];
}

function emptyDb(): Database {
  return {
    devices: {},
    helpers: HELPERS.map((helper) => ({ ...helper })),
    places: PLACES.map((place) => ({ ...place })),
    alerts: {},
    verifications: [],
  };
}

export class Store {
  private db: Database;

  constructor(
    private file: string,
    private audioDir: string,
  ) {
    this.db = this.read();
  }

  private read(): Database {
    try {
      const parsed = JSON.parse(fs.readFileSync(this.file, "utf8")) as Database;
      if (!parsed.helpers?.length) parsed.helpers = emptyDb().helpers;
      if (!parsed.places?.length) parsed.places = emptyDb().places;
      parsed.devices ??= {};
      parsed.alerts ??= {};
      parsed.verifications ??= [];
      return parsed;
    } catch {
      const db = emptyDb();
      this.db = db;
      this.save();
      return db;
    }
  }

  private save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2));
    fs.renameSync(tmp, this.file);
  }

  bootstrap(deviceId: string): { device: Device; active: PublicAlert | null } {
    let device = this.db.devices[deviceId];
    if (!device) {
      const now = Date.now();
      device = {
        id: deviceId,
        displayName: DEFAULT_PROFILE.displayName,
        phone: DEFAULT_PROFILE.phone,
        note: DEFAULT_PROFILE.note,
        normalHash: hashPin("1234", deviceId),
        duressHash: hashPin("0000", deviceId),
        escalationDelayMs: DEFAULT_PROFILE.escalationDelayMs,
        persist48h: DEFAULT_PROFILE.persist48h,
        contacts: DEFAULT_CONTACTS.map((contact) => ({ ...contact })),
        createdAt: now,
      };
      this.db.devices[deviceId] = device;
      this.save();
    }
    return { device, active: this.activeFor(deviceId) };
  }

  updateProfile(deviceId: string, patch: ProfilePatch): Device {
    const { device } = this.bootstrap(deviceId);
    if (patch.displayName?.trim()) device.displayName = patch.displayName.trim().slice(0, 80);
    if (patch.phone?.trim()) device.phone = patch.phone.trim().slice(0, 20);
    if (patch.note != null) device.note = patch.note.trim().slice(0, 280);
    if (patch.normalPin && /^\d{4,8}$/.test(patch.normalPin)) device.normalHash = hashPin(patch.normalPin, deviceId);
    if (patch.duressPin && /^\d{4,8}$/.test(patch.duressPin)) device.duressHash = hashPin(patch.duressPin, deviceId);
    if (patch.escalationDelayMs && patch.escalationDelayMs >= 15_000 && patch.escalationDelayMs <= 180_000) {
      device.escalationDelayMs = patch.escalationDelayMs;
    }
    if (typeof patch.persist48h === "boolean") device.persist48h = patch.persist48h;
    if (patch.contacts) device.contacts = sortedContacts(patch.contacts.filter((c) => c.name.trim() && c.phone.trim()));
    this.save();
    return device;
  }

  activeFor(deviceId: string): PublicAlert | null {
    const now = Date.now();
    const own = Object.values(this.db.alerts)
      .filter((alert) => alert.deviceId === deviceId)
      .sort((a, b) => b.createdAt - a.createdAt);
    const live = own.find((alert) => alert.liveTracking && isConsultable(lifeOf(alert), now));
    const visible = own.find((alert) => isConsultable(lifeOf(alert), now));
    const pick = live ?? visible;
    return pick ? toPublic(pick) : null;
  }

  createAlert(input: {
    deviceId: string;
    code: string;
    now?: number;
    trigger: AlertRecord["trigger"];
    role: AlertRecord["role"];
    origin: string;
    lat?: number;
    lng?: number;
    accuracy?: number;
    duress?: boolean;
  }): PublicAlert {
    if (!isValidCode(input.code)) throw new Error("Code d'alerte invalide.");
    if (this.db.alerts[input.code]) throw new Error("Ce code est déjà utilisé.");
    const { device } = this.bootstrap(input.deviceId);
    const record = createAlert({
      code: input.code,
      deviceId: input.deviceId,
      now: input.now ?? Date.now(),
      trigger: input.trigger,
      role: input.role,
      displayName: device.displayName,
      phone: device.phone,
      note: device.note,
      contacts: device.contacts,
      persist48h: device.persist48h,
      origin: input.origin,
      delayMs: device.escalationDelayMs,
      lat: input.lat,
      lng: input.lng,
      accuracy: input.accuracy,
      duress: input.duress,
    });
    this.db.alerts[record.code] = record;
    this.save();
    return toPublic(record);
  }

  getAlert(code: string): PublicAlert | null {
    const alert = this.db.alerts[code];
    if (!alert) return null;
    if (!isConsultable(lifeOf(alert), Date.now()) && alert.apparentStatus !== "active") return null;
    return toPublic(alert);
  }

  private mutate(code: string, update: (alert: AlertRecord) => AlertRecord): PublicAlert {
    const current = this.db.alerts[code];
    if (!current) throw new Error("Alerte introuvable.");
    const next = update(current);
    this.db.alerts[code] = next;
    this.save();
    return toPublic(next);
  }

  addPosition(code: string, fix: PositionFix, now = Date.now()): { alert: PublicAlert; accepted: boolean } {
    const current = this.db.alerts[code];
    if (!current) throw new Error("Alerte introuvable.");
    const result = addPosition(current, fix, now);
    if (result.accepted) {
      this.db.alerts[code] = result.alert;
      this.save();
    }
    return { alert: toPublic(this.db.alerts[code]), accepted: result.accepted };
  }

  addNote(code: string, text: string, now = Date.now()): PublicAlert {
    return this.mutate(code, (alert) => addNote(alert, text, now));
  }

  addAudio(code: string, bytes: Uint8Array, timestamp: string, demo: boolean, now = Date.now(), scream = false): PublicAlert {
    const current = this.db.alerts[code];
    if (!current) throw new Error("Alerte introuvable.");
    if (current.audio.length >= 200) throw new Error("Coffre audio plein pour cette session.");
    const result = addAudio(current, bytes, timestamp, demo, now, scream);
    if (!result.accepted) throw new Error("Le suivi en direct est terminé.");
    this.db.alerts[code] = result.alert;
    const dir = path.join(this.audioDir, code);
    fs.mkdirSync(dir, { recursive: true });
    const ref = result.alert.audio.at(-1);
    if (ref) fs.writeFileSync(path.join(dir, `${ref.index}.wav`), bytes);
    this.save();
    return toPublic(result.alert);
  }

  readAudio(code: string, index: number): Buffer | null {
    const file = path.join(this.audioDir, code, `${index}.wav`);
    try {
      return fs.readFileSync(file);
    } catch {
      return null;
    }
  }

  applyPin(code: string, deviceId: string, pin: string, now = Date.now()): { screen: PinScreen; alert: PublicAlert } {
    const current = this.db.alerts[code];
    if (!current) throw new Error("Alerte introuvable.");
    if (current.deviceId !== deviceId) throw new Error("Ce code ne correspond pas à cet appareil.");
    const device = this.db.devices[deviceId];
    if (!device) throw new Error("Appareil inconnu.");
    const result = applyAlertPin(
      current,
      hashPin(pin, deviceId),
      { normal: device.normalHash, duress: device.duressHash },
      now,
    );
    this.db.alerts[code] = result.alert;
    this.save();
    return { screen: result.screen, alert: toPublic(result.alert) };
  }

  acknowledge(code: string, name: string, stopEscalation: boolean, now = Date.now()): PublicAlert {
    return this.mutate(code, (alert) => acknowledgeAlert(alert, name.trim().slice(0, 80) || "Proche", stopEscalation, now));
  }

  chat(code: string, author: string, role: AlertRecord["chats"][number]["role"], text: string, now = Date.now()): PublicAlert {
    return this.mutate(code, (alert) => addChat(alert, author.trim().slice(0, 80) || "Anonyme", role, text, now));
  }

  escalate(code: string, now = Date.now()): PublicAlert {
    return this.mutate(code, (alert) => engageCommunity(alert, this.db.helpers, now));
  }

  tick(now = Date.now()): PublicAlert[] {
    const changed: PublicAlert[] = [];
    for (const alert of Object.values(this.db.alerts)) {
      if (alert.escalation.stopped || alert.escalation.communityNotified || !alert.liveTracking) continue;
      const next = stepAlert(alert, now, this.db.helpers);
      if (next.smsLog.length !== alert.smsLog.length || next.community !== alert.community) {
        this.db.alerts[alert.code] = next;
        changed.push(toPublic(next));
      }
    }
    if (changed.length) this.save();
    return changed;
  }

  community(lat: number, lng: number) {
    const now = Date.now();
    const helpers = nearest({ lat, lng }, this.db.helpers.filter(isDispatchableHelper), 50);
    const places = nearest(
      { lat, lng },
      this.db.places.filter((place) => place.status === "verified"),
      50,
    );
    const alerts = Object.values(this.db.alerts)
      .filter((alert) => alert.community && isConsultable(lifeOf(alert), now))
      .map(toPublic);
    return { helpers: helpers.ranked, places: places.ranked, radiusKm: helpers.radiusKm, alerts };
  }

  proposePlace(input: Omit<SafePlace, "id" | "status">): SafePlace {
    const place: SafePlace = { ...input, id: crypto.randomUUID(), status: "pending" };
    this.db.places.push(place);
    this.save();
    return place;
  }

  setPlaceStatus(id: string, status: SafePlace["status"]): SafePlace {
    const place = this.db.places.find((item) => item.id === id);
    if (!place) throw new Error("Lieu introuvable.");
    place.status = status;
    this.save();
    return place;
  }

  submitVerification(input: Omit<Verification, "id" | "status" | "createdAt" | "updatedAt">): Verification {
    const now = Date.now();
    const record: Verification = { ...input, id: crypto.randomUUID(), status: "pending", createdAt: now, updatedAt: now };
    this.db.verifications.push(record);
    this.save();
    return record;
  }

  verificationsFor(deviceId: string): Verification[] {
    return this.db.verifications.filter((item) => item.deviceId === deviceId);
  }

  setVerificationStatus(id: string, status: Verification["status"]): Verification {
    const record = this.db.verifications.find((item) => item.id === id);
    if (!record) throw new Error("Dossier introuvable.");
    record.status = status;
    record.updatedAt = Date.now();
    if (status === "verified" && !this.db.helpers.some((helper) => helper.id === `user-${record.id}`)) {
      this.db.helpers.push({
        id: `user-${record.id}`,
        name: record.legalName,
        city: "Profil vérifié",
        lat: record.lat,
        lng: record.lng,
        status: "verified",
        note: "Identité vérifiée dans la démonstration",
      });
    }
    if (status === "banned" || status === "reported") {
      const helper = this.db.helpers.find((item) => item.id === `user-${record.id}`);
      if (helper) helper.status = status;
    }
    this.save();
    return record;
  }

  helpers(): Helper[] {
    return this.db.helpers;
  }

  places(): SafePlace[] {
    return this.db.places;
  }

  exportZip(code: string): Uint8Array | null {
    const alert = this.db.alerts[code];
    if (!alert) return null;
    const manifest = {
      code: alert.code,
      algorithm: "SHA-256",
      verified: verifyChain(alert.evidence).valid,
      displayName: alert.displayName,
      entries: alert.evidence,
      files: alert.audio.map((item) => ({
        name: `audio-${item.index}.wav`,
        contentHash: item.contentHash,
        timestamp: item.timestamp,
        demo: item.demo,
      })),
    };
    const files = [
      { name: "manifest.json", data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)) },
    ];
    for (const item of alert.audio) {
      const bytes = this.readAudio(code, item.index);
      if (bytes) files.push({ name: `audio-${item.index}.wav`, data: new Uint8Array(bytes) });
    }
    return buildZip(files);
  }
}

export function demoCity(city: DemoCity) {
  return CITIES[city];
}
