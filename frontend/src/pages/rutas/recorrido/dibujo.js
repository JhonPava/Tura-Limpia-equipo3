import { simplificar } from './geo.js';

/**
 * Modelo del recorrido mientras se dibuja. Funciones puras: reciben un dibujo y devuelven uno nuevo.
 *
 *   dibujo = { paradas, tramos }
 *   - paradas: los puntos que marca la persona (A, intermedios y B). Son los que se pueden arrastrar.
 *   - tramos:  el camino entre cada par de paradas seguidas: tramos[i] va de paradas[i] a paradas[i + 1].
 *              Si se siguen las calles, cada tramo trae todas las curvas de la calle;
 *              si no, es una línea recta [inicio, fin].
 *
 * La línea que se ve y se guarda es la unión de todos los tramos.
 */

export const DIBUJO_VACIO = { paradas: [], tramos: [] };

// Al editar un recorrido ya guardado, cuántas paradas se sacan de él como máximo (para poder arrastrarlas).
const MAX_PARADAS_AL_EDITAR = 15;

/** Línea completa del dibujo: los tramos uno tras otro, sin repetir el punto donde se unen. */
export function lineaDe({ paradas, tramos }) {
  if (tramos.length === 0) return [...paradas];
  return tramos.reduce((linea, tramo, i) => (i === 0 ? [...tramo] : [...linea, ...tramo.slice(1)]), []);
}

/** Dibujo a partir de un recorrido ya guardado: elige algunas paradas y parte la línea entre ellas. */
export function dibujoDesdeLinea(linea) {
  if (linea.length < 2) return { paradas: [...linea], tramos: [] };
  const indices = simplificar(linea, MAX_PARADAS_AL_EDITAR, { devolverIndices: true });
  return {
    paradas: indices.map((i) => linea[i]),
    tramos: indices.slice(1).map((fin, k) => linea.slice(indices[k], fin + 1)),
  };
}

/** Agrega una parada al final, con el tramo que la une a la anterior (si hay anterior). */
export function agregarParada(dibujo, parada, tramo) {
  if (dibujo.paradas.length === 0) return { paradas: [parada], tramos: [] };
  return { paradas: [...dibujo.paradas, parada], tramos: [...dibujo.tramos, tramo] };
}

/** Cambia la parada `i` de lugar con los dos tramos que la tocan ya recalculados (null si no existen). */
export function moverParada(dibujo, i, parada, tramoAntes, tramoDespues) {
  const paradas = dibujo.paradas.map((p, k) => (k === i ? parada : p));
  const tramos = dibujo.tramos.map((t, k) => {
    if (k === i - 1 && tramoAntes) return tramoAntes;
    if (k === i && tramoDespues) return tramoDespues;
    return t;
  });
  return { paradas, tramos };
}

/**
 * Quita la parada `i`. Si estaba en el medio, sus dos tramos se reemplazan por `tramoNuevo`,
 * que une la parada de antes con la de después.
 */
export function quitarParada(dibujo, i, tramoNuevo) {
  const paradas = dibujo.paradas.filter((_, k) => k !== i);
  if (i === 0) return { paradas, tramos: dibujo.tramos.slice(1) };
  if (i === dibujo.paradas.length - 1) return { paradas, tramos: dibujo.tramos.slice(0, -1) };
  return { paradas, tramos: [...dibujo.tramos.slice(0, i - 1), tramoNuevo, ...dibujo.tramos.slice(i + 1)] };
}
