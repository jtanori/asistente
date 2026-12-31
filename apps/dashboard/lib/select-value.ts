/**
 * Radix Select reserves the empty string for "no value", so every option
 * (including a legitimate `""` choice) is encoded by index. Encoding by index
 * keeps `""` distinct from any literal option value such as `__empty__`.
 */
export type SelectOptionLike = { value: string };

export const SELECT_OPTION_KEY_PREFIX = "select-option:";
export const SELECT_RAW_KEY_PREFIX = "select-raw:";

export function selectOptionKey(index: number): string {
  return `${SELECT_OPTION_KEY_PREFIX}${index}`;
}

export function encodeSelectValue(
  value: string,
  options: ReadonlyArray<SelectOptionLike>,
): string {
  const index = options.findIndex((option) => option.value === value);
  return index >= 0
    ? selectOptionKey(index)
    : `${SELECT_RAW_KEY_PREFIX}${value}`;
}

export function decodeSelectValue(
  key: string,
  options: ReadonlyArray<SelectOptionLike>,
): string | null {
  if (key.startsWith(SELECT_OPTION_KEY_PREFIX)) {
    const rawIndex = key.slice(SELECT_OPTION_KEY_PREFIX.length);
    if (!/^\d+$/.test(rawIndex)) return null;
    return options[Number(rawIndex)]?.value ?? null;
  }
  if (key.startsWith(SELECT_RAW_KEY_PREFIX)) {
    return key.slice(SELECT_RAW_KEY_PREFIX.length);
  }
  return null;
}
