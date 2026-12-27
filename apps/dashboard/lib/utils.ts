import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Resuelve colisiones de clases: la clase del CONSUMIDOR siempre gana.
 * cn("px-4", "px-2") → "px-2"
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
