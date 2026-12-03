import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, AlertaExito } from '../../components/Formulario.jsx';
import {
  ESTADOS_PROGRAMACION, EstadoProgramacion, textoDias, textoHorario, textoVigencia,
} from './programacionInfo.jsx';
import '../vehiculos/Vehiculos.css';
import './Programacion.css';

/**
 * Lista de programaciones (GET /api/programaciones).
 * Filtros: estado, ruta, vehículo, conductor y fecha (las que tienen servicio ese día).
 * Si una programación activa tiene un problema (ruta suspendida, vehículo en mantenimiento…)
 * se muestra un aviso en su fila.
 */
export default function ListaProgramaciones() {
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [programaciones, setProgramaciones] = useState(null);
  const [opciones, setOpciones] = useState({ rutas: [], vehiculos: [], conductores: [] });
  const [error, setError] = useState('');
  const [filtros, setFiltros] = useState({ estado: 'ACTIVA', idRuta: '', idVehiculo: '', idConductor: '', fecha: '' });

  const [aviso] = useState(ubicacion.state?.aviso || '');
  useEffect(() => {
    if (ubicacion.state?.aviso) navegar(ubicacion.pathname, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Opciones de los filtros (una sola vez). Si alguna falla, ese filtro queda vacío.
  useEffect(() => {
    Promise.allSettled([
      api('/api/rutas'),
      api('/api/vehiculos'),
      api('/api/conductores?incluirInactivos=true'),
    ]).then(([rutas, vehiculos, conductores]) => setOpciones({
      rutas: rutas.value?.rutas || [],
      vehiculos: vehiculos.value?.vehiculos || [],
      conductores: conductores.value?.conductores || [],
    }));
  }, []);

  useEffect(() => {
    const parametros = new URLSearchParams();
    Object.entries(filtros).forEach(([clave, valor]) => valor && parametros.set(clave, valor));

    setError('');
    api(`/api/programaciones?${parametros}`)
      .then((datos) => setProgramaciones(datos.programaciones))
      .catch((e) => {
        setError(e.message);
        setProgramaciones([]);
      });
  }, [filtros]);

  const cambiarFiltro = (e) => setFiltros((f) => ({ ...f, [e.target.name]: e.target.value }));
  const hayFiltros = filtros.idRuta || filtros.idVehiculo || filtros.idConductor || filtros.fecha;

  return (
    <>
      <div className="encabezado encabezado-con-accion">
        <div>
          <Link to="/dashboard" className="migas">← Panel</Link>
          <h1>Programación</h1>
          <p className="texto-suave">Qué ruta sale, con qué vehículo y conductor, en qué turno y qué días.</p>
        </div>
        <div className="acciones-encabezado">
          <Link to="/turnos" className="boton boton-secundario">Turnos</Link>
          <Link to="/programacion/nueva" className="boton">+ Programar ruta</Link>
        </div>
      </div>

      <AlertaExito mensaje={aviso} />

      <div className="filtros filtros-programacion">
        <select name="estado" aria-label="Filtrar por estado" value={filtros.estado} onChange={cambiarFiltro}>
          <option value="">Todos los estados</option>
          {['ACTIVA', 'INACTIVA', 'CANCELADA'].map((valor) => (
            <option key={valor} value={valor}>{ESTADOS_PROGRAMACION[valor]}s</option>
          ))}
        </select>
        <select name="idRuta" aria-label="Filtrar por ruta" value={filtros.idRuta} onChange={cambiarFiltro}>
          <option value="">Todas las rutas</option>
          {opciones.rutas.map((r) => <option key={r.idRuta} value={r.idRuta}>{r.nombre}</option>)}
        </select>
        <select name="idVehiculo" aria-label="Filtrar por vehículo" value={filtros.idVehiculo} onChange={cambiarFiltro}>
          <option value="">Todos los vehículos</option>
          {opciones.vehiculos.map((v) => <option key={v.idVehiculo} value={v.idVehiculo}>{v.placa}</option>)}
        </select>
        <select name="idConductor" aria-label="Filtrar por conductor" value={filtros.idConductor} onChange={cambiarFiltro}>
          <option value="">Todos los conductores</option>
          {opciones.conductores.map((c) => <option key={c.idConductor} value={c.idConductor}>{c.nombreCompleto}</option>)}
        </select>
        <input type="date" name="fecha" aria-label="Con servicio el día" title="Con servicio el día"
          value={filtros.fecha} onChange={cambiarFiltro} />
        {(hayFiltros || filtros.estado !== 'ACTIVA') && (
          <button type="button" className="boton boton-secundario"
            onClick={() => setFiltros({ estado: 'ACTIVA', idRuta: '', idVehiculo: '', idConductor: '', fecha: '' })}>
            Limpiar
          </button>
        )}
      </div>

      <AlertaError mensaje={error} />

      {programaciones === null && <div className="spinner" aria-label="Cargando programaciones" />}

      {programaciones?.length === 0 && !error && (
        <div className="tabla-vacia">
          {hayFiltros ? 'Ninguna programación coincide con los filtros.' : 'No hay programaciones en este estado.'}
        </div>
      )}

      {programaciones?.length > 0 && (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Ruta</th>
                <th>Vehículo</th>
                <th>Conductor</th>
                <th>Turno</th>
                <th>Días</th>
                <th>Vigencia</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {programaciones.map((p) => (
                <tr key={p.idProgramacion} className={p.estado === 'ACTIVA' ? '' : 'fila-inactiva'}
                  onClick={() => navegar(`/programacion/${p.idProgramacion}`)}>
                  <td>
                    <span className="celda-principal">{p.ruta.nombre}</span>
                    {p.alertas.length > 0 && (
                      <span className="aviso-fila" title={p.alertas.join(' ')}>
                        ⚠ {p.alertas.length === 1 ? p.alertas[0] : `${p.alertas.length} avisos`}
                      </span>
                    )}
                  </td>
                  <td><strong className="placa">{p.vehiculo?.placa || '—'}</strong></td>
                  <td>{p.conductor?.nombre || '—'}</td>
                  <td>
                    <span className="celda-principal">{p.turno?.nombre || '—'}</span>
                    <span className="celda-secundaria">{textoHorario(p.turno)}</span>
                  </td>
                  <td>{textoDias(p.dias)}</td>
                  <td>{textoVigencia(p)}</td>
                  <td><EstadoProgramacion estado={p.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="tabla-total">
            {programaciones.length === 1 ? '1 programación' : `${programaciones.length} programaciones`}
          </p>
        </div>
      )}
    </>
  );
}
