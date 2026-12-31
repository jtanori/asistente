import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Resuelve colisiones de clases: la clase del CONSUMIDOR siempre gana.
 * cn("px-4", "px-2") → "px-2"
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}


/**
 * Sustituye placeholders `{param}` en una plantilla de mensaje.
 * Sin parser ICU: valores ausentes dejan el placeholder intacto.
 */
export function formatMessage(
  template: string,
  params: Record<string, string | number>,
) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : String(value);
  });
}
