import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import { hoyISO, textoHorario } from '../programacion/programacionInfo.jsx';
import VentanaRecorrido from './VentanaRecorrido.jsx';
import { EstadoServicio, TIPOS_SERVICIO, sumarDias, textoFechaLarga } from './serviciosInfo.jsx';
import '../../components/Animaciones.css';
import '../vehiculos/Vehiculos.css'; // tabla, filtros y etiqueta .estado
import './ServiciosDelDia.css';

// Mientras se mira el día de hoy, la tabla se vuelve a pedir cada minuto: el estado cambia con la hora.
const ACTUALIZAR_CADA_MS = 60_000;

/**
 * Tabla "Servicios del día" del dashboard (GET /api/dashboard/servicios).
 *
 * - Cambia de día con ‹ y › o eligiendo la fecha; "Hoy" vuelve al día actual.
 * - Filtra por ruta, vehículo y conductor (el filtro lo hace el backend).
 * - La fecha y los filtros quedan en la dirección (/dashboard?fecha=2026-12-07&ruta=3), así que
 *   sobreviven al recargar y se pueden compartir.
 * - "Ver recorrido" abre el mapa de la ruta en una ventana, sin salir del dashboard.
 *
 * `actualizacion`: número que cambia cuando el dashboard pide refrescar todo (botón "Actualizar").
 */
