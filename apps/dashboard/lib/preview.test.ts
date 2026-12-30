import { getVerticalPack } from "@ab/config";
import { describe, expect, it } from "vitest";
import { translate } from "./i18n";
import { PREVIEW_SCENARIOS, previewScenarioText } from "./preview";

const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
  translate("es", key, vars);

describe("preview scenarios", () => {
  it("includes locked safety scenarios and general scenarios", () => {
    const keys = PREVIEW_SCENARIOS.map((scenario) => scenario.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        "preview.scenario.largeGroup",
        "preview.scenario.complaint",
        "preview.scenario.reservationChange",
        "preview.scenario.allergy",
        "preview.scenario.unknown",
      ]),
    );
  });

  it("renders pack-aware catalog scenario text", () => {
    expect(
      previewScenarioText(
        "preview.scenario.catalog",
        getVerticalPack("restaurant"),
        "es",
        t,
      ),
    ).toBe("¿Tienen menú?");
    expect(
      previewScenarioText(
        "preview.scenario.catalog",
        getVerticalPack("vacationRental"),
        "es",
        t,
      ),
    ).toBe("¿Tienen propiedades?");
    expect(
      previewScenarioText("preview.scenario.catalog", null, "en", (key, vars) =>
        translate("en", key, vars),
      ),
    ).toBe("Do you have catalog?");
  });
});
