import { describe, expect, it } from "vitest";
import { WEEKDAY_LABELS, packHoursLabel } from "./schedule-labels";

describe("schedule labels", () => {
  it("returns localized pack hour labels and falls back for unknown keys", () => {
    expect(packHoursLabel("restaurant", "dinner", "es")).toBe("Cena");
    expect(packHoursLabel("restaurant", "dinner", "en")).toBe("Dinner");
    expect(packHoursLabel("restaurant", "hours", "es")).toBe("Horario");
    expect(packHoursLabel("restaurant", "unknown", "es")).toBe("Bloque horario");
    expect(packHoursLabel("restaurant", "unknown", "en")).toBe("Schedule block");
  });

  it("provides localized short and full weekday labels without raw keys", () => {
    expect(WEEKDAY_LABELS).toHaveLength(7);
    expect(WEEKDAY_LABELS[0]?.labels.es).toBe("L");
    expect(WEEKDAY_LABELS[0]?.fullLabels.es).toBe("Lunes");
    expect(WEEKDAY_LABELS[0]?.fullLabels.en).toBe("Monday");
  });
});
