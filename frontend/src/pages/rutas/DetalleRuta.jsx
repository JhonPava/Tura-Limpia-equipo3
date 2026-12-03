import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, AlertaExito } from '../../components/Formulario.jsx';
import Confirmar from '../../components/Confirmar.jsx';
import { EstadoRuta, TIPOS_SERVICIO, formatoFechaHora, textoRecorrido } from './rutasInfo.jsx';
import '../vehiculos/Vehiculos.css';
import './Rutas.css';

/**
 * Detalle de una ruta (GET /api/rutas/:id) con los botones para editar, suspender
 * (PATCH /api/rutas/:id/suspender) y volver a activar (PATCH /api/rutas/:id/activar).
 * Suspender no borra nada: la ruta deja de poderse programar hasta que se active otra vez.
 */
export default function DetalleRuta() {
  const { id } = useParams();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [ruta, setRuta] = useState(null);
  const [error, setError] = useState('');
  const [noExiste, setNoExiste] = useState(false);
  const [preguntando, setPreguntando] = useState(false);
  const [cambiando, setCambiando] = useState(false);

  const [aviso, setAviso] = useState(ubicacion.state?.aviso || '');
  useEffect(() => {
    if (ubicacion.state?.aviso) navegar(ubicacion.pathname, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api(`/api/rutas/${id}`)
      .then(({ ruta: r }) => setRuta(r))
      .catch((e) => (e.status === 404 ? setNoExiste(true) : setError(e.message)));
  }, [id]);

  async function cambiarEstado(accion) {
    setCambiando(true);
    setError('');
    setAviso('');
    try {
      const { ruta: r } = await api(`/api/rutas/${id}/${accion}`, { method: 'PATCH' });
      setRuta(r);
      setAviso(accion === 'suspender' ? `La ruta ${r.nombre} quedó suspendida.` : `La ruta ${r.nombre} está activa otra vez.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setCambiando(false);
      setPreguntando(false);
    }
  }

  if (noExiste) {
    return (
      <div className="tarjeta-mensaje">
        <h1>Ruta no encontrada</h1>
        <p>La ruta que buscas no existe o el enlace está mal escrito.</p>
        <Link to="/rutas" className="boton">Ver todas las rutas</Link>
      </div>
    );
  }

  return (
    <>
      <div className="encabezado">
        <Link to="/rutas" className="migas">← Rutas</Link>
      </div>

      <AlertaExito mensaje={aviso} />
      <AlertaError mensaje={error} />

      {!ruta && !error && <div className="spinner" aria-label="Cargando ruta" />}

      {ruta && (
        <>
          <section className="detalle-tarjeta">
            <div className="detalle-titulo">
              <h1>{ruta.nombre}</h1>
              <EstadoRuta estado={ruta.estado} />
            </div>
            <p className="texto-suave">{ruta.descripcion}</p>

            {ruta.estado === 'SUSPENDIDA' && (
              <div className="alerta alerta-info" style={{ marginTop: 16 }}>
                Esta ruta está suspendida: no se puede programar hasta que se active otra vez.
              </div>
            )}

            <dl className="detalle-datos">
              <div><dt>Tipo de servicio</dt><dd>{TIPOS_SERVICIO[ruta.tipoServicio] || ruta.tipoServicio}</dd></div>
              <div><dt>Programaciones activas</dt><dd>{ruta.programacionesActivas}</dd></div>
              <div style={{ gridColumn: '1 / -1' }}>
                <dt>Barrios que recorre</dt>
                <dd>
                  {ruta.barrios.length ? (
                    <ol className="lista-chips">
                      {ruta.barrios.map((b, i) => <li key={b.idBarrio}>{i + 1}. {b.nombre}</li>)}
                    </ol>
                  ) : 'Sin barrios asignados'}
                </dd>
              </div>
            </dl>

            <div className="detalle-acciones">
              <Link to={`/rutas/${ruta.idRuta}/editar`} className="boton">Editar</Link>
              {ruta.estado === 'ACTIVA' && ruta.tieneTrazado && (
                <Link to={`/programacion/nueva?ruta=${ruta.idRuta}`} className="boton boton-secundario">Programar esta ruta</Link>
              )}
              {ruta.estado === 'ACTIVA' ? (
                <button type="button" className="boton boton-peligro" onClick={() => setPreguntando(true)} disabled={cambiando}>
                  Suspender
                </button>
              ) : (
                <button type="button" className="boton" onClick={() => cambiarEstado('activar')} disabled={cambiando}>
                  {cambiando ? 'Activando…' : 'Activar'}
                </button>
              )}
            </div>
          </section>

          <section className="recorrido-tarjeta" id="recorrido" aria-label="Recorrido de la ruta">
            <h2>Recorrido</h2>
            {ruta.tieneTrazado ? (
              <p className="texto-suave">
                El recorrido tiene {textoRecorrido(ruta)}. Se actualizó el {formatoFechaHora(ruta.trazadoActualizadoEn)}
              </p>
            ) : (
              <p className="texto-suave">
                Esta ruta todavía no tiene el recorrido trazado. Sin recorrido no se puede programar.
              </p>
            )}
          </section>

          <Confirmar
            abierto={preguntando}
            titulo={`¿Suspender la ruta ${ruta.nombre}?`}
            textoConfirmar="Sí, suspender"
            peligro
            ocupado={cambiando}
            onConfirmar={() => cambiarEstado('suspender')}
            onCancelar={() => setPreguntando(false)}
          >
            <p>Mientras esté suspendida no se podrá programar.</p>
            {ruta.programacionesActivas > 0 && (
              <p>
                Tiene {ruta.programacionesActivas === 1 ? '1 programación activa' : `${ruta.programacionesActivas} programaciones activas`};
                aparecerán con un aviso hasta que actives la ruta o las canceles.
              </p>
            )}
            <p>No se borra nada: puedes activarla otra vez cuando quieras.</p>
          </Confirmar>
        </>
      )}
    </>
  );
}
