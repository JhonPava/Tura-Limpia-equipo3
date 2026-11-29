import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, AlertaExito } from '../../components/Formulario.jsx';
import Confirmar from '../../components/Confirmar.jsx';
import Copiar from '../../components/Copiar.jsx';
import {
  Avatar, CATEGORIAS_LICENCIA, EstadoConductor, EtiquetaLicencia, formatoFecha, situacionLicencia,
} from './conductoresInfo.jsx';
import '../../components/Animaciones.css';
import '../vehiculos/Vehiculos.css';
import './Conductores.css';

/**
 * Detalle de un conductor (GET /api/conductores/:id) con los botones para editar y desactivar
 * (PATCH /api/conductores/:id/desactivar). Desactivar no borra: el conductor queda en estado
 * INACTIVO, deja de salir en la lista y deja de contarse como activo en el dashboard.
 */
export default function DetalleConductor() {
  const { id } = useParams();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [conductor, setConductor] = useState(null);
  const [error, setError] = useState('');
  const [noExiste, setNoExiste] = useState(false);
  const [preguntando, setPreguntando] = useState(false);
  const [desactivando, setDesactivando] = useState(false);

  // Mensaje que deja el formulario al guardar; se borra del historial para que no reaparezca al recargar.
  const [aviso, setAviso] = useState(ubicacion.state?.aviso || '');
  useEffect(() => {
    if (ubicacion.state?.aviso) navegar(ubicacion.pathname, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api(`/api/conductores/${id}`)
      .then(({ conductor: c }) => setConductor(c))
      .catch((e) => (e.status === 404 ? setNoExiste(true) : setError(e.message)));
  }, [id]);

  async function desactivar() {
    setDesactivando(true);
    setError('');
    setAviso('');
    try {
      const { conductor: c } = await api(`/api/conductores/${id}/desactivar`, { method: 'PATCH' });
      setConductor(c);
      setAviso(`Conductor ${c.nombreCompleto} desactivado.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setDesactivando(false);
      setPreguntando(false);
    }
  }

  if (noExiste) {
    return (
      <div className="tarjeta-mensaje aparecer">
        <h1>Conductor no encontrado</h1>
        <p>El conductor que buscas no existe o el enlace está mal escrito.</p>
        <Link to="/conductores" className="boton">Ver todos los conductores</Link>
      </div>
    );
  }

  return (
    <>
      <div className="encabezado">
        <Link to="/conductores" className="migas">← Conductores</Link>
      </div>

      {aviso && <div className="aparecer" key={aviso}><AlertaExito mensaje={aviso} /></div>}
      <AlertaError mensaje={error} />

      {!conductor && !error && <div className="spinner" aria-label="Cargando conductor" />}

      {conductor && (
        <section className="detalle-tarjeta aparecer">
          <div className="detalle-cabecera">
            <Avatar nombre={conductor.nombreCompleto} grande />
            <div>
              <h1>{conductor.nombreCompleto}</h1>
              <div className="detalle-etiquetas">
                <EstadoConductor estado={conductor.estado} />
                {conductor.activo && <EtiquetaLicencia fecha={conductor.vencimientoLicencia} />}
              </div>
            </div>
          </div>

          {!conductor.activo && (
            <div className="alerta alerta-info aparecer" style={{ marginTop: 18 }}>
              Este conductor está desactivado: no aparece en la lista ni se cuenta como activo en el dashboard.
            </div>
          )}

          <TarjetaLicencia conductor={conductor} />

          <dl className="detalle-datos">
            <div>
              <dt>Documento</dt>
              <dd className="documento">{conductor.documento}<Copiar texto={conductor.documento} /></dd>
            </div>
            <div>
              <dt>Teléfono</dt>
              <dd>{conductor.telefono ? <a href={`tel:${conductor.telefono}`}>{conductor.telefono}</a> : '—'}</dd>
            </div>
            <div>
              <dt>Correo electrónico</dt>
              <dd><a href={`mailto:${conductor.correo}`}>{conductor.correo}</a><Copiar texto={conductor.correo} /></dd>
            </div>
            <div>
              <dt>Número de licencia</dt>
              <dd>{conductor.numLicencia}<Copiar texto={conductor.numLicencia} /></dd>
            </div>
          </dl>

          {conductor.activo && (
            <div className="detalle-acciones">
              <Link to={`/conductores/${conductor.idConductor}/editar`} className="boton">Editar</Link>
              <button type="button" className="boton boton-peligro" onClick={() => setPreguntando(true)}>
                Desactivar
              </button>
            </div>
          )}
        </section>
      )}

      {conductor && (
        <Confirmar
          abierto={preguntando}
          titulo={`¿Desactivar a ${conductor.nombreCompleto}?`}
          textoConfirmar="Sí, desactivar"
          peligro
          ocupado={desactivando}
          onConfirmar={desactivar}
          onCancelar={() => setPreguntando(false)}
        >
          <p>Dejará de aparecer en la lista y no se contará como activo en el dashboard.</p>
          <p>No se borra: sus datos y su historial se conservan.</p>
        </Confirmar>
      )}
    </>
  );
}

/** Cuadro de la licencia: categoría grande, qué permite manejar y hasta cuándo es válida. */
function TarjetaLicencia({ conductor }) {
  const situacion = situacionLicencia(conductor.vencimientoLicencia);
  const tono = conductor.activo && situacion.tipo !== 'vigente' ? ` licencia-tarjeta-${situacion.tipo}` : '';
  let estadoTexto = `Válida hasta el ${formatoFecha(conductor.vencimientoLicencia)}`;
  if (situacion.tipo === 'vencida') estadoTexto = `Venció el ${formatoFecha(conductor.vencimientoLicencia)} · renovarla antes de asignarle rutas`;
  if (situacion.tipo === 'por-vencer') estadoTexto = `${situacion.texto} (${formatoFecha(conductor.vencimientoLicencia)})`;

  return (
    <div className={`licencia-tarjeta${tono}`}>
      <span className="licencia-categoria" aria-label={`Categoría ${conductor.categoriaLicencia}`}>
        {conductor.categoriaLicencia}
      </span>
      <strong>{CATEGORIAS_LICENCIA[conductor.categoriaLicencia] || 'Licencia de conducción'}</strong>
      <span className="licencia-vigencia">{estadoTexto}</span>
    </div>
  );
}
