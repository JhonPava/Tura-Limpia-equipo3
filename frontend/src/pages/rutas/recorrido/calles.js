/**
 * Camino por las calles reales usando OSRM (Open Source Routing Machine), un servicio público y
 * gratuito que calcula rutas sobre el mapa de OpenStreetMap. Lo usa el mapa para que el recorrido
 * vaya por la carretera y no en línea recta por encima del agua o de las casas.
 *
 * Solo se usa como ayuda al dibujar: lo que se guarda es el recorrido resultante, en nuestra base
 * de datos y con nuestra API. Si el servicio no responde, el mapa une los puntos en línea recta.
 *
 * Todas las funciones reciben y devuelven puntos en el orden de Leaflet: [latitud, longitud].
 */

const SERVIDOR = 'https://router.project-osrm.org';
const PERFIL = 'driving'; // rutas para vehículos (camiones recolectores)
const ESPERA_MAXIMA_MS = 8000;

/** "lng,lat;lng,lat" como lo pide OSRM. */
const enOsrm = (puntos) => puntos.map(([lat, lng]) => `${lng.toFixed(6)},${lat.toFixed(6)}`).join(';');
const deOsrm = ([lng, lat]) => [lat, lng];

async function consultar(servicio, puntos, parametros) {
  const control = new AbortController();
  const espera = setTimeout(() => control.abort(), ESPERA_MAXIMA_MS);
  try {
    const url = `${SERVIDOR}/${servicio}/v1/${PERFIL}/${enOsrm(puntos)}?${new URLSearchParams(parametros)}`;
    const respuesta = await fetch(url, { signal: control.signal });
    const datos = await respuesta.json();
    if (datos.code !== 'Ok') throw new Error(datos.message || 'No se encontró un camino por las calles.');
    return datos;
  } finally {
    clearTimeout(espera);
  }
}

/**
 * Punto de la calle más cercana a donde se hizo clic (por ejemplo, si el clic cayó en el agua).
 * Devuelve { punto, metros }: el punto ya pegado a la calle y cuántos metros se movió.
 */
export async function calleMasCercana(punto) {
  const datos = await consultar('nearest', [punto], { number: 1 });
  const [cercano] = datos.waypoints;
  return { punto: deOsrm(cercano.location), metros: cercano.distance };
}

/**
 * Camino por las calles entre dos puntos.
 * Devuelve { puntos, metrosAjuste }: la lista de puntos del camino (empieza y termina pegada a la
 * calle) y cuántos metros hubo que mover el punto final para pegarlo a la calle.
 */
export async function caminoPorCalles(desde, hasta) {
  const datos = await consultar('route', [desde, hasta], { overview: 'full', geometries: 'geojson' });
  const puntos = datos.routes[0].geometry.coordinates.map(deOsrm);
  return { puntos, metrosAjuste: datos.waypoints[1].distance };
}
