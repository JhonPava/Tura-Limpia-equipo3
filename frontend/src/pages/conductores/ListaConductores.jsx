import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, AlertaExito } from '../../components/Formulario.jsx';
import useAtajoTeclado from '../../hooks/useAtajoTeclado.js';
import {
  Avatar, EstadoConductor, EtiquetaLicencia, formatoFecha, licenciaPorRevisar,
} from './conductoresInfo.jsx';
import '../../components/Animaciones.css';
import '../vehiculos/Vehiculos.css';
import './Conductores.css';

// Pestañas de la lista. "Vigentes" (todos menos los desactivados) es lo que se ve al entrar.
const PESTANAS = [
  { valor: 'vigentes', texto: 'Vigentes', incluye: (c) => c.estado !== 'INACTIVO' },
  { valor: 'ACTIVO', texto: 'Activos', incluye: (c) => c.estado === 'ACTIVO' },
  { valor: 'SUSPENDIDO', texto: 'Suspendidos', incluye: (c) => c.estado === 'SUSPENDIDO' },
  { valor: 'INACTIVO', texto: 'Desactivados', incluye: (c) => c.estado === 'INACTIVO' },
  { valor: 'todos', texto: 'Todos', incluye: () => true },
];

/**
 * Lista de conductores (GET /api/conductores).
 *
 * - La búsqueda (nombre, documento o licencia) la hace el backend.
 * - Se piden también los desactivados (?incluirInactivos=true) para que cada pestaña muestre
 *   cuántos hay; el filtro por pestaña y "licencias por revisar" se aplica aquí mismo.
 * - Los filtros quedan en la dirección (/conductores?estado=ACTIVO&buscar=rivas), así que
 *   sobreviven al recargar y se conservan al volver desde el detalle de un conductor.
 * - Atajo: la tecla / pone el cursor en el buscador.
 */
