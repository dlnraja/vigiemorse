export interface TrustedContact {
  id: string;
  name: string;
  phone: string;
  order: number;
}

export interface EscalationState {
  alertStartedAt: number;
  stopped: boolean;
  notifiedIds: string[];
  communityNotified: boolean;
}

export interface EscalationTick {
  state: EscalationState;
  newlyNotified: TrustedContact[];
  communityStarted: boolean;
}

export const MAX_TRUSTED = 5;

export function sortedContacts(contacts: TrustedContact[]): TrustedContact[] {
  return [...contacts]
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "fr"))
    .slice(0, MAX_TRUSTED);
}

export function startEscalation(now: number): EscalationState {
  return { alertStartedAt: now, stopped: false, notifiedIds: [], communityNotified: false };
}

export function acknowledgeEscalation(state: EscalationState, stopEscalation: boolean): EscalationState {
  if (!stopEscalation) return state;
  return { ...state, stopped: true };
}

export function tickEscalation(
  state: EscalationState,
  contacts: TrustedContact[],
  now: number,
  delayMs: number,
): EscalationTick {
  if (state.stopped || state.communityNotified) {
    return { state, newlyNotified: [], communityStarted: false };
  }
  const list = sortedContacts(contacts);
  const notified = new Set(state.notifiedIds);
  const newlyNotified: TrustedContact[] = [];
  for (let i = 0; i < list.length; i++) {
    if (now >= state.alertStartedAt + i * delayMs && !notified.has(list[i].id)) {
      newlyNotified.push(list[i]);
      notified.add(list[i].id);
    }
  }
  const communityDue = state.alertStartedAt + Math.max(list.length, 1) * delayMs;
  const everyoneNotified = list.every((contact) => notified.has(contact.id));
  const communityStarted = now >= communityDue && everyoneNotified;
  return {
    newlyNotified,
    communityStarted,
    state: {
      ...state,
      notifiedIds: [...notified],
      communityNotified: communityStarted,
    },
  };
}
