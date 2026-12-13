export type ChannelId =
  | "sms"
  | "appel"
  | "notification"
  | "community"
  | "ble"
  | "wifi-direct"
  | "meshtastic"
  | "briar"
  | "unifiedpush"
  | "web-push"
  | "find-my"
  | "find-hub"
  | "tag-link";

export type ChannelStatus = "sent" | "acked" | "failed" | "skipped" | "duplicate";

export interface ChannelAttempt {
  channel: ChannelId;
  dedupeKey: string;
  available: boolean;
  send: () => Promise<{ status: Exclude<ChannelStatus, "skipped" | "duplicate">; detail: string }>;
}

export interface ChannelLogEntry {
  channel: ChannelId;
  status: ChannelStatus;
  detail: string;
  at: number;
}

export function channelEvidence(entries: ChannelLogEntry[]): string {
  return entries.map((entry) => `${entry.at}|${entry.channel}|${entry.status}|${entry.detail}`).join("\n");
}

/** Lance tous les canaux disponibles en parallèle. Un échec n'arrête pas les autres. */
export async function dispatchParallel(attempts: ChannelAttempt[], now = Date.now()): Promise<ChannelLogEntry[]> {
  const seen = new Set<string>();
  const tasks = attempts.map(async (attempt): Promise<ChannelLogEntry> => {
    if (seen.has(attempt.dedupeKey)) {
      return { channel: attempt.channel, status: "duplicate", detail: attempt.dedupeKey, at: now };
    }
    seen.add(attempt.dedupeKey);
    if (!attempt.available) {
      return { channel: attempt.channel, status: "skipped", detail: "indisponible", at: now };
    }
    try {
      const result = await attempt.send();
      return { channel: attempt.channel, status: result.status, detail: result.detail, at: now };
    } catch (error) {
      return {
        channel: attempt.channel,
        status: "failed",
        detail: error instanceof Error ? error.message : "échec",
        at: now,
      };
    }
  });
  return Promise.all(tasks);
}