export default function ListaConductores() {
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [parametros, setParametros] = useSearchParams();
  const pestana = PESTANAS.find((p) => p.valor === parametros.get('estado')) || PESTANAS[0];
  const soloLicencias = parametros.get('licencia') === 'revisar';
  const buscarEnUrl = parametros.get('buscar') || '';

  const [texto, setTexto] = useState(buscarEnUrl);
  const [conductores, setConductores] = useState(null);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState('');
  const buscador = useRef(null);

  useAtajoTeclado('/', useCallback(() => buscador.current?.focus(), []));

  // Mensaje que deja otra pantalla al volver; se borra del historial para que no reaparezca al recargar.
  const [aviso] = useState(ubicacion.state?.aviso || '');
  useEffect(() => {
    if (ubicacion.state?.aviso) navegar(`${ubicacion.pathname}${ubicacion.search}`, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Cambia un filtro de la dirección sin tocar los demás. */
  const cambiarFiltro = useCallback((nombre, valor) => {
    setParametros((actuales) => {
      const nuevos = new URLSearchParams(actuales);
      if (valor) nuevos.set(nombre, valor);
      else nuevos.delete(nombre);
      return nuevos;
    }, { replace: nombre === 'buscar' }); // al escribir no se llena el historial con cada letra
  }, [setParametros]);

  // Espera un momento mientras se escribe antes de pasar la búsqueda a la dirección.
  useEffect(() => {
    const espera = setTimeout(() => cambiarFiltro('buscar', texto.trim()), 250);
    return () => clearTimeout(espera);
  }, [texto, cambiarFiltro]);

  // Consulta al backend cada vez que cambia la búsqueda.
  useEffect(() => {
    let vigente = true;
    const consulta = new URLSearchParams({ incluirInactivos: 'true' });
    if (buscarEnUrl) consulta.set('buscar', buscarEnUrl);

    setActualizando(true);
    setError('');
    api(`/api/conductores?${consulta}`)
      .then((datos) => vigente && setConductores(datos.conductores))
      .catch((e) => {
        if (!vigente) return;
        setError(e.message);
        setConductores([]);
      })
      .finally(() => vigente && setActualizando(false));
    return () => { vigente = false; }; // si llega una respuesta vieja, se ignora
  }, [buscarEnUrl]);

  const cantidades = useMemo(
    () => Object.fromEntries(PESTANAS.map((p) => [p.valor, conductores?.filter(p.incluye).length ?? 0])),
    [conductores],
  );
  const porRevisar = useMemo(() => conductores?.filter(licenciaPorRevisar).length ?? 0, [conductores]);
  const visibles = useMemo(
    () => conductores?.filter((c) => pestana.incluye(c) && (!soloLicencias || licenciaPorRevisar(c))),
    [conductores, pestana, soloLicencias],
  );

  const hayFiltros = Boolean(buscarEnUrl) || soloLicencias || pestana !== PESTANAS[0];
  function limpiarFiltros() {
    setTexto('');
    setParametros({});
  }

  return (
    <>
      <div className="encabezado encabezado-con-accion">
        <div>
          <Link to="/dashboard" className="migas">← Panel</Link>
          <h1>Conductores</h1>
          <p className="texto-suave">Personal que maneja los vehículos, sus licencias y su estado.</p>
        </div>
        <Link to="/conductores/nuevo" className="boton">+ Registrar conductor</Link>
      </div>

      {aviso && <div className="aparecer"><AlertaExito mensaje={aviso} /></div>}

      <div className="pestanas" role="tablist" aria-label="Filtrar por estado">
        {PESTANAS.map((p) => (
          <button
            key={p.valor}
            type="button"
            role="tab"
            className="pestana"
            aria-selected={p === pestana}
            onClick={() => cambiarFiltro('estado', p === PESTANAS[0] ? '' : p.valor)}
          >
            {p.texto}
            <span className="pestana-cantidad">{conductores ? cantidades[p.valor] : '·'}</span>
          </button>
        ))}
      </div>

      <div className="filtros">
        <div className="buscador">
          <input
            ref={buscador}
            type="search"
            placeholder="Buscar por nombre, documento o licencia"
            aria-label="Buscar conductores"
            aria-keyshortcuts="/"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          {!texto && <kbd title="Presiona / para buscar">/</kbd>}
        </div>
        <button
          type="button"
          className="filtro-licencias"
          aria-pressed={soloLicencias}
          disabled={!soloLicencias && porRevisar === 0}
          onClick={() => cambiarFiltro('licencia', soloLicencias ? '' : 'revisar')}
          title="Licencias vencidas o que vencen en los próximos 30 días"
        >
          {porRevisar > 0 && <span className="punto-aviso" aria-hidden="true" />}
          Licencias por revisar ({porRevisar})
        </button>
      </div>

      <AlertaError mensaje={error} />

      {conductores === null && <TablaCargando />}

      {visibles?.length === 0 && !error && (
        <div className="tabla-vacia aparecer">
          {hayFiltros ? 'Ningún conductor coincide con los filtros.' : 'Todavía no hay conductores registrados.'}
          <div className="vacio-acciones">
            {hayFiltros ? (
              <button type="button" className="boton boton-secundario" onClick={limpiarFiltros}>Limpiar filtros</button>
            ) : (
              <Link to="/conductores/nuevo" className="boton">Registrar el primero</Link>
            )}
          </div>
        </div>
      )}

      {visibles?.length > 0 && (
        <div className={`tabla-contenedor${actualizando ? ' tabla-actualizando' : ''}`}>
          <table className="tabla">
            <thead>
              <tr>
                <th>Conductor</th>
                <th className="columna-opcional">Documento</th>
                <th className="columna-opcional">Licencia</th>
                <th>Vence</th>
                <th>Estado</th>
                <th><span className="solo-lector">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((c, i) => (
                <tr
                  key={c.idConductor}
                  className={`aparecer${c.activo ? '' : ' fila-inactiva'}`}
                  style={{ '--orden': Math.min(i, 10) }}
                  onClick={() => navegar(`/conductores/${c.idConductor}`)}
                >
                  <td>
                    <span className="persona">
                      <Avatar nombre={c.nombreCompleto} />
                      <span className="persona-texto">
                        <strong>{c.nombreCompleto}</strong>
                        <small>{c.correo}</small>
                      </span>
                    </span>
                  </td>
                  <td className="documento columna-opcional">{c.documento}</td>
                  <td className="columna-opcional sin-salto">{c.numLicencia} · {c.categoriaLicencia}</td>
                  <td>
                    <span className="licencia">
                      {formatoFecha(c.vencimientoLicencia)}
                      {c.activo && <EtiquetaLicencia fecha={c.vencimientoLicencia} />}
                    </span>
                  </td>
                  <td><EstadoConductor estado={c.estado} /></td>
                  <td className="acciones" onClick={(e) => e.stopPropagation()}>
                    <Link to={`/conductores/${c.idConductor}`}>Ver</Link>
                    {c.activo && <Link to={`/conductores/${c.idConductor}/editar`}>Editar</Link>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="tabla-total">
            {visibles.length === 1 ? '1 conductor' : `${visibles.length} conductores`}
          </p>
        </div>
      )}
    </>
  );
}

/** Filas grises con brillo mientras llega la primera respuesta. */
function TablaCargando() {
  return (
    <div className="tabla-contenedor" aria-busy="true" aria-label="Cargando conductores">
      <table className="tabla">
        <tbody>
          {[0, 1, 2, 3].map((fila) => (
            <tr key={fila} className="fila-esqueleto">
              <td>
                <span className="persona">
                  <span className="esqueleto" style={{ width: 36, height: 36, borderRadius: '50%' }} />
                  <span className="esqueleto" style={{ width: 150 }} />
                </span>
              </td>
              <td><span className="esqueleto" style={{ width: 90 }} /></td>
              <td><span className="esqueleto" style={{ width: 120 }} /></td>
              <td><span className="esqueleto" style={{ width: 80 }} /></td>
              <td><span className="esqueleto" style={{ width: 70, height: 22, borderRadius: 999 }} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
