import { describe, expect, it } from "vitest";
import { channelEvidence, dispatchParallel, type ChannelAttempt } from "./dispatcher";

describe("répartiteur multi-canal", () => {
  it("tente tous les canaux en parallèle et journalise chaque accusé", async () => {
    const order: string[] = [];
    const attempts: ChannelAttempt[] = [
      {
        channel: "sms",
        dedupeKey: "sms:marie",
        available: true,
        send: async () => {
          order.push("sms");
          return { status: "sent", detail: "SMS préparé" };
        },
      },
      {
        channel: "ble",
        dedupeKey: "ble:mesh",
        available: true,
        send: async () => {
          order.push("ble");
          throw new Error("radio occupée");
        },
      },
      {
        channel: "meshtastic",
        dedupeKey: "meshtastic:lora",
        available: true,
        send: async () => {
          order.push("meshtastic");
          return { status: "acked", detail: "LoRa" };
        },
      },
      {
        channel: "wifi-direct",
        dedupeKey: "wifi:off",
        available: false,
        send: async () => {
          throw new Error("ne doit pas être appelé");
        },
      },
      {
        channel: "sms",
        dedupeKey: "sms:marie",
        available: true,
        send: async () => {
          throw new Error("doublon");
        },
      },
    ];
    const log = await dispatchParallel(attempts, 50);
    expect(order.sort()).toEqual(["ble", "meshtastic", "sms"]);
    expect(log.map((entry) => entry.status)).toEqual(["sent", "failed", "acked", "skipped", "duplicate"]);
    expect(channelEvidence(log)).toContain("meshtastic|acked|LoRa");
    expect(channelEvidence(log)).toContain("ble|failed|radio occupée");
  });
});
