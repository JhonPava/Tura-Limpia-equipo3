/**
 * Textos y fechas de la tabla "Servicios del día" del dashboard.
 * El backend (GET /api/dashboard/servicios) calcula el estado de cada servicio con la hora de Colombia.
 */

export const ESTADOS_SERVICIO = {
  PENDIENTE: { texto: 'Pendiente', ayuda: 'Todavía no empieza el turno' },
  EN_CURSO: { texto: 'En curso', ayuda: 'El turno está en marcha' },
  TERMINADO: { texto: 'Terminado', ayuda: 'El turno ya terminó' },
  PROGRAMADO: { texto: 'Programado', ayuda: 'Servicio de otro día' },
};

export const TIPOS_SERVICIO = { RECOLECCION: 'Recolección', BARRIDO: 'Barrido' };

/** Etiqueta de color del estado. "En curso" lleva un punto que late. */
export function EstadoServicio({ estado }) {
  const info = ESTADOS_SERVICIO[estado] || { texto: estado, ayuda: '' };
  return (
    <span className={`estado estado-servicio-${estado.toLowerCase().replace('_', '-')}`} title={info.ayuda}>
      {estado === 'EN_CURSO' && <span className="punto-vivo" aria-hidden="true" />}
      {info.texto}
    </span>
  );
}

const fecha = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
};
const aIso = (f) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;

/** "2026-12-05" + 1 → "2026-12-06" (sin problemas de zona horaria ni de fin de mes). */
export function sumarDias(iso, dias) {
  const f = fecha(iso);
  f.setDate(f.getDate() + dias);
  return aIso(f);
}

/** "2026-12-05" → "sábado 5 de diciembre". */
export function textoFechaLarga(iso) {
  return fecha(iso).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
}
