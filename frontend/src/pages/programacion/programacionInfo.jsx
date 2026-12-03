// Textos y ayudas para mostrar las programaciones del servicio.

// 1 = lunes … 7 = domingo, igual que en la base de datos.
export const DIAS = [
  { id: 1, corto: 'Lun', largo: 'lunes' },
  { id: 2, corto: 'Mar', largo: 'martes' },
  { id: 3, corto: 'Mié', largo: 'miércoles' },
  { id: 4, corto: 'Jue', largo: 'jueves' },
  { id: 5, corto: 'Vie', largo: 'viernes' },
  { id: 6, corto: 'Sáb', largo: 'sábado' },
  { id: 7, corto: 'Dom', largo: 'domingo' },
];

export const ESTADOS_PROGRAMACION = {
  ACTIVA: 'Activa',
  INACTIVA: 'Desactivada',
  CANCELADA: 'Cancelada',
  FINALIZADA: 'Finalizada',
  SUSPENDIDA: 'Suspendida',
};

export function EstadoProgramacion({ estado }) {
  return (
    <span className={`estado estado-programacion-${estado.toLowerCase()}`}>
      {ESTADOS_PROGRAMACION[estado] || estado}
    </span>
  );
}

/** [1,2,3,4,5] → "Lun a vie"; [1,4] → "Lun, jue"; los 7 → "Todos los días". */
export function textoDias(dias = []) {
  if (dias.length === 7) return 'Todos los días';
  const nombres = dias.map((d) => DIAS[d - 1].corto);
  const seguidos = dias.length > 2 && dias.every((d, i) => i === 0 || d === dias[i - 1] + 1);
  if (seguidos) return `${nombres[0]} a ${nombres[nombres.length - 1].toLowerCase()}`;
  return nombres.map((n, i) => (i === 0 ? n : n.toLowerCase())).join(', ');
}

/** Turno → "06:00 – 14:00" (con "del día siguiente" si cruza la medianoche). */
export function textoHorario(turno) {
  if (!turno) return '—';
  const cruza = turno.horaFin < turno.horaInicio;
  return `${turno.horaInicio} – ${turno.horaFin}${cruza ? ' (+1 día)' : ''}`;
}

/** "2026-12-15" → "15 dic 2026" (sin cambiar de día por la zona horaria). */
export function formatoFecha(fecha) {
  if (!fecha) return '—';
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Vigencia: "15 dic 2026 – 31 dic 2026" o "Desde 15 dic 2026" si no tiene fecha final. */
export function textoVigencia(p) {
  return p.fechaFin ? `${formatoFecha(p.fechaInicio)} – ${formatoFecha(p.fechaFin)}` : `Desde ${formatoFecha(p.fechaInicio)}`;
}

/** Fecha de hoy en formato AAAA-MM-DD, con la hora local (no la de Londres). */
export function hoyISO() {
  const hoy = new Date();
  const dos = (n) => String(n).padStart(2, '0');
  return `${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}-${dos(hoy.getDate())}`;
}
