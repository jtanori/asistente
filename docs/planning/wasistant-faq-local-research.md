# #29 — Notas de investigación para el conocimiento de Wasistant

Fecha: 2026-12-22. Objetivo: crear un catálogo inicial bilingüe ES/EN
realista para el tenant `wasistant`, modelado en negocios locales de Puerto
Peñasco (renta vacacional, tours/actividades y restaurantes), sin inventar
disponibilidad ni datos de pago que el asistente no puede confirmar.

## Fuentes consultadas (búsqueda web)

- TripAdvisor — tours y chárteres de pesca en Puerto Peñasco:
  https://www.tripadvisor.es/Attractions-g153981-Activities-c61-t217-Puerto_Penasco_Northern_Mexico.html
- FishingBooker — charters de pesca en Puerto Peñasco:
  https://fishingbooker.com/es/destinations/location/mx/SO/puerto-penasco
- Rocky Point Adventures — tours (paseos al atardecer, pesca, Isla San Jorge):
  https://rockypointadventures.com/es
- Rocky Point House Rentals — ejemplo de renta vacacional en la zona:
  https://rockypointhouserentals.com/
- Puerto Peñasco Travel Guide (KAYAK):
  https://www.ca.kayak.com/Puerto-Pe%C3%B1asco.34260.guide

## Decisiones de contenido

- Los datos evalúan el módulo de renta vacacional activo en el tenant:
  check-in/check-out, Wi-Fi, mascotas, estacionamiento, playa, cancelación.
- Se añadió contexto local de Puerto Peñasco (ubicación, Malecón, puerto,
  tours de pesca/paseos en barco, actividades, restaurantes) de forma genérica
  y sin prometer disponibilidad, precios exactos ni confirmar pagos; esas
  preguntas deben escalar a una persona.
- Se mantiene paridad ES/EN (12 ítems por idioma) y el formato aceptado por
  `bootstrap-tenant.ts --knowledge` (`locale`, `category`, `question`,
  `answer`).
- El archivo fuente versionado es `docs/content/wasistant-knowledge.json`.
