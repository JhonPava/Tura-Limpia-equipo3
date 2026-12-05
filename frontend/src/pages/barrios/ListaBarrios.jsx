import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, AlertaExito } from '../../components/Formulario.jsx';
import '../vehiculos/Vehiculos.css';
import '../rutas/Rutas.css';

/**
 * Lista de barrios o sectores (GET /api/barrios).
 * Muestra cuántas rutas pasan por cada barrio. Un clic en la fila abre el formulario para editarlo.
 */
export default function ListaBarrios() {
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [barrios, setBarrios] = useState(null);
  const [error, setError] = useState('');
  const [buscar, setBuscar] = useState('');
  const [incluirInactivos, setIncluirInactivos] = useState(false);

  const [aviso] = useState(ubicacion.state?.aviso || '');
  useEffect(() => {
    if (ubicacion.state?.aviso) navegar(ubicacion.pathname, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const espera = setTimeout(() => {
      const parametros = new URLSearchParams();
      if (buscar.trim()) parametros.set('buscar', buscar.trim());
      if (incluirInactivos) parametros.set('incluirInactivos', 'true');

      setError('');
      api(`/api/barrios?${parametros}`)
        .then((datos) => setBarrios(datos.barrios))
        .catch((e) => {
          setError(e.message);
          setBarrios([]);
        });
    }, 250);
    return () => clearTimeout(espera);
  }, [buscar, incluirInactivos]);

  return (
    <>
      <div className="encabezado encabezado-con-accion">
        <div>
          <Link to="/rutas" className="migas">← Rutas</Link>
          <h1>Barrios y sectores</h1>
          <p className="texto-suave">Zonas de Buenaventura por las que pasan las rutas.</p>
        </div>
        <Link to="/barrios/nuevo" className="boton">+ Registrar barrio</Link>
      </div>

      <AlertaExito mensaje={aviso} />

      <div className="filtros">
        <input
          type="search"
          placeholder="Buscar por barrio o comuna"
          aria-label="Buscar barrios"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
        />
        <label className="casilla">
          <input type="checkbox" checked={incluirInactivos} onChange={(e) => setIncluirInactivos(e.target.checked)} />
          Ver inactivos
        </label>
      </div>

      <AlertaError mensaje={error} />

      {barrios === null && <div className="spinner" aria-label="Cargando barrios" />}

      {barrios?.length === 0 && !error && (
        <div className="tabla-vacia">
          {buscar ? 'Ningún barrio coincide con la búsqueda.' : 'Todavía no hay barrios registrados.'}
        </div>
      )}

      {barrios?.length > 0 && (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Barrio o sector</th>
                <th>Comuna</th>
                <th className="numero">Rutas</th>
                <th>Estado</th>
                <th><span className="solo-lector">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {barrios.map((b) => (
                <tr
                  key={b.idBarrio}
                  className={b.estado === 'ACTIVO' ? '' : 'fila-inactiva'}
                  onClick={() => navegar(`/barrios/${b.idBarrio}/editar`)}
                >
                  <td><strong>{b.nombre}</strong></td>
                  <td>{b.comuna || '—'}</td>
                  <td className="numero">{b.rutas}</td>
                  <td>
                    <span className={`estado ${b.estado === 'ACTIVO' ? 'estado-ruta-activa' : 'estado-inactivo'}`}>
                      {b.estado === 'ACTIVO' ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="acciones" onClick={(e) => e.stopPropagation()}>
                    <Link to={`/barrios/${b.idBarrio}/editar`}>Editar</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="tabla-total">{barrios.length === 1 ? '1 barrio' : `${barrios.length} barrios`}</p>
        </div>
      )}
    </>
  );
}
