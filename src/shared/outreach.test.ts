import { describe, expect, it } from "vitest";
import type { TrustedContact } from "./escalation";
import { startOutreach, tickOutreach } from "./outreach";

const contacts: TrustedContact[] = [
  { id: "c2", name: "Nadia", phone: "0602", order: 2 },
  { id: "c1", name: "Marie", phone: "0601", order: 1 },
  { id: "c3", name: "Julien", phone: "0603", order: 3 },
  { id: "extra", name: "Sixième", phone: "0606", order: 6 },
];

describe("cascade SMS, notification, appel, communauté", () => {
  it("prévient d'abord par SMS, puis notification, puis appel", () => {
    const start = 1_000;
    const delay = 30_000;
    let state = startOutreach(start);
    const sms = tickOutreach(state, contacts, start, delay);
    expect(sms.steps).toEqual([{ contact: expect.objectContaining({ id: "c1" }), channel: "sms" }]);
    expect(sms.communityStarted).toBe(false);
    state = sms.state;

    const note = tickOutreach(state, contacts, start + delay, delay);
    expect(note.steps.map((step) => step.channel)).toEqual(["notification"]);
    state = note.state;

    const call = tickOutreach(state, contacts, start + 2 * delay, delay);
    expect(call.steps.map((step) => step.channel)).toEqual(["appel"]);
    expect(call.communityStarted).toBe(false);
  });

  it("passe au proche suivant puis à la communauté, cinq personnes maximum", () => {
    const delay = 10_000;
    const start = 0;
    const many: TrustedContact[] = [1, 2, 3, 4, 5, 6].map((order) => ({
      id: `p${order}`,
      name: `P${order}`,
      phone: `060${order}`,
      order,
    }));
    const done = tickOutreach(startOutreach(start), many, start + 5 * 3 * delay, delay);
    const ids = new Set(done.steps.map((step) => step.contact.id));
    expect(ids.has("p6")).toBe(false);
    expect(ids.size).toBe(5);
    expect(done.communityStarted).toBe(true);
    expect(done.state.done.some((key) => key.startsWith("p6:"))).toBe(false);
  });

  it("s'arrête si l'escalade est figée et bascule sans proche après un seul délai", () => {
    const running = startOutreach(0);
    const stopped = tickOutreach({ ...running, stopped: true }, contacts, 999_999, 1000);
    expect(stopped.steps).toHaveLength(0);
    expect(stopped.communityStarted).toBe(false);

    const early = tickOutreach(startOutreach(500), [], 500, 30_000);
    expect(early.communityStarted).toBe(false);
    const due = tickOutreach(early.state, [], 500 + 30_000, 30_000);
    expect(due.communityStarted).toBe(true);
  });
});
