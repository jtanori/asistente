import { describe, expect, it } from "vitest";
import { offlineClassify } from "../src/services/offline-ai.ts";

describe("offline lead extraction", () => {
  it("preserves minutes and AM/PM in captured time", () => {
    const es = offlineClassify("Quiero reservar una mesa para 4 a las 19:30");
    expect(es.lead?.time).toBe("19:30");
    const en = offlineClassify("I have a booking for 2 people at 7:30 pm");
    expect(en.lead?.time).toBe("7:30 pm");
  });
});
