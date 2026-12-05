import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, AlertaExito } from '../../components/Formulario.jsx';
import { ESTADOS_RUTA, EstadoRuta, TIPOS_SERVICIO, textoRecorrido } from './rutasInfo.jsx';
import '../vehiculos/Vehiculos.css';
import './Rutas.css';

/**
 * Lista de rutas (GET /api/rutas).
 * Filtros: texto (nombre o descripción), estado y tipo de servicio.
 */
export default function ListaRutas() {
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [rutas, setRutas] = useState(null);
  const [error, setError] = useState('');
  const [buscar, setBuscar] = useState('');
  const [estado, setEstado] = useState('');
  const [tipo, setTipo] = useState('');

  // Mensaje que deja otra pantalla al volver; se borra del historial para que no reaparezca al recargar.
  const [aviso] = useState(ubicacion.state?.aviso || '');
  useEffect(() => {
    if (ubicacion.state?.aviso) navegar(ubicacion.pathname, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // Espera un momento mientras se escribe, para no consultar en cada tecla.
    const espera = setTimeout(() => {
      const parametros = new URLSearchParams();
      if (buscar.trim()) parametros.set('buscar', buscar.trim());
      if (estado) parametros.set('estado', estado);
      if (tipo) parametros.set('tipoServicio', tipo);

      setError('');
      api(`/api/rutas?${parametros}`)
        .then((datos) => setRutas(datos.rutas))
        .catch((e) => {
          setError(e.message);
          setRutas([]);
        });
    }, 250);
    return () => clearTimeout(espera);
  }, [buscar, estado, tipo]);

  return (
    <>
      <div className="encabezado encabezado-con-accion">
        <div>
          <Link to="/dashboard" className="migas">← Panel</Link>
          <h1>Rutas</h1>
          <p className="texto-suave">Rutas de recolección y barrido, su recorrido en el mapa y su estado.</p>
        </div>
        <div className="acciones-encabezado">
          <Link to="/barrios" className="boton boton-secundario">Barrios</Link>
          <Link to="/rutas/nueva" className="boton">+ Crear ruta</Link>
        </div>
      </div>

      <AlertaExito mensaje={aviso} />

      <div className="filtros">
        <input
          type="search"
          placeholder="Buscar por nombre o descripción"
          aria-label="Buscar rutas"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
        />
        <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS_RUTA).map(([valor, texto]) => (
            <option key={valor} value={valor}>{texto}</option>
          ))}
        </select>
        <select aria-label="Filtrar por tipo de servicio" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">Todos los servicios</option>
          {Object.entries(TIPOS_SERVICIO).map(([valor, texto]) => (
            <option key={valor} value={valor}>{texto}</option>
          ))}
        </select>
      </div>

      <AlertaError mensaje={error} />

      {rutas === null && <div className="spinner" aria-label="Cargando rutas" />}

      {rutas?.length === 0 && !error && (
        <div className="tabla-vacia">
          {buscar || estado || tipo ? 'Ninguna ruta coincide con la búsqueda.' : 'Todavía no hay rutas registradas.'}
        </div>
      )}

      {rutas?.length > 0 && (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Ruta</th>
                <th>Servicio</th>
                <th>Barrios</th>
                <th>Recorrido</th>
                <th>Estado</th>
                <th><span className="solo-lector">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {rutas.map((r) => (
                <tr key={r.idRuta} onClick={() => navegar(`/rutas/${r.idRuta}`)}>
                  <td>
                    <span className="ruta-nombre">{r.nombre}</span>
                    {r.descripcion && <span className="ruta-descripcion">{r.descripcion}</span>}
                  </td>
                  <td>{TIPOS_SERVICIO[r.tipoServicio] || r.tipoServicio}</td>
                  <td>{r.barrios.length ? r.barrios.map((b) => b.nombre).join(', ') : '—'}</td>
                  <td className={r.tieneTrazado ? 'con-trazado' : 'sin-trazado'}>{textoRecorrido(r)}</td>
                  <td><EstadoRuta estado={r.estado} /></td>
                  <td className="acciones" onClick={(e) => e.stopPropagation()}>
                    <Link to={`/rutas/${r.idRuta}`}>Ver</Link>
                    <Link to={`/rutas/${r.idRuta}/editar`}>Editar</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="tabla-total">{rutas.length === 1 ? '1 ruta' : `${rutas.length} rutas`}</p>
        </div>
      )}
    </>
  );
}
