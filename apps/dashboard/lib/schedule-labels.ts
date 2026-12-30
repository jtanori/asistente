import { getVerticalPack, type VerticalId } from "@ab/config";

export type ScheduleLocale = "es" | "en";

export const WEEKDAY_LABELS: ReadonlyArray<{
  key: string;
  labels: Record<ScheduleLocale, string>;
  fullLabels: Record<ScheduleLocale, string>;
}> = [
  { key: "mon", labels: { es: "L", en: "M" }, fullLabels: { es: "Lunes", en: "Monday" } },
  { key: "tue", labels: { es: "M", en: "T" }, fullLabels: { es: "Martes", en: "Tuesday" } },
  { key: "wed", labels: { es: "M", en: "W" }, fullLabels: { es: "Miércoles", en: "Wednesday" } },
  { key: "thu", labels: { es: "J", en: "T" }, fullLabels: { es: "Jueves", en: "Thursday" } },
  { key: "fri", labels: { es: "V", en: "F" }, fullLabels: { es: "Viernes", en: "Friday" } },
  { key: "sat", labels: { es: "S", en: "S" }, fullLabels: { es: "Sábado", en: "Saturday" } },
  { key: "sun", labels: { es: "D", en: "S" }, fullLabels: { es: "Domingo", en: "Sunday" } },
];

const FALLBACK_BLOCK_LABELS: Record<string, Record<ScheduleLocale, string>> = {
  hours: { es: "Horario", en: "Hours" },
};

export function packHoursLabel(
  verticalId: VerticalId,
  blockKey: string,
  locale: ScheduleLocale,
): string {
  const block = getVerticalPack(verticalId).hoursBlocks.find(
    (entry) => entry.key === blockKey,
  );
  if (block) return block.label[locale];
  return FALLBACK_BLOCK_LABELS[blockKey]?.[locale] ?? (locale === "es" ? "Bloque horario" : "Schedule block");
}
