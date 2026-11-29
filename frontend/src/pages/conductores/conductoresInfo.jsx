/**
 * Textos y cálculos que comparten las pantallas de conductores.
 * Los valores permitidos son los mismos que valida el backend.
 */

export const ESTADOS_CONDUCTOR = {
  ACTIVO: 'Activo',
  SUSPENDIDO: 'Suspendido',
  INACTIVO: 'Desactivado',
};

// Al editar solo se puede elegir entre estos dos; para dar de baja está el botón "Desactivar".
export const ESTADOS_EDITABLES = ['ACTIVO', 'SUSPENDIDO'];

// Categorías de licencia de conducción en Colombia que acepta la base de datos, con lo que permite manejar.
export const CATEGORIAS_LICENCIA = {
  A1: 'Motocicletas de hasta 125 c.c.',
  A2: 'Motocicletas de más de 125 c.c.',
  B1: 'Automóviles, camionetas y camperos particulares',
  B2: 'Camiones rígidos y buses particulares',
  B3: 'Vehículos articulados particulares',
  C1: 'Automóviles y camionetas de servicio público',
  C2: 'Camiones rígidos y buses de servicio público',
  C3: 'Vehículos articulados de servicio público',
};

// Con cuántos días de anticipación se avisa que una licencia está por vencer.
export const DIAS_AVISO_LICENCIA = 30;

/** Fecha AAAA-MM-DD → "15 mar 2027" (sin cambiar de día por la zona horaria). */
export function formatoFecha(fecha) {
  if (!fecha) return '—';
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Días que faltan para una fecha AAAA-MM-DD (negativo si ya pasó, 0 si es hoy). */
export function diasHasta(fecha) {
  const [a, m, d] = fecha.split('-').map(Number);
  const hoy = new Date();
  const inicioHoy = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.round((Date.UTC(a, m - 1, d) - inicioHoy) / 86400000);
}

/**
 * Situación de la licencia según su fecha de vencimiento:
 *   { tipo: 'vencida' | 'por-vencer' | 'vigente', dias, texto }
 */
export function situacionLicencia(fecha) {
  if (!fecha) return null;
  const dias = diasHasta(fecha);
  if (dias < 0) {
    return { tipo: 'vencida', dias, texto: dias === -1 ? 'Venció ayer' : `Vencida hace ${-dias} días` };
  }
  if (dias <= DIAS_AVISO_LICENCIA) {
    const texto = dias === 0 ? 'Vence hoy' : dias === 1 ? 'Vence mañana' : `Vence en ${dias} días`;
    return { tipo: 'por-vencer', dias, texto };
  }
  return { tipo: 'vigente', dias, texto: 'Vigente' };
}

/** ¿Hay que revisar esta licencia? (vencida o por vencer). Solo importa en conductores no desactivados. */
export function licenciaPorRevisar(conductor) {
  return conductor.activo && situacionLicencia(conductor.vencimientoLicencia)?.tipo !== 'vigente';
}

/** "Carlos Rivas" → "CR". */
export function iniciales(nombre = '') {
  return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

/** Círculo con las iniciales. El color sale del nombre, así cada persona conserva el suyo. */
export function Avatar({ nombre, grande = false }) {
  const tono = [...nombre].reduce((suma, letra) => suma + letra.charCodeAt(0), 0) % 5;
  return (
    <span className={`avatar avatar-tono-${tono}${grande ? ' avatar-grande' : ''}`} aria-hidden="true">
      {iniciales(nombre)}
    </span>
  );
}

/** Etiqueta de color según el estado del conductor. */
export function EstadoConductor({ estado }) {
  return <span className={`estado estado-conductor-${estado.toLowerCase()}`}>{ESTADOS_CONDUCTOR[estado] || estado}</span>;
}

/** Etiqueta roja (vencida) o ámbar (por vencer). Si la licencia está vigente no muestra nada. */
export function EtiquetaLicencia({ fecha }) {
  const situacion = situacionLicencia(fecha);
  if (!situacion || situacion.tipo === 'vigente') return null;
  return <span className={`estado estado-licencia-${situacion.tipo}`}>{situacion.texto}</span>;
}
