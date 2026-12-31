import { describe, expect, test } from "vitest";
import {
  knowledgeViewHref,
  parseKnowledgeView,
} from "./knowledge-views";

describe("knowledge view query contract", () => {
  test("parses valid views and defaults unknown values to questions", () => {
    expect(parseKnowledgeView("questions")).toBe("questions");
    expect(parseKnowledgeView("translations")).toBe("translations");
    expect(parseKnowledgeView("gaps")).toBe("gaps");
    expect(parseKnowledgeView("information")).toBe("information");
    expect(parseKnowledgeView("unknown")).toBe("questions");
    expect(parseKnowledgeView(null)).toBe("questions");
  });

  test("builds canonical hrefs", () => {
    expect(knowledgeViewHref("questions")).toBe("/knowledge");
    expect(knowledgeViewHref("translations")).toBe("/knowledge?view=translations");
    expect(knowledgeViewHref("gaps")).toBe("/knowledge?view=gaps");
    expect(knowledgeViewHref("information")).toBe("/knowledge?view=information");
  });
});
