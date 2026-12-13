import { describe, expect, it } from "vitest";
import { createAlert, stepAlert } from "./alertModel";
import { DEFAULT_CONTACTS } from "./demoData";

const base = {
  code: "VGM-4K9P",
  deviceId: "dev",
  now: 1_000,
  role: "victim" as const,
  displayName: "Camille",
  phone: "0600",
  note: "Groupe O+",
  contacts: DEFAULT_CONTACTS,
  persist48h: true,
  origin: "http://localhost",
  delayMs: 30_000,
  lat: 48.85,
  lng: 2.35,
  accuracy: 10,
};

describe("parcours d'alerte", () => {
  it("commence par un SMS et enchaîne avec une notification", () => {
    const alert = createAlert({ ...base, trigger: "morse" });
    expect(alert.smsLog.map((entry) => entry.channel)).toEqual(["sms"]);
    const next = stepAlert(alert, base.now + base.delayMs, []);
    expect(next.smsLog.map((entry) => entry.channel)).toEqual(["sms", "notification"]);
  });

  it("accompagne sans escalade", () => {
    const alert = createAlert({ ...base, trigger: "accompagnement" });
    expect(alert.quietShare).toBe(true);
    expect(alert.smsLog).toHaveLength(0);
    const later = stepAlert(alert, base.now + 999_999, []);
    expect(later.community).toBe(false);
    expect(later.smsLog).toHaveLength(0);
  });
});
