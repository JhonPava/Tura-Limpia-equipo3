import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, Campo, erroresDelFormulario } from '../../components/Formulario.jsx';
import Confirmar from '../../components/Confirmar.jsx';
import {
  CATEGORIAS_LICENCIA, ESTADOS_CONDUCTOR, ESTADOS_EDITABLES, formatoFecha, situacionLicencia,
} from './conductoresInfo.jsx';
import '../../components/Animaciones.css';
import '../vehiculos/Vehiculos.css';
import './Conductores.css';

const VACIO = {
  nombres: '',
  apellidos: '',
  documento: '',
  telefono: '',
  correo: '',
  numLicencia: '',
  categoriaLicencia: '',
  vencimientoLicencia: '',
  estado: 'ACTIVO',
};

// Orden de los campos en pantalla: sirve para llevar el cursor al primero que tenga error.
const ORDEN_CAMPOS = Object.keys(VACIO);

// Mientras se escribe, algunos campos se limpian solos para evitar errores comunes.
const LIMPIEZA = {
  documento: (v) => v.replace(/\D/g, ''), // solo números, sin puntos ni espacios
  telefono: (v) => v.replace(/[^\d+]/g, ''), // números y, si acaso, el + del indicativo
  numLicencia: (v) => v.toUpperCase(),
  correo: (v) => v.replace(/\s/g, '').toLowerCase(),
};

/**
 * Formulario para registrar (POST /api/conductores) o editar (PUT /api/conductores/:id) un conductor.
 * Si la URL trae :id es edición: primero carga el conductor y llena los campos.
 *
 * Las validaciones las hace el backend; si algo está mal, el mensaje de cada campo se muestra
 * debajo de ese campo (por ejemplo, documento, licencia o correo repetidos), el general arriba
 * y el cursor salta al primer campo con error.
 *
 * Ayudas: limpia documento/teléfono/licencia/correo al escribir, explica cada categoría de licencia,
 * dice cuándo vence la licencia elegida y avisa antes de salir si hay cambios sin guardar.
 */
