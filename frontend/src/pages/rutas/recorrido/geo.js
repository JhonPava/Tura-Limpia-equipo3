/**
 * Cálculos del recorrido en el mapa.
 *
 * Ojo con el orden de las coordenadas:
 *   - GeoJSON (lo que guarda el backend) usa [longitud, latitud].
 *   - Leaflet (el mapa) usa [latitud, longitud].
 * Aquí todo el frontend trabaja en el orden de Leaflet y solo se convierte al leer o guardar.
 */

// Centro de Buenaventura (casco urbano) y zoom inicial del mapa.
export const CENTRO_BUENAVENTURA = [3.8801, -77.0312];
export const ZOOM_INICIAL = 14;

// Mismo recuadro que valida el backend: un punto fuera casi siempre es un clic equivocado.
export const LIMITES = { latMin: 3.5, latMax: 4.3, lngMin: -77.5, lngMax: -76.8 };
export const MAX_PUNTOS = 500;

/** GeoJSON LineString del backend → lista de puntos [lat, lng] para el mapa. */
export function deGeoJson(trazado) {
  return trazado?.coordinates?.map(([lng, lat]) => [lat, lng]) ?? [];
}

/** Lista de puntos [lat, lng] → GeoJSON LineString para guardar (6 decimales ≈ 10 cm). */
export function aGeoJson(puntos) {
  return {
    type: 'LineString',
    coordinates: puntos.map(([lat, lng]) => [Number(lng.toFixed(6)), Number(lat.toFixed(6))]),
  };
}

/** ¿El punto está dentro de la zona de Buenaventura? */
export function dentroDeBuenaventura([lat, lng]) {
  return lat >= LIMITES.latMin && lat <= LIMITES.latMax && lng >= LIMITES.lngMin && lng <= LIMITES.lngMax;
}

/** Distancia en km entre dos puntos [lat, lng] (fórmula de haversine, sobre la esfera terrestre). */
function distanciaEntre([lat1, lng1], [lat2, lng2]) {
  const radianes = (grados) => (grados * Math.PI) / 180;
  const dLat = radianes(lat2 - lat1);
  const dLng = radianes(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radianes(lat1)) * Math.cos(radianes(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/** Largo total del recorrido en km, sumando tramo por tramo. */
export function distanciaTotal(puntos) {
  let total = 0;
  for (let i = 1; i < puntos.length; i += 1) total += distanciaEntre(puntos[i - 1], puntos[i]);
  return total;
}

/** 0.4567 → "457 m" · 3.21 → "3,2 km". */
export function textoDistancia(km) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toLocaleString('es-CO', { maximumFractionDigits: 1 })} km`;
}

/** ¿Dos listas de puntos son iguales? (para saber si hay cambios sin guardar) */
export function mismosPuntos(a, b) {
  return a.length === b.length && a.every(([lat, lng], i) => lat === b[i][0] && lng === b[i][1]);
}
