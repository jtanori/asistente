import type { Page } from "@playwright/test";

/**
 * Radix Select renders a combobox trigger plus a portalled listbox. Playwright's
 * native `selectOption` only works on `<select>`, so open the trigger and pick
 * the visible option by its localized label.
 */
export async function selectRadixOption(
  page: Page,
  label: string | RegExp,
  optionLabel: string,
): Promise<void> {
  await page.getByLabel(label).click();
  await page.getByRole("option", { name: optionLabel, exact: true }).click();
}
