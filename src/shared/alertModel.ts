import type { TrustedContact, EscalationState } from "./escalation";
import { acknowledgeEscalation, startEscalation, tickEscalation } from "./escalation";
import { gpsContent, sealEntry, type EvidenceEntry } from "./evidence";
import { nearest, isDispatchableHelper } from "./geo";
import { applyPin, isLocatable, openAlert, type AlertLife, type PinScreen, type PinSecrets } from "./session";
import { trustedSmsBody } from "./sms";
import { HELPER_REMINDER, type Helper } from "./demoData";

export interface PositionFix {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: string;
}

export interface SmsEntry {
  id: string;
  at: number;
  toName: string;
  toPhone: string;
  body: string;
  channel: "sms" | "community";
}

export interface ChatMessage {
  id: string;
  at: number;
  author: string;
  role: "victim" | "witness" | "helper" | "trusted" | "system";
  text: string;
}

export interface AckEntry {
  id: string;
  at: number;
  name: string;
  stopped: boolean;
}

export interface AudioRef {
  index: number;
  timestamp: string;
  contentHash: string;
  byteLength: number;
  demo: boolean;
}

export interface TargetedHelper {
  id: string;
  name: string;
  distanceKm: number;
  lat: number;
  lng: number;
}

export interface AlertRecord {
  code: string;
  deviceId: string;
  createdAt: number;
  trigger: "morse" | "timer" | "community" | "manual";
  role: "victim" | "witness";
  displayName: string;
  phone: string;
  note: string;
  apparentStatus: AlertLife["apparentStatus"];
  duress: boolean;
  liveTracking: boolean;
  consultableUntil: number;
  persist48h: boolean;
  closedAt?: number;
  positions: PositionFix[];
  evidence: EvidenceEntry[];
  chats: ChatMessage[];
  acks: AckEntry[];
  smsLog: SmsEntry[];
  community: boolean;
  targeted: TargetedHelper[];
  radiusKm: number;
  responder?: string;
  lastAudioAt?: string;
  audio: AudioRef[];
  escalation: EscalationState;
  contacts: TrustedContact[];
  origin: string;
  delayMs: number;
}

export type PublicAlert = Omit<AlertRecord, "deviceId">;

export function toPublic(alert: AlertRecord): PublicAlert {
  const { deviceId, ...rest } = alert;
  void deviceId;
  return rest;
}

export function lifeOf(alert: Pick<AlertRecord, "createdAt" | "apparentStatus" | "liveTracking" | "consultableUntil" | "duress" | "persist48h" | "closedAt">): AlertLife {
  return {
    startedAt: alert.createdAt,
    apparentStatus: alert.apparentStatus,
    liveTracking: alert.liveTracking,
    consultableUntil: alert.consultableUntil,
    duress: alert.duress,
    persist48h: alert.persist48h,
    closedAt: alert.closedAt,
  };
}

function withLife(alert: AlertRecord, life: AlertLife): AlertRecord {
  return {
    ...alert,
    apparentStatus: life.apparentStatus,
    duress: life.duress,
    liveTracking: life.liveTracking,
    consultableUntil: life.consultableUntil,
    persist48h: life.persist48h,
    closedAt: life.closedAt,
  };
}

function watchLink(alert: Pick<AlertRecord, "origin" | "code">): string {
  return `${alert.origin.replace(/\/$/, "")}/watch/${alert.code}`;
}

export function createAlert(input: {
  code: string;
  deviceId: string;
  now: number;
  trigger: AlertRecord["trigger"];
  role: AlertRecord["role"];
  displayName: string;
  phone: string;
  note: string;
  contacts: TrustedContact[];
  persist48h: boolean;
  origin: string;
  delayMs: number;
  lat?: number;
  lng?: number;
  accuracy?: number;
  duress?: boolean;
}): AlertRecord {
  const life = input.duress
    ? applyPin(openAlert(input.now, input.persist48h), "duress", { normal: "normal", duress: "duress" }, input.now).life
    : openAlert(input.now, input.persist48h);
  const openedAt = new Date(input.now).toISOString();
  let evidence = [
    sealEntry(null, {
      type: "meta",
      timestamp: openedAt,
      content: `alerte:${input.trigger}:${input.role}:${input.displayName}`,
      meta: "ouverture",
    }),
  ];
  const positions: PositionFix[] = [];
  if (input.lat != null && input.lng != null) {
    const fix: PositionFix = {
      lat: input.lat,
      lng: input.lng,
      accuracy: input.accuracy ?? 30,
      timestamp: openedAt,
    };
    positions.push(fix);
    evidence = [
      ...evidence,
      sealEntry(evidence[0], {
        type: "gps",
        timestamp: openedAt,
        content: gpsContent(fix.lat, fix.lng, fix.accuracy),
        meta: "gps",
      }),
    ];
  }
  const draft: AlertRecord = {
    code: input.code,
    deviceId: input.deviceId,
    createdAt: input.now,
    trigger: input.trigger,
    role: input.role,
    displayName: input.displayName,
    phone: input.phone,
    note: input.note,
    apparentStatus: life.apparentStatus,
    duress: life.duress,
    liveTracking: life.liveTracking,
    consultableUntil: life.consultableUntil,
    persist48h: life.persist48h,
    closedAt: life.closedAt,
    positions,
    evidence,
    chats: [],
    acks: [],
    smsLog: [],
    community: false,
    targeted: [],
    radiusKm: 0,
    audio: [],
    escalation: startEscalation(input.now),
    contacts: input.contacts,
    origin: input.origin,
    delayMs: input.delayMs,
  };
  return stepAlert(draft, input.now, []);
}

