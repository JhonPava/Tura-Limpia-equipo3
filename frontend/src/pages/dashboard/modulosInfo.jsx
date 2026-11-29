import { IconoCalendario, IconoConductor, IconoRuta, IconoVehiculo } from '../../components/Iconos.jsx';

// Lo que el frontend agrega a cada módulo del dashboard: ícono, descripción y,
// si aún no está construido, la entrega en la que se construye.
// La clave es la ruta que manda el backend sin la barra (por ejemplo '/vehiculos' → 'vehiculos').
export const MODULOS_INFO = {
  vehiculos: { Icono: IconoVehiculo, descripcion: 'Flota, estados operativos y disponibilidad.' },
  conductores: { Icono: IconoConductor, descripcion: 'Personal, licencias y estado.' },
  rutas: { Icono: IconoRuta, entrega: 3, descripcion: 'Recorridos en el mapa, barrios y estado.' },
  programacion: { Icono: IconoCalendario, entrega: 4, descripcion: 'Turnos y programación del servicio.' },
};
