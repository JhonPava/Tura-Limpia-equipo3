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

/** Distancia (en grados, aproximada en el plano) del punto p al segmento a–b. Solo sirve para comparar. */
function distanciaAlSegmento(p, a, b) {
  const escala = Math.cos((a[0] * Math.PI) / 180); // a esta latitud, un grado de longitud mide menos
  const [px, py, ax, ay, bx, by] = [p[1] * escala, p[0], a[1] * escala, a[0], b[1] * escala, b[0]];
  const dx = bx - ax;
  const dy = by - ay;
  const largo2 = dx * dx + dy * dy;
  const t = largo2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / largo2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Deja como máximo `maximo` puntos conservando la forma de la línea (idea de Douglas-Peucker):
 * se quedan el inicio, el final y los puntos que más se apartan de la recta entre sus vecinos,
 * es decir, las curvas y esquinas; se quitan los que están casi en línea recta.
 * Con { devolverIndices: true } devuelve las posiciones de los puntos que se quedan.
 */
export function simplificar(puntos, maximo, { devolverIndices = false } = {}) {
  const n = puntos.length;
  let indices;
  if (n <= maximo) {
    indices = puntos.map((_, i) => i);
  } else {
    // Cuánto "aporta" cada punto a la forma: lo que se aparta de la recta del tramo donde se eligió.
    const aporte = new Array(n).fill(-1);
    const pendientes = [[0, n - 1]];
    while (pendientes.length) {
      const [ini, fin] = pendientes.pop();
      let mayor = -1;
      let elegido = -1;
      for (let i = ini + 1; i < fin; i += 1) {
        const d = distanciaAlSegmento(puntos[i], puntos[ini], puntos[fin]);
        if (d > mayor) [mayor, elegido] = [d, i];
      }
      if (elegido === -1) continue;
      aporte[elegido] = mayor;
      pendientes.push([ini, elegido], [elegido, fin]);
    }
    const intermedios = aporte
      .map((valor, i) => [valor, i])
      .filter(([, i]) => i !== 0 && i !== n - 1)
      .sort((a, b) => b[0] - a[0])
      .slice(0, maximo - 2)
      .map(([, i]) => i);
    indices = [0, ...intermedios.sort((a, b) => a - b), n - 1];
  }
  return devolverIndices ? indices : indices.map((i) => puntos[i]);
}
