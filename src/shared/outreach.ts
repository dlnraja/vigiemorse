import { sortedContacts, type TrustedContact } from "./escalation";

export type OutreachChannel = "sms" | "notification" | "appel";

export const OUTREACH_CHANNELS: OutreachChannel[] = ["sms", "notification", "appel"];

export interface OutreachState {
  alertStartedAt: number;
  stopped: boolean;
  done: string[];
  communityNotified: boolean;
}

export interface OutreachStep {
  contact: TrustedContact;
  channel: OutreachChannel;
}

export function startOutreach(now: number): OutreachState {
  return { alertStartedAt: now, stopped: false, done: [], communityNotified: false };
}

export function outreachKey(contactId: string, channel: OutreachChannel): string {
  return `${contactId}:${channel}`;
}

export function tickOutreach(
  state: OutreachState,
  contacts: TrustedContact[],
  now: number,
  delayMs: number,
): { state: OutreachState; steps: OutreachStep[]; communityStarted: boolean } {
  if (state.stopped || state.communityNotified) {
    return { state, steps: [], communityStarted: false };
  }
  const list = sortedContacts(contacts);
  const done = new Set(state.done);
  const steps: OutreachStep[] = [];
  list.forEach((contact, index) => {
    OUTREACH_CHANNELS.forEach((channel, channelIndex) => {
      const due = state.alertStartedAt + (index * OUTREACH_CHANNELS.length + channelIndex) * delayMs;
      const key = outreachKey(contact.id, channel);
      if (now >= due && !done.has(key)) {
        steps.push({ contact, channel });
        done.add(key);
      }
    });
  });
  const span = list.length === 0 ? 1 : list.length * OUTREACH_CHANNELS.length;
  const ready = list.every((contact) => OUTREACH_CHANNELS.every((channel) => done.has(outreachKey(contact.id, channel))));
  const communityStarted = now >= state.alertStartedAt + span * delayMs && ready;
  return {
    steps,
    communityStarted,
    state: { ...state, done: [...done], communityNotified: communityStarted },
  };
}