export default function ServiciosDelDia({ actualizacion }) {
  const [parametros, setParametros] = useSearchParams();
  const fecha = parametros.get('fecha') || hoyISO();
  const filtros = {
    idRuta: parametros.get('ruta') || '',
    idVehiculo: parametros.get('vehiculo') || '',
    idConductor: parametros.get('conductor') || '',
  };

  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [opciones, setOpciones] = useState({ rutas: [], vehiculos: [], conductores: [] });
  const [mapaDe, setMapaDe] = useState(null); // servicio cuyo recorrido se muestra en la ventana

  /**
   * Cambia parámetros de la dirección sin tocar los demás (vacío = quitarlo).
   * Recibe todos los cambios juntos: si se hicieran en llamadas separadas, solo quedaría el último.
   */
  function cambiar(cambios) {
    setParametros((actuales) => {
      const nuevos = new URLSearchParams(actuales);
      for (const [nombre, valor] of Object.entries(cambios)) {
        if (valor) nuevos.set(nombre, valor);
        else nuevos.delete(nombre);
      }
      return nuevos;
    }, { replace: true });
  }
  const irAFecha = (nueva) => cambiar({ fecha: nueva === hoyISO() ? '' : nueva });

  // Opciones de los filtros (una sola vez). Si alguna lista falla, ese filtro queda sin opciones.
  useEffect(() => {
    Promise.allSettled([
      api('/api/rutas'),
      api('/api/vehiculos?incluirInactivos=true'),
      api('/api/conductores?incluirInactivos=true'),
    ]).then(([rutas, vehiculos, conductores]) => setOpciones({
      rutas: rutas.value?.rutas ?? [],
      vehiculos: vehiculos.value?.vehiculos ?? [],
      conductores: conductores.value?.conductores ?? [],
    }));
  }, []);

  // Servicios del día con los filtros. Si es hoy, se refresca solo cada minuto.
  const consulta = new URLSearchParams({ fecha, ...Object.fromEntries(Object.entries(filtros).filter(([, v]) => v)) }).toString();
  useEffect(() => {
    let vigente = true;
    function pedir() {
      setCargando(true);
      api(`/api/dashboard/servicios?${consulta}`)
        .then((respuesta) => {
          if (!vigente) return;
          setDatos(respuesta);
          setError('');
        })
        .catch((e) => vigente && setError(e.message))
        .finally(() => vigente && setCargando(false));
    }
    pedir();
    const reloj = fecha === hoyISO() ? setInterval(pedir, ACTUALIZAR_CADA_MS) : null;
    return () => {
      vigente = false;
      clearInterval(reloj);
    };
  }, [consulta, actualizacion]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ordenados por hora de inicio del turno y, luego, por nombre de la ruta.
  const servicios = useMemo(
    () => [...(datos?.servicios ?? [])].sort((a, b) => (a.turno?.horaInicio ?? '').localeCompare(b.turno?.horaInicio ?? '')
      || a.ruta.nombre.localeCompare(b.ruta.nombre)),
    [datos],
  );

  const hayFiltros = Object.values(filtros).some(Boolean);
  const esHoy = fecha === hoyISO();
  const resumen = datos?.resumen;

  return (
    <section className="servicios aparecer" style={{ '--orden': 4 }} id="servicios" aria-labelledby="servicios-titulo">
      <div className="servicios-cabecera">
        <div>
          <h2 id="servicios-titulo">
            Servicios del {textoFechaLarga(fecha)}
            {esHoy && <span className="etiqueta-hoy">Hoy</span>}
          </h2>
          <p className="texto-suave">Rutas programadas para ese día, con su vehículo, conductor y horario.</p>
        </div>
        <div className="selector-dia" role="group" aria-label="Cambiar de día">
          <button type="button" className="boton boton-secundario" onClick={() => irAFecha(sumarDias(fecha, -1))} aria-label="Día anterior">‹</button>
          <input type="date" value={fecha} onChange={(e) => e.target.value && irAFecha(e.target.value)} aria-label="Fecha" />
          <button type="button" className="boton boton-secundario" onClick={() => irAFecha(sumarDias(fecha, 1))} aria-label="Día siguiente">›</button>
          <button type="button" className="boton boton-secundario" onClick={() => irAFecha(hoyISO())} disabled={esHoy}>Hoy</button>
        </div>
      </div>

      <div className="filtros servicios-filtros">
        <select aria-label="Filtrar por ruta" value={filtros.idRuta} onChange={(e) => cambiar({ ruta: e.target.value })}>
          <option value="">Todas las rutas</option>
          {opciones.rutas.map((r) => <option key={r.idRuta} value={r.idRuta}>{r.nombre}</option>)}
        </select>
        <select aria-label="Filtrar por vehículo" value={filtros.idVehiculo} onChange={(e) => cambiar({ vehiculo: e.target.value })}>
          <option value="">Todos los vehículos</option>
          {opciones.vehiculos.map((v) => <option key={v.idVehiculo} value={v.idVehiculo}>{v.placa} · {v.numInterno}</option>)}
        </select>
        <select aria-label="Filtrar por conductor" value={filtros.idConductor} onChange={(e) => cambiar({ conductor: e.target.value })}>
          <option value="">Todos los conductores</option>
          {opciones.conductores.map((c) => <option key={c.idConductor} value={c.idConductor}>{c.nombreCompleto}</option>)}
        </select>
        {hayFiltros && (
          <button
            type="button"
            className="boton boton-secundario"
            onClick={() => cambiar({ ruta: '', vehiculo: '', conductor: '' })}
          >
            Quitar filtros
          </button>
        )}
      </div>

      {resumen && (
        <ul className="servicios-resumen" aria-label="Resumen del día">
          <li><strong>{resumen.servicios}</strong> {resumen.servicios === 1 ? 'servicio' : 'servicios'}</li>
          <li><strong>{resumen.rutas}</strong> {resumen.rutas === 1 ? 'ruta' : 'rutas'}</li>
          <li><strong>{resumen.vehiculos}</strong> {resumen.vehiculos === 1 ? 'vehículo' : 'vehículos'}</li>
          <li><strong>{resumen.conductores}</strong> {resumen.conductores === 1 ? 'conductor' : 'conductores'}</li>
        </ul>
      )}

      {error && <div className="alerta alerta-error">{error}</div>}

      {!datos && !error && <span className="esqueleto servicios-cargando" aria-label="Cargando servicios" />}

      {datos && servicios.length === 0 && (
        <div className="tabla-vacia aparecer">
          {hayFiltros
            ? 'Ningún servicio de ese día coincide con los filtros.'
            : `No hay rutas programadas para el ${textoFechaLarga(fecha)}.`}
          <div className="vacio-acciones">
            <Link to="/programacion/nueva" className="boton">Programar una ruta</Link>
          </div>
        </div>
      )}

      {servicios.length > 0 && (
        <div className={`tabla-contenedor${cargando ? ' tabla-actualizando' : ''}`}>
          <table className="tabla tabla-servicios">
            <thead>
              <tr>
                <th>Horario</th>
                <th>Ruta</th>
                <th>Vehículo</th>
                <th>Conductor</th>
                <th>Estado</th>
                <th><span className="solo-lector">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {servicios.map((s, i) => (
                <tr key={s.idProgramacion} className="aparecer" style={{ '--orden': Math.min(i, 10) }}>
                  <td className="celda-horario">
                    <strong className="servicio-hora">{textoHorario(s.turno)}</strong>
                    <small className="celda-sub">Turno {s.turno?.nombre?.toLowerCase() ?? '—'}</small>
                  </td>
                  <td className="celda-ruta">
                    <strong>{s.ruta.nombre}</strong>
                    <small className="celda-sub">{TIPOS_SERVICIO[s.ruta.tipoServicio] || s.ruta.tipoServicio}</small>
                    {s.alertas.map((a) => <small key={a} className="servicio-alerta">⚠ {a}</small>)}
                  </td>
                  <td className="placa" data-etiqueta="Vehículo">{s.vehiculo?.placa ?? '—'}</td>
                  <td className="celda-conductor" data-etiqueta="Conductor">{s.conductor?.nombre ?? '—'}</td>
                  <td className="celda-estado"><EstadoServicio estado={s.estado} /></td>
                  <td className="acciones celda-acciones">
                    <button
                      type="button"
                      className="boton boton-secundario boton-pequeno"
                      onClick={() => setMapaDe(s)}
                      disabled={!s.ruta.tieneTrazado}
                      title={s.ruta.tieneTrazado ? 'Ver el recorrido en el mapa' : 'La ruta no tiene recorrido'}
                    >
                      Ver recorrido
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <VentanaRecorrido servicio={mapaDe} onCerrar={() => setMapaDe(null)} />
    </section>
  );
}
