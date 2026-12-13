import { describe, expect, it } from "vitest";
import {
  acknowledgeEscalation,
  sortedContacts,
  startEscalation,
  tickEscalation,
  type TrustedContact,
} from "./escalation";

const contacts: TrustedContact[] = [
  { id: "c2", name: "Nadia", phone: "0602", order: 2 },
  { id: "c1", name: "Marie", phone: "0601", order: 1 },
  { id: "c3", name: "Julien", phone: "0603", order: 3 },
  { id: "c4", name: "Inès", phone: "0604", order: 4 },
  { id: "c5", name: "Lina", phone: "0605", order: 5 },
  { id: "c6", name: "Trop", phone: "0606", order: 6 },
];

const delay = 30_000;

describe("escalade en cascade", () => {
  it("prévient dans l'ordre, cinq personnes maximum", () => {
    expect(sortedContacts(contacts).map((c) => c.id)).toEqual(["c1", "c2", "c3", "c4", "c5"]);
  });

  it("prévient le premier tout de suite, le suivant après le délai, puis la communauté", () => {
    const start = 1_000_000;
    let state = startEscalation(start);
    const first = tickEscalation(state, contacts, start, delay);
    expect(first.newlyNotified.map((c) => c.id)).toEqual(["c1"]);
    expect(first.communityStarted).toBe(false);
    state = first.state;

    const tooSoon = tickEscalation(state, contacts, start + delay - 1, delay);
    expect(tooSoon.newlyNotified).toHaveLength(0);
    state = tooSoon.state;

    const second = tickEscalation(state, contacts, start + delay, delay);
    expect(second.newlyNotified.map((c) => c.id)).toEqual(["c2"]);
    expect(second.communityStarted).toBe(false);

    const caughtUp = tickEscalation(second.state, contacts, start + 5 * delay, delay);
    expect(caughtUp.newlyNotified.map((c) => c.id)).toEqual(["c3", "c4", "c5"]);
    expect(caughtUp.communityStarted).toBe(true);
    expect(caughtUp.state.notifiedIds).not.toContain("c6");
  });

  it("s'arrête quand un proche prend en charge, et continue si l'acquittement ne le demande pas", () => {
    const start = 0;
    const first = tickEscalation(startEscalation(start), contacts, start, delay);
    const stopped = acknowledgeEscalation(first.state, true);
    const after = tickEscalation(stopped, contacts, start + 10 * delay, delay);
    expect(after.newlyNotified).toHaveLength(0);
    expect(after.communityStarted).toBe(false);

    const kept = acknowledgeEscalation(first.state, false);
    const next = tickEscalation(kept, contacts, start + delay, delay);
    expect(next.newlyNotified.map((c) => c.id)).toEqual(["c2"]);
  });

  it("bascule vers la communauté après le délai s'il n'y a aucun proche", () => {
    const start = 500;
    const early = tickEscalation(startEscalation(start), [], start, delay);
    expect(early.communityStarted).toBe(false);
    const due = tickEscalation(early.state, [], start + delay, delay);
    expect(due.communityStarted).toBe(true);
  });
});
