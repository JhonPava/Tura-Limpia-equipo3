import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, AlertaExito } from '../../components/Formulario.jsx';
import Confirmar from '../../components/Confirmar.jsx';
import { TIPOS_SERVICIO } from '../rutas/rutasInfo.jsx';
import { EstadoProgramacion, textoDias, textoHorario, textoVigencia } from './programacionInfo.jsx';
import '../vehiculos/Vehiculos.css';
import './Programacion.css';

// Lo que pregunta la ventana de confirmación antes de cada acción.
const ACCIONES = {
  desactivar: {
    titulo: '¿Desactivar esta programación?',
    texto: 'Deja de salir en los servicios del día. Puedes volver a activarla cuando quieras.',
    boton: 'Sí, desactivar',
    aviso: 'Programación desactivada.',
  },
  cancelar: {
    titulo: '¿Cancelar esta programación?',
    texto: 'Queda anulada y ya no se puede volver a activar. Si solo quieres pausarla, mejor desactívala.',
    boton: 'Sí, cancelar',
    aviso: 'Programación cancelada.',
  },
};

/**
 * Detalle de una programación (GET /api/programaciones/:id) con sus acciones:
 * editar, desactivar (PATCH …/desactivar), volver a activar (PATCH …/activar) y cancelar (PATCH …/cancelar).
 * Activar revisa otra vez las reglas y los conflictos; si hay conflictos pregunta si se activa igual.
 */
export default function DetalleProgramacion() {
  const { id } = useParams();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [programacion, setProgramacion] = useState(null);
  const [error, setError] = useState('');
  const [noExiste, setNoExiste] = useState(false);
  const [preguntando, setPreguntando] = useState('');
  const [conflictos, setConflictos] = useState([]);
  const [ocupado, setOcupado] = useState(false);

  const [aviso, setAviso] = useState(ubicacion.state?.aviso || '');
  useEffect(() => {
    if (ubicacion.state?.aviso) navegar(ubicacion.pathname, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api(`/api/programaciones/${id}`)
      .then(({ programacion: p }) => setProgramacion(p))
      .catch((e) => (e.status === 404 ? setNoExiste(true) : setError(e.message)));
  }, [id]);

  async function ejecutar(accion, cuerpo) {
    setOcupado(true);
    setError('');
    setAviso('');
    try {
      const { programacion: p } = await api(`/api/programaciones/${id}/${accion}`, { method: 'PATCH', body: cuerpo });
      setProgramacion(p);
      setAviso(accion === 'activar' ? 'Programación activa otra vez.' : ACCIONES[accion].aviso);
      setConflictos([]);
      setPreguntando('');
    } catch (e) {
      if (e.codigo === 'CONFLICTO_PROGRAMACION') {
        setConflictos(e.detalles?.conflictos || []);
        setPreguntando('conflictos');
      } else {
        setError(e.message);
        setPreguntando('');
      }
    } finally {
      setOcupado(false);
    }
  }

  if (noExiste) {
    return (
      <div className="tarjeta-mensaje">
        <h1>Programación no encontrada</h1>
        <p>La programación que buscas no existe o el enlace está mal escrito.</p>
        <Link to="/programacion" className="boton">Ver la programación</Link>
      </div>
    );
  }

  const p = programacion;
  const accion = ACCIONES[preguntando];

  return (
    <>
      <div className="encabezado">
        <Link to="/programacion" className="migas">← Programación</Link>
      </div>

      <AlertaExito mensaje={aviso} />
      <AlertaError mensaje={error} />

      {!p && !error && <div className="spinner" aria-label="Cargando programación" />}

      {p && (
        <section className="detalle-tarjeta">
          <div className="detalle-titulo">
            <h1>{p.ruta.nombre}</h1>
            <EstadoProgramacion estado={p.estado} />
          </div>
          <p className="texto-suave">
            {TIPOS_SERVICIO[p.ruta.tipoServicio] || p.ruta.tipoServicio} · {textoDias(p.dias)} · {textoHorario(p.turno)}
          </p>

          {p.alertas.length > 0 && (
            <div className="alerta alerta-advertencia" role="status" style={{ marginTop: 16 }}>
              <strong>Esta programación necesita atención:</strong>
              <ul>{p.alertas.map((a) => <li key={a}>{a}</li>)}</ul>
            </div>
          )}
          {p.estado === 'CANCELADA' && (
            <div className="alerta alerta-info" style={{ marginTop: 16 }}>
              Esta programación fue cancelada: se conserva como historial, pero ya no se puede editar ni activar.
            </div>
          )}
          {p.estado === 'INACTIVA' && (
            <div className="alerta alerta-info" style={{ marginTop: 16 }}>
              Esta programación está desactivada: no sale en los servicios del día hasta que la actives.
            </div>
          )}

          <dl className="detalle-datos">
            <div>
              <dt>Vehículo</dt>
              <dd>{p.vehiculo ? <Link to={`/vehiculos/${p.vehiculo.idVehiculo}`} className="enlace placa">{p.vehiculo.placa}</Link> : '—'}</dd>
            </div>
            <div>
              <dt>Conductor</dt>
              <dd>{p.conductor ? <Link to={`/conductores/${p.conductor.idConductor}`} className="enlace">{p.conductor.nombre}</Link> : '—'}</dd>
            </div>
            <div><dt>Turno</dt><dd>{p.turno ? `${p.turno.nombre} · ${textoHorario(p.turno)}` : '—'}</dd></div>
            <div><dt>Días de servicio</dt><dd>{textoDias(p.dias)}</dd></div>
            <div><dt>Vigencia</dt><dd>{textoVigencia(p)}</dd></div>
            <div>
              <dt>Recorrido</dt>
              <dd><Link to={`/rutas/${p.ruta.idRuta}#recorrido`} className="enlace">Ver la ruta en el mapa</Link></dd>
            </div>
          </dl>

          <div className="detalle-acciones">
            {p.estado === 'ACTIVA' && (
              <>
                <Link to={`/programacion/${p.idProgramacion}/editar`} className="boton">Editar</Link>
                <button type="button" className="boton boton-secundario" onClick={() => setPreguntando('desactivar')} disabled={ocupado}>
                  Desactivar
                </button>
              </>
            )}
            {p.estado === 'INACTIVA' && (
              <button type="button" className="boton" onClick={() => ejecutar('activar')} disabled={ocupado}>
                {ocupado ? 'Activando…' : 'Activar'}
              </button>
            )}
            {['ACTIVA', 'INACTIVA'].includes(p.estado) && (
              <button type="button" className="boton boton-peligro" onClick={() => setPreguntando('cancelar')} disabled={ocupado}>
                Cancelar programación
              </button>
            )}
          </div>
        </section>
      )}

      {p && (
        <Confirmar
          abierto={Boolean(preguntando)}
          titulo={accion ? accion.titulo : '¿Activar a pesar de los conflictos?'}
          textoConfirmar={accion ? accion.boton : 'Sí, activar igual'}
          textoCancelar="No"
          peligro={preguntando === 'cancelar'}
          ocupado={ocupado}
          onConfirmar={() => (accion ? ejecutar(preguntando) : ejecutar('activar', { ignorarConflictos: true }))}
          onCancelar={() => setPreguntando('')}
        >
          {accion ? <p>{accion.texto}</p> : (
            <ul>{conflictos.map((c) => <li key={`${c.idProgramacion}-${c.recurso}`}>{c.mensaje}</li>)}</ul>
          )}
        </Confirmar>
      )}
    </>
  );
}