export function stepAlert(alert: AlertRecord, now: number, helpers: Helper[]): AlertRecord {
  const tick = tickEscalation(alert.escalation, alert.contacts, now, alert.delayMs);
  let next: AlertRecord = { ...alert, escalation: tick.state, smsLog: [...alert.smsLog] };
  const pos = next.positions.at(-1);
  for (const contact of tick.newlyNotified) {
    next.smsLog.push({
      id: crypto.randomUUID(),
      at: now,
      toName: contact.name,
      toPhone: contact.phone,
      channel: "sms",
      body: trustedSmsBody({
        name: alert.displayName,
        url: watchLink(alert),
        lat: pos?.lat,
        lng: pos?.lng,
      }),
    });
  }
  if (tick.communityStarted) next = engageCommunity(next, helpers, now);
  return next;
}

export function engageCommunity(alert: AlertRecord, helpers: Helper[], now: number): AlertRecord {
  if (alert.community) return alert;
  const pos = alert.positions.at(-1) ?? { lat: 48.8566, lng: 2.3522 };
  const pool = helpers.filter(isDispatchableHelper);
  const { ranked, radiusKm } = nearest(pos, pool, 50);
  return {
    ...alert,
    community: true,
    radiusKm,
    targeted: ranked.map((entry) => ({
      id: entry.item.id,
      name: entry.item.name,
      distanceKm: entry.distanceKm,
      lat: entry.item.lat,
      lng: entry.item.lng,
    })),
    escalation: { ...alert.escalation, communityNotified: true },
    chats: [
      ...alert.chats,
      { id: crypto.randomUUID(), at: now, author: "VigieMorse", role: "system", text: HELPER_REMINDER },
    ],
    smsLog: [
      ...alert.smsLog,
      {
        id: crypto.randomUUID(),
        at: now,
        toName: "Périmètre",
        toPhone: "",
        channel: "community",
        body: `Escalade communautaire : ${ranked.length} aidants vérifiés, rayon informatif ${radiusKm.toFixed(1)} km, sans plafond de distance.`,
      },
    ],
  };
}

export function addPosition(alert: AlertRecord, fix: PositionFix, now: number): { alert: AlertRecord; accepted: boolean } {
  if (!isLocatable(lifeOf(alert), now)) return { alert, accepted: false };
  const evidence = [
    ...alert.evidence,
    sealEntry(alert.evidence.at(-1) ?? null, {
      type: "gps",
      timestamp: fix.timestamp,
      content: gpsContent(fix.lat, fix.lng, fix.accuracy),
      meta: "gps",
    }),
  ];
  return { accepted: true, alert: { ...alert, positions: [...alert.positions, fix], evidence } };
}

export function addAudio(
  alert: AlertRecord,
  bytes: Uint8Array,
  timestamp: string,
  demo: boolean,
  now: number,
): { alert: AlertRecord; accepted: boolean } {
  if (!isLocatable(lifeOf(alert), now)) return { alert, accepted: false };
  const entry = sealEntry(alert.evidence.at(-1) ?? null, {
    type: "audio",
    timestamp,
    content: bytes,
    meta: demo ? "audio-test" : "audio",
  });
  return {
    accepted: true,
    alert: {
      ...alert,
      evidence: [...alert.evidence, entry],
      lastAudioAt: timestamp,
      audio: [
        ...alert.audio,
        { index: entry.index, timestamp, contentHash: entry.contentHash, byteLength: bytes.byteLength, demo },
      ],
    },
  };
}

export function applyAlertPin(alert: AlertRecord, pin: string, secrets: PinSecrets, now: number): { alert: AlertRecord; screen: PinScreen } {
  const effect = applyPin(lifeOf(alert), pin, secrets, now);
  if (effect.screen === "rejected") return { alert, screen: "rejected" };
  const stopped = effect.screen === "closed";
  return {
    screen: effect.screen,
    alert: {
      ...withLife(alert, effect.life),
      escalation: stopped ? { ...alert.escalation, stopped: true } : alert.escalation,
    },
  };
}

export function acknowledgeAlert(alert: AlertRecord, name: string, stopEscalation: boolean, now: number): AlertRecord {
  return {
    ...alert,
    responder: stopEscalation ? name : alert.responder,
    escalation: acknowledgeEscalation(alert.escalation, stopEscalation),
    acks: [...alert.acks, { id: crypto.randomUUID(), at: now, name, stopped: stopEscalation }],
    chats: [
      ...alert.chats,
      {
        id: crypto.randomUUID(),
        at: now,
        author: name,
        role: "trusted",
        text: stopEscalation ? `${name} a pris en charge l'alerte. L'escalade est arrêtée.` : `${name} a vu l'alerte. L'escalade continue.`,
      },
    ],
  };
}

export function addChat(alert: AlertRecord, author: string, role: ChatMessage["role"], text: string, now: number): AlertRecord {
  const trimmed = text.trim().slice(0, 500);
  if (!trimmed) return alert;
  return { ...alert, chats: [...alert.chats, { id: crypto.randomUUID(), at: now, author, role, text: trimmed }] };
}