export default function FormularioConductor() {
  const { id } = useParams();
  const esEdicion = Boolean(id);
  const navegar = useNavigate();

  const [datos, setDatos] = useState(VACIO);
  const [original, setOriginal] = useState(VACIO);
  const [cargando, setCargando] = useState(esEdicion);
  const [desactivado, setDesactivado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');
  const [errores, setErrores] = useState({});
  const [preguntandoSalir, setPreguntandoSalir] = useState(false);

  const volverA = esEdicion ? `/conductores/${id}` : '/conductores';
  const hayCambios = useMemo(() => ORDEN_CAMPOS.some((c) => datos[c] !== original[c]), [datos, original]);

  // Carga el conductor cuando es edición.
  useEffect(() => {
    if (!esEdicion) return;
    api(`/api/conductores/${id}`)
      .then(({ conductor }) => {
        const cargados = {
          nombres: conductor.nombres,
          apellidos: conductor.apellidos || '',
          documento: conductor.documento,
          telefono: conductor.telefono || '',
          correo: conductor.correo,
          numLicencia: conductor.numLicencia,
          categoriaLicencia: conductor.categoriaLicencia,
          vencimientoLicencia: conductor.vencimientoLicencia,
          estado: conductor.estado,
        };
        setDesactivado(!conductor.activo);
        setDatos(cargados);
        setOriginal(cargados);
      })
      .catch((e) => setErrorGeneral(e.message))
      .finally(() => setCargando(false));
  }, [id, esEdicion]);

  // Si hay cambios sin guardar, el navegador pregunta antes de cerrar o recargar la pestaña.
  useEffect(() => {
    if (!hayCambios || guardando) return undefined;
    const avisar = (e) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [hayCambios, guardando]);

  // Al escribir en un campo se limpia el valor y se borra su error, para ver que ya se corrigió.
  function cambiar(e) {
    const { name, value } = e.target;
    const limpiar = LIMPIEZA[name] || ((v) => v);
    setDatos((d) => ({ ...d, [name]: limpiar(value) }));
    setErrores((actuales) => ({ ...actuales, [name]: undefined }));
  }

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setErrorGeneral('');
    setErrores({});

    const cuerpo = {
      nombres: datos.nombres,
      apellidos: datos.apellidos,
      documento: datos.documento,
      telefono: datos.telefono,
      correo: datos.correo,
      numLicencia: datos.numLicencia,
      categoriaLicencia: datos.categoriaLicencia || undefined,
      vencimientoLicencia: datos.vencimientoLicencia || undefined,
      ...(esEdicion && { estado: datos.estado }),
    };

    try {
      const { conductor } = esEdicion
        ? await api(`/api/conductores/${id}`, { method: 'PUT', body: cuerpo })
        : await api('/api/conductores', { method: 'POST', body: cuerpo });
      navegar(`/conductores/${conductor.idConductor}`, {
        state: { aviso: esEdicion ? 'Los cambios se guardaron.' : `Conductor ${conductor.nombreCompleto} registrado.` },
      });
    } catch (error) {
      const { general, campos } = erroresDelFormulario(error);
      setErrorGeneral(general);
      setErrores(campos);
      setGuardando(false);
      // Lleva el cursor al primer campo con error (o arriba, si el error no es de un campo).
      const primero = ORDEN_CAMPOS.find((c) => campos[c]);
      requestAnimationFrame(() => {
        if (primero) document.getElementById(primero)?.focus();
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  }

  function cancelar(e) {
    if (!hayCambios) return; // el enlace navega normal
    e.preventDefault();
    setPreguntandoSalir(true);
  }

  // Atajo para no repetir lo mismo en cada input
  const propsCampo = (nombre) => ({
    id: nombre,
    name: nombre,
    value: datos[nombre],
    onChange: cambiar,
    'aria-invalid': errores[nombre] ? 'true' : undefined,
    'aria-describedby': errores[nombre] ? `${nombre}-error` : undefined,
  });

  const nombreActual = `${original.nombres} ${original.apellidos}`.trim();

  return (
    <>
      <div className="encabezado">
        <Link to={volverA} className="migas" onClick={cancelar}>
          ← {esEdicion ? 'Volver al conductor' : 'Conductores'}
        </Link>
        <h1>{esEdicion ? `Editar a ${nombreActual || 'conductor'}` : 'Registrar conductor'}</h1>
        <p className="texto-suave">Los campos con * son obligatorios.</p>
      </div>

      {cargando && <div className="spinner" aria-label="Cargando conductor" />}

      {!cargando && desactivado && (
        <div className="alerta alerta-info aparecer">
          Este conductor está desactivado y ya no se puede editar. <Link to={volverA}><u>Volver al conductor</u></Link>
        </div>
      )}

      {!cargando && !desactivado && (
        <form className="formulario-tarjeta aparecer" onSubmit={guardar} noValidate>
          <div style={{ height: 16 }} />
          {errorGeneral && <div className="aparecer" key={errorGeneral}><AlertaError mensaje={errorGeneral} /></div>}

          <fieldset className="formulario-seccion">
            <legend>Datos personales</legend>
            <div className="formulario-grilla">
              <Campo id="nombres" etiqueta="Nombres" obligatorio error={errores.nombres}>
                <input {...propsCampo('nombres')} placeholder="Carlos Andrés" maxLength={100} autoComplete="off" autoFocus={!esEdicion} />
              </Campo>
              <Campo id="apellidos" etiqueta="Apellidos" obligatorio error={errores.apellidos}>
                <input {...propsCampo('apellidos')} placeholder="Riascos Mina" maxLength={100} autoComplete="off" />
              </Campo>
              <Campo id="documento" etiqueta="Documento" obligatorio error={errores.documento} ayuda="Solo números: los puntos y espacios se quitan solos.">
                <input {...propsCampo('documento')} inputMode="numeric" placeholder="1111222333" maxLength={15} autoComplete="off" />
              </Campo>
            </div>
          </fieldset>

          <fieldset className="formulario-seccion">
            <legend>Contacto</legend>
            <div className="formulario-grilla">
              <Campo id="telefono" etiqueta="Teléfono" error={errores.telefono} ayuda="Opcional.">
                <input {...propsCampo('telefono')} type="tel" inputMode="tel" placeholder="3104567890" maxLength={16} autoComplete="off" />
              </Campo>
              <Campo id="correo" etiqueta="Correo electrónico" obligatorio error={errores.correo}>
                <input {...propsCampo('correo')} type="email" inputMode="email" placeholder="carlos.riascos@turalimpia.co" maxLength={150} autoComplete="off" />
              </Campo>
            </div>
          </fieldset>

          <fieldset className="formulario-seccion">
            <legend>Licencia de conducción</legend>
            <div className="formulario-grilla">
              <Campo id="numLicencia" etiqueta="Número de licencia" obligatorio error={errores.numLicencia}>
                <input {...propsCampo('numLicencia')} placeholder="C2-1111222333" maxLength={30} autoComplete="off" />
              </Campo>
              <Campo
                id="categoriaLicencia"
                etiqueta="Categoría"
                obligatorio
                error={errores.categoriaLicencia}
                ayuda={CATEGORIAS_LICENCIA[datos.categoriaLicencia] || 'Elige la categoría que aparece en la licencia.'}
              >
                <select {...propsCampo('categoriaLicencia')}>
                  <option value="">Selecciona una categoría</option>
                  {Object.entries(CATEGORIAS_LICENCIA).map(([categoria, descripcion]) => (
                    <option key={categoria} value={categoria}>{categoria} · {descripcion}</option>
                  ))}
                </select>
              </Campo>
              <Campo
                id="vencimientoLicencia"
                etiqueta="Vence el"
                obligatorio
                error={errores.vencimientoLicencia}
                ayuda={<AyudaVencimiento fecha={datos.vencimientoLicencia} />}
              >
                <input {...propsCampo('vencimientoLicencia')} type="date" />
              </Campo>
              {esEdicion && (
                <Campo id="estado" etiqueta="Estado" obligatorio error={errores.estado} ayuda='Para dar de baja usa "Desactivar" en el detalle.'>
                  <select {...propsCampo('estado')}>
                    {ESTADOS_EDITABLES.map((valor) => (
                      <option key={valor} value={valor}>{ESTADOS_CONDUCTOR[valor]}</option>
                    ))}
                  </select>
                </Campo>
              )}
            </div>
          </fieldset>

          <div className="formulario-acciones">
            {esEdicion && hayCambios && <span className="cambios-sin-guardar aparecer">Hay cambios sin guardar</span>}
            <Link to={volverA} className="boton boton-secundario" onClick={cancelar}>Cancelar</Link>
            <button type="submit" className="boton" disabled={guardando || (esEdicion && !hayCambios)}>
              {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Registrar conductor'}
            </button>
          </div>
        </form>
      )}

      <Confirmar
        abierto={preguntandoSalir}
        titulo="¿Salir sin guardar?"
        textoConfirmar="Salir sin guardar"
        textoCancelar="Seguir editando"
        peligro
        onConfirmar={() => navegar(volverA)}
        onCancelar={() => setPreguntandoSalir(false)}
      >
        <p>Los datos que escribiste en este formulario se van a perder.</p>
      </Confirmar>
    </>
  );
}

/** Texto bajo la fecha: hasta cuándo es válida la licencia, o un aviso si vence pronto o ya venció. */
function AyudaVencimiento({ fecha }) {
  const situacion = situacionLicencia(fecha);
  if (!situacion) return 'Fecha que aparece en la licencia.';
  if (situacion.tipo === 'vencida') {
    return <span className="ayuda-vencida">Esta fecha ya pasó: el conductor quedará con la licencia vencida.</span>;
  }
  if (situacion.tipo === 'por-vencer') {
    return <span className="ayuda-por-vencer">{situacion.texto}: recuerda pedir la renovación.</span>;
  }
  return `Vigente hasta el ${formatoFecha(fecha)}.`;
}
