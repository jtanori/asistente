export interface Rgb {
  r: number;
  g: number;
  b: number;
}

function clampChannel(value: number): number {
  return Math.min(255, Math.max(0, value));
}

function parseHex(value: string): Rgb | null {
  const raw = value.slice(1);
  if (!/^[0-9a-f]+$/i.test(raw)) return null;
  if (raw.length === 3 || raw.length === 4) {
    const r = Number.parseInt(raw[0]! + raw[0]!, 16);
    const g = Number.parseInt(raw[1]! + raw[1]!, 16);
    const b = Number.parseInt(raw[2]! + raw[2]!, 16);
    return { r, g, b };
  }
  if (raw.length === 6 || raw.length === 8) {
    const r = Number.parseInt(raw.slice(0, 2), 16);
    const g = Number.parseInt(raw.slice(2, 4), 16);
    const b = Number.parseInt(raw.slice(4, 6), 16);
    return { r, g, b };
  }
  return null;
}

/** Parse the hex/rgb colour formats returned by getComputedStyle and tokens. */
export function parseColor(input: string): Rgb | null {
  const value = input.trim().toLowerCase();
  if (!value) return null;
  if (value.startsWith("#")) return parseHex(value);

  const match = value.match(
    /^rgba?\(\s*([0-9.]+)(?:\s*,\s*|\s+)([0-9.]+)(?:\s*,\s*|\s+)([0-9.]+)/,
  );
  if (!match) return null;
  const r = Number.parseFloat(match[1] ?? "");
  const g = Number.parseFloat(match[2] ?? "");
  const b = Number.parseFloat(match[3] ?? "");
  if (![r, g, b].every(Number.isFinite)) return null;
  return {
    r: clampChannel(Math.round(r)),
    g: clampChannel(Math.round(g)),
    b: clampChannel(Math.round(b)),
  };
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(color: string | Rgb): number {
  const rgb = typeof color === "string" ? parseColor(color) : color;
  if (!rgb) throw new Error(`Unsupported colour value: ${String(color)}`);
  return (
    0.2126 * channelLuminance(rgb.r) +
    0.7152 * channelLuminance(rgb.g) +
    0.0722 * channelLuminance(rgb.b)
  );
}

/** WCAG 2.x contrast ratio between two opaque colours. */
export function contrastRatio(foreground: string | Rgb, background: string | Rgb): number {
  const first = relativeLuminance(foreground);
  const second = relativeLuminance(background);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}
