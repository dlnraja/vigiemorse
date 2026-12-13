import { VigieNative } from "./native";
import { bytesToBase64 } from "../shared/e2e";
import { channelEvidence, dispatchParallel, type ChannelLogEntry } from "../shared/dispatcher";
import { encodeMesh } from "../shared/mesh";
import { encodeToRadio, MESHTASTIC_SERVICE, MESHTASTIC_TO_RADIO, meshtasticAlertText } from "../shared/meshtastic";
import { briarIntent, briarText, findHubIntent, findMyUrl } from "../shared/offgrid";
import { injectBeaconFixes, type BeaconFix } from "../shared/beacon";
import { sms114Body, trustedSmsBody } from "../shared/sms";

export interface DispatchInput {
  code: string;
  name: string;
  phone: string;
  note: string;
  url: string;
  preciseLat: number;
  preciseLng: number;
  tagUrl?: string;
  beaconEnabled: boolean;
  beaconFixes: BeaconFix[];
  allowDirectCall: boolean;
  allowDirectSms: boolean;
  ntfyUrl?: string;
  native: boolean;
  meshEnabled?: boolean;
  crowdEnabled?: boolean;
  channelsEnabled?: boolean;
}

export async function dispatchAlert(input: DispatchInput): Promise<{ log: ChannelLogEntry[]; dossier: string; sms114: string }> {
  const mesh = encodeMesh({ code: input.code, lat: input.preciseLat, lng: input.preciseLng, ttl: 4 });
  const text = meshtasticAlertText({ code: input.code, name: input.name, lat: input.preciseLat, lng: input.preciseLng });
  const contactSms = trustedSmsBody({ name: input.name, url: input.url, tagUrl: input.tagUrl });
  const sms114 = sms114Body({ name: input.name, url: input.url, lat: input.preciseLat, lng: input.preciseLng });
  const channels = input.channelsEnabled !== false;
  const meshOn = channels && input.meshEnabled !== false;
  const crowdOn = channels && input.crowdEnabled !== false;
  const bleAvailable = (meshOn || crowdOn) && (input.native || (typeof navigator !== "undefined" && "bluetooth" in navigator));
  const log = await dispatchParallel([
    {
      channel: "sms",
      dedupeKey: "sms",
      available: true,
      send: async () => {
        if (input.native && input.allowDirectSms) {
          const result = await VigieNative.sendSms({ number: input.phone, body: contactSms, allow: true });
          return { status: result.status === "sent" ? "sent" : "failed", detail: "SMS direct" };
        }
        return { status: "sent", detail: "lien sms: préparé" };
      },
    },
    {
      channel: "appel",
      dedupeKey: "appel",
      available: true,
      send: async () => {
        if (input.native && input.allowDirectCall) {
          const result = await VigieNative.placeCall({ number: input.phone, allow: true });
          return { status: result.status === "sent" ? "sent" : "failed", detail: "appel direct" };
        }
        return { status: "sent", detail: "lien tel: préparé" };
      },
    },
    {
      channel: "ble",
      dedupeKey: "ble",
      available: bleAvailable,
      send: async () => {
        if (!input.native) return { status: "sent", detail: "Web Bluetooth disponible, annonce à lancer depuis Relais" };
        const result = await VigieNative.advertise({ payload: bytesToBase64(mesh) });
        return { status: "sent", detail: result.mode };
      },
    },
    {
      channel: "wifi-direct",
      dedupeKey: "wifi-direct",
      available: crowdOn && input.native,
      send: async () => {
        const result = await VigieNative.startWifiDirect();
        const aware = await VigieNative.startAware().catch(() => ({ mode: "unavailable" }));
        return { status: "sent", detail: `${result.mode}:${result.peers ?? 0};${aware.mode}` };
      },
    },
    {
      channel: "meshtastic",
      dedupeKey: "meshtastic",
      available: meshOn && (input.native || (typeof navigator !== "undefined" && "bluetooth" in navigator)),
      send: async () => {
        const frame = encodeToRadio(text, Date.now() & 0xffff, 3);
        const bluetooth = (navigator as Navigator & { bluetooth?: { requestDevice?: unknown } }).bluetooth;
        if (!input.native && bluetooth?.requestDevice) {
          return { status: "sent", detail: `trame ${frame.length} octets prête pour ${MESHTASTIC_SERVICE}/${MESHTASTIC_TO_RADIO}` };
        }
        return { status: "sent", detail: "trame LoRa préparée" };
      },
    },
    {
      channel: "briar",
      dedupeKey: "briar",
      available: channels && input.native,
      send: async () => ({ status: "sent", detail: briarIntent(briarText({ code: input.code, url: input.url, note: input.note })).slice(0, 80) }),
    },
    {
      channel: "unifiedpush",
      dedupeKey: "unifiedpush",
      available: channels && Boolean(input.ntfyUrl),
      send: async () => {
        await fetch(input.ntfyUrl!, { method: "POST", body: contactSms });
        return { status: "sent", detail: "ntfy" };
      },
    },
    {
      channel: "find-my",
      dedupeKey: "find-my",
      available: input.beaconEnabled,
      send: async () => {
        const count = input.beaconFixes.filter((fix) => fix.source === "find-my").length;
        if (!count) return { status: "failed", detail: "module actif, aucune position de balise" };
        return { status: "sent", detail: `${count} position(s) injectée(s), pas d'émission téléphone` };
      },
    },
    {
      channel: "find-hub",
      dedupeKey: "find-hub",
      available: input.beaconEnabled,
      send: async () => ({ status: "sent", detail: "pont Find Hub si configuré, pas d'émission téléphone" }),
    },
    {
      channel: "tag-link",
      dedupeKey: "tag-link",
      available: Boolean(input.tagUrl),
      send: async () => ({ status: "sent", detail: input.tagUrl! }),
    },
  ]);
  const dossier = injectBeaconFixes(contactSms, input.beaconEnabled ? input.beaconFixes : [], input.tagUrl);
  return { log, dossier, sms114 };
}

export { channelEvidence, findMyUrl, findHubIntent };
