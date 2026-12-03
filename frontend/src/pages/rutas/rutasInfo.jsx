// Textos para mostrar los valores que guarda el backend (BARRIDO → "Barrido").
// Los valores permitidos son los mismos que valida el backend.

export const TIPOS_SERVICIO = {
  RECOLECCION: 'Recolección',
  BARRIDO: 'Barrido',
};

export const ESTADOS_RUTA = {
  ACTIVA: 'Activa',
  SUSPENDIDA: 'Suspendida',
};

/** Etiqueta de color según el estado de la ruta. */
export function EstadoRuta({ estado }) {
  return <span className={`estado estado-ruta-${estado.toLowerCase()}`}>{ESTADOS_RUTA[estado] || estado}</span>;
}

/** "2026-12-03T14:18" → "3 dic 2026, 2:18 p. m." */
export function formatoFechaHora(valor) {
  if (!valor) return '—';
  const [fecha, hora] = valor.split('T');
  const [a, m, d] = fecha.split('-').map(Number);
  const [h, min] = hora.split(':').map(Number);
  return new Date(a, m - 1, d, h, min).toLocaleString('es-CO', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

/** Texto corto del recorrido: "5 puntos" o "Sin trazado". */
export function textoRecorrido(ruta) {
  if (!ruta.tieneTrazado) return 'Sin trazado';
  return ruta.puntos === 1 ? '1 punto' : `${ruta.puntos} puntos`;
}
