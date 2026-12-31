import { expect, test } from "vitest";
import { defaultConfig } from "./config-model";
import { diffSettingsSections, resolveSettingsIssueDestination } from "./settings-issues";

test("resolveSettingsIssueDestination maps on-page, off-page and unknown paths", () => {
  expect(resolveSettingsIssueDestination("business.name")).toEqual({
    kind: "field",
    sectionId: "negocio",
    fieldPath: "business.name",
  });
  expect(resolveSettingsIssueDestination("notifications.ownerAlerts.phone")).toEqual({
    kind: "field",
    sectionId: "avisos",
    fieldPath: "notifications.ownerAlerts.phone",
  });
  expect(resolveSettingsIssueDestination("handoff.notifyWebhookUrl")).toEqual({
    kind: "field",
    sectionId: "integraciones",
    fieldPath: "handoff.notifyWebhookUrl",
  });
  expect(resolveSettingsIssueDestination("policies.reservations")).toEqual({
    kind: "route",
    href: "/knowledge?view=information",
  });
  expect(resolveSettingsIssueDestination("hours.blocks")).toEqual({
    kind: "route",
    href: "/knowledge?view=information",
  });
  expect(resolveSettingsIssueDestination("assistant.maxReplyLength")).toEqual({
    kind: "route",
    href: "/assistant?tab=personalidad",
  });
  expect(resolveSettingsIssueDestination("assistant.fallback")).toEqual({
    kind: "route",
    href: "/assistant?tab=si-no-sabe",
  });
  expect(resolveSettingsIssueDestination("unknown.path")).toEqual({ kind: "none" });
});

test("diffSettingsSections handles no-published, equal, changed and unknown keys", () => {
  const base = defaultConfig("Casa Prueba");
  expect(diffSettingsSections(base, null).hasPublished).toBe(false);

  const equal = diffSettingsSections(base, base);
  expect(equal.hasPublished).toBe(true);
  expect(equal.changed).toEqual([]);

  const changed = structuredClone(base);
  changed.business.name = "Casa Cambio";
  changed.retentionDays = 30;
  changed.customField = { keep: true };
  const diff = diffSettingsSections(changed, base);
  expect(diff.changed.map((item) => item.key)).toEqual([
    "business",
    "retentionDays",
    "other",
  ]);

  const normalizedPublished = {
    ...base,
    business: { ...base.business, address: "" },
  };
  expect(diffSettingsSections(base, normalizedPublished).changed).toEqual([]);
});
