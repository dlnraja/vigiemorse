export const RETENTION_MS = 48 * 60 * 60 * 1000;

export type ApparentStatus = "active" | "cancelled" | "closed";

export interface AlertLife {
  startedAt: number;
  apparentStatus: ApparentStatus;
  liveTracking: boolean;
  consultableUntil: number;
  duress: boolean;
  persist48h: boolean;
  closedAt?: number;
  duressAt?: number;
}

export interface PinSecrets {
  normal: string;
  duress: string;
}

export type PinScreen = "rejected" | "closed" | "decoy";

export function openAlert(now: number, persist48h: boolean): AlertLife {
  return {
    startedAt: now,
    apparentStatus: "active",
    liveTracking: true,
    consultableUntil: now + RETENTION_MS,
    duress: false,
    persist48h,
  };
}

export function applyPin(life: AlertLife, pin: string, secrets: PinSecrets, now: number): { life: AlertLife; screen: PinScreen } {
  if (pin.length > 0 && pin === secrets.normal) {
    return {
      screen: "closed",
      life: {
        ...life,
        apparentStatus: "closed",
        duress: false,
        liveTracking: false,
        closedAt: now,
        consultableUntil: life.persist48h ? now + RETENTION_MS : now,
      },
    };
  }
  if (pin.length > 0 && pin === secrets.duress && secrets.duress !== secrets.normal) {
    return {
      screen: "decoy",
      life: {
        ...life,
        apparentStatus: "cancelled",
        duress: true,
        duressAt: now,
        liveTracking: true,
        consultableUntil: now + RETENTION_MS,
      },
    };
  }
  return { life, screen: "rejected" };
}

export function isConsultable(life: AlertLife, now: number): boolean {
  if (life.apparentStatus === "active") return true;
  return now <= life.consultableUntil;
}

export function isLocatable(life: AlertLife, now: number): boolean {
  if (!life.liveTracking) return false;
  if (life.duress) return now <= life.consultableUntil;
  return life.apparentStatus === "active";
}
