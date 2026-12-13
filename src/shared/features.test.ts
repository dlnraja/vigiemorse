import { describe, expect, it } from "vitest";
import {
  CANCEL_WINDOW_MS,
  DEFAULT_FEATURES,
  autocalibrateTolerance,
  degradeFeatures,
  resolveRootMode,
  shouldAutoArm,
} from "./features";

const fullConsent = {
  location: true,
  microphone: true,
  notifications: true,
  sms: true,
  call: true,
  ble: true,
  unifiedPush: true,
  secondaryAccount: true,
};

describe("fonctions activées par défaut", () => {
  it("laisse le compte à rebours à dix secondes", () => {
    expect(CANCEL_WINDOW_MS).toBe(10_000);
  });

  it("active les canaux qui n'exigent pas un réglage caché", () => {
    expect(DEFAULT_FEATURES.armed).toBe(true);
    expect(DEFAULT_FEATURES.channelsEnabled).toBe(true);
    expect(DEFAULT_FEATURES.crowdEnabled).toBe(true);
    expect(DEFAULT_FEATURES.meshEnabled).toBe(true);
    expect(DEFAULT_FEATURES.allowDirectCall).toBe(true);
    expect(DEFAULT_FEATURES.allowDirectSms).toBe(true);
    expect(DEFAULT_FEATURES.beaconEnabled).toBe(true);
    expect(DEFAULT_FEATURES.e2ePositions).toBe(true);
    expect(DEFAULT_FEATURES.helpAlarm).toBe(true);
    expect(DEFAULT_FEATURES.autoArmEnabled).toBe(true);
    expect(DEFAULT_FEATURES.rhythmAutocalibrate).toBe(true);
    expect(DEFAULT_FEATURES.findHubGuidance).toBe(true);
    expect(DEFAULT_FEATURES.gadgetbridgeEnabled).toBe(true);
    expect(DEFAULT_FEATURES.unifiedPushEnabled).toBe(true);
    expect(DEFAULT_FEATURES.rootBeaconAuto).toBe(true);
  });

  it("coupe seulement ce qui a été refusé", () => {
    const next = degradeFeatures({ ...fullConsent, ble: false, sms: false, secondaryAccount: false, location: false });
    expect(next.crowdEnabled).toBe(false);
    expect(next.meshEnabled).toBe(false);
    expect(next.allowDirectSms).toBe(false);
    expect(next.allowDirectCall).toBe(true);
    expect(next.beaconEnabled).toBe(false);
    expect(next.autoArmEnabled).toBe(false);
    expect(next.e2ePositions).toBe(true);
    expect(next.findHubGuidance).toBe(true);
    expect(next.helpAlarm).toBe(true);
    expect(next.channelsEnabled).toBe(true);
  });

  it("active le root seulement s'il est détecté", () => {
    expect(resolveRootMode({ rooted: false, enabled: true }).active).toBe(false);
    expect(resolveRootMode({ rooted: true, enabled: false }).active).toBe(false);
    expect(resolveRootMode({ rooted: true, enabled: true }).active).toBe(true);
  });

  it("arme tant qu'on n'est pas dans un lieu sûr, et s'arrête si la personne a coupé", () => {
    expect(shouldAutoArm({ enabled: true, paused: false, insideSafe: false })).toBe("arm");
    expect(shouldAutoArm({ enabled: true, paused: false, insideSafe: true })).toBe("disarm");
    expect(shouldAutoArm({ enabled: true, paused: true, insideSafe: false })).toBe("leave");
    expect(shouldAutoArm({ enabled: false, paused: false, insideSafe: false })).toBe("leave");
  });

  it("ajuste lentement la tolérance du rythme", () => {
    expect(autocalibrateTolerance(0.28, 0.95)).toBe(0.27);
    expect(autocalibrateTolerance(0.28, 0.4)).toBe(0.3);
    expect(autocalibrateTolerance(0.1, 0.99)).toBe(0.1);
    expect(autocalibrateTolerance(0.45, 0.2)).toBe(0.45);
  });
});
