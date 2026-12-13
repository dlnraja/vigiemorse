/** Réglages activés dès l'installation. Chaque drapeau reste coupable dans les réglages. */
export const DEFAULT_FEATURES = {
  armed: true,
  beaconEnabled: true,
  allowDirectCall: true,
  allowDirectSms: true,
  crowdEnabled: true,
  meshEnabled: true,
  channelsEnabled: true,
  unifiedPushEnabled: true,
  e2ePositions: true,
  autoArmEnabled: true,
  rhythmAutocalibrate: true,
  findHubGuidance: true,
  gadgetbridgeEnabled: true,
  helpAlarm: true,
  rootBeaconAuto: true,
} as const;

/** Fenêtre visible avant un appel ou un SMS automatique. */
export const CANCEL_WINDOW_MS = 10_000;

export interface PermissionConsent {
  location: boolean;
  microphone: boolean;
  notifications: boolean;
  sms: boolean;
  call: boolean;
  ble: boolean;
  unifiedPush: boolean;
  /** Compte Apple ou Google secondaire, exigé pour la balise expérimentale. */
  secondaryAccount: boolean;
}

export interface FeatureFlags {
  crowdEnabled: boolean;
  meshEnabled: boolean;
  allowDirectSms: boolean;
  allowDirectCall: boolean;
  unifiedPushEnabled: boolean;
  beaconEnabled: boolean;
  findHubGuidance: boolean;
  helpAlarm: boolean;
  autoArmEnabled: boolean;
  e2ePositions: boolean;
  gadgetbridgeEnabled: boolean;
  channelsEnabled: boolean;
}

export function defaultFeatureFlags(): FeatureFlags {
  return {
    crowdEnabled: DEFAULT_FEATURES.crowdEnabled,
    meshEnabled: DEFAULT_FEATURES.meshEnabled,
    allowDirectSms: DEFAULT_FEATURES.allowDirectSms,
    allowDirectCall: DEFAULT_FEATURES.allowDirectCall,
    unifiedPushEnabled: DEFAULT_FEATURES.unifiedPushEnabled,
    beaconEnabled: DEFAULT_FEATURES.beaconEnabled,
    findHubGuidance: DEFAULT_FEATURES.findHubGuidance,
    helpAlarm: DEFAULT_FEATURES.helpAlarm,
    autoArmEnabled: DEFAULT_FEATURES.autoArmEnabled,
    e2ePositions: DEFAULT_FEATURES.e2ePositions,
    gadgetbridgeEnabled: DEFAULT_FEATURES.gadgetbridgeEnabled,
    channelsEnabled: DEFAULT_FEATURES.channelsEnabled,
  };
}

/** Ce qui ne demande ni permission ni compte reste actif. Le reste suit le refus. */
export function degradeFeatures(consent: PermissionConsent, current: FeatureFlags = defaultFeatureFlags()): FeatureFlags {
  const base = current;
  return {
    ...base,
    crowdEnabled: consent.ble && base.crowdEnabled,
    meshEnabled: consent.ble && base.meshEnabled,
    allowDirectSms: consent.sms && base.allowDirectSms,
    allowDirectCall: consent.call && base.allowDirectCall,
    unifiedPushEnabled: consent.unifiedPush && base.unifiedPushEnabled,
    beaconEnabled: consent.secondaryAccount && base.beaconEnabled,
    findHubGuidance: base.findHubGuidance,
    helpAlarm: base.helpAlarm,
    autoArmEnabled: consent.location && base.autoArmEnabled,
    e2ePositions: base.e2ePositions,
    gadgetbridgeEnabled: consent.ble && base.gadgetbridgeEnabled,
    channelsEnabled: base.channelsEnabled,
  };
}

/** Le mode root ne fait quelque chose que si le téléphone est rooté et que le réglage est ouvert. */
export function resolveRootMode(input: { rooted: boolean; enabled: boolean }): { active: boolean; reason: string } {
  if (!input.enabled) return { active: false, reason: "Mode root désactivé dans les réglages." };
  if (!input.rooted) return { active: false, reason: "Pas de root : l'émission Find My depuis le téléphone est ignorée." };
  return { active: true, reason: "Root détecté : tentative d'émission Find My, sans effet si la pile Bluetooth la refuse." };
}

export function shouldAutoArm(input: { enabled: boolean; paused: boolean; insideSafe: boolean }): "arm" | "disarm" | "leave" {
  if (!input.enabled || input.paused) return "leave";
  if (input.insideSafe) return "disarm";
  return "arm";
}

/** Après un essai réussi, la tolérance se resserre un peu. Un essai limite l'élargit. */
export function autocalibrateTolerance(current: number, score: number): number {
  const next = score >= 0.9 ? current - 0.01 : score < 0.6 ? current + 0.02 : current;
  return Math.min(0.45, Math.max(0.1, Math.round(next * 100) / 100));
}
