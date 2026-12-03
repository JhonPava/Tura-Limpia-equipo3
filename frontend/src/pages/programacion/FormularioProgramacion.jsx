import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, Campo, erroresDelFormulario } from '../../components/Formulario.jsx';
import { DIAS, hoyISO, textoHorario } from './programacionInfo.jsx';
import '../vehiculos/Vehiculos.css';
import './Programacion.css';

const VACIO = {
  idRuta: '', idVehiculo: '', idConductor: '', idTurno: '', fechaInicio: hoyISO(), fechaFin: '', dias: [],
};

const RAPIDOS = [
  { texto: 'Lunes a viernes', dias: [1, 2, 3, 4, 5] },
  { texto: 'Lunes a sábado', dias: [1, 2, 3, 4, 5, 6] },
  { texto: 'Todos', dias: [1, 2, 3, 4, 5, 6, 7] },
  { texto: 'Ninguno', dias: [] },
];

// Por qué una opción no se puede elegir. Si devuelve texto, la opción sale deshabilitada con ese motivo.
const motivoRuta = (r) => (r.estado !== 'ACTIVA' ? 'suspendida' : !r.tieneTrazado ? 'sin trazado' : '');
const motivoVehiculo = (v) => ({ MANTENIMIENTO: 'en mantenimiento', FUERA_SERVICIO: 'fuera de servicio' }[v.estadoOperativo] || '');
const motivoConductor = (c) => (c.estado === 'INACTIVO' ? 'inactivo' : c.estado === 'SUSPENDIDO' ? 'suspendido'
  : c.licenciaVencida ? 'licencia vencida' : '');

/**
 * Formulario para programar una ruta (POST /api/programaciones) o editar una programación (PUT /api/programaciones/:id).
 *
 * Las reglas las valida el backend; aquí además se deshabilitan las opciones que no se pueden usar
 * (rutas suspendidas o sin trazado, vehículos en mantenimiento, conductores inactivos) con el motivo.
 * Si el vehículo o el conductor ya están ocupados en el mismo turno y días, el backend responde
 * CONFLICTO_PROGRAMACION: se muestra la advertencia y el usuario decide si guarda de todos modos.
 */
export default function FormularioProgramacion() {
  const { id } = useParams();
  const esEdicion = Boolean(id);
  const navegar = useNavigate();
  const [parametros] = useSearchParams();

  const [datos, setDatos] = useState({ ...VACIO, idRuta: parametros.get('ruta') || '' });
  const [opciones, setOpciones] = useState(null);
  const [noEditable, setNoEditable] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');
  const [errores, setErrores] = useState({});
  const [conflictos, setConflictos] = useState([]);

  useEffect(() => {
    const pedidos = [
      api('/api/rutas'),
      api('/api/vehiculos'),
      api('/api/conductores?incluirInactivos=true'),
      api('/api/turnos'),
    ];
    if (esEdicion) pedidos.push(api(`/api/programaciones/${id}`));

    Promise.all(pedidos)
      .then(([{ rutas }, { vehiculos }, { conductores }, { turnos }, respuesta]) => {
        if (respuesta) {
          const { programacion: p } = respuesta;
          if (p.estado !== 'ACTIVA') setNoEditable('Solo se pueden editar programaciones activas.');
          setDatos({
            idRuta: String(p.ruta.idRuta),
            idVehiculo: p.vehiculo ? String(p.vehiculo.idVehiculo) : '',
            idConductor: p.conductor ? String(p.conductor.idConductor) : '',
            idTurno: p.turno ? String(p.turno.idTurno) : '',
            fechaInicio: p.fechaInicio,
            fechaFin: p.fechaFin || '',
            dias: p.dias,
          });
          // Si el turno de la programación ya no está activo, se agrega para poder mostrarlo.
          if (p.turno && !turnos.some((t) => t.idTurno === p.turno.idTurno)) {
            turnos.push({ ...p.turno, estado: 'INACTIVO' });
          }
        }
        setOpciones({ rutas, vehiculos, conductores, turnos });
      })
      .catch((e) => {
        setErrorGeneral(e.message);
        setOpciones({ rutas: [], vehiculos: [], conductores: [], turnos: [] });
      });
  }, [id, esEdicion]);

  function cambiar(e) {
    const { name, value } = e.target;
    setDatos((d) => ({ ...d, [name]: value }));
    setErrores((actuales) => ({ ...actuales, [name]: undefined }));
    setConflictos([]);
  }

  function cambiarDias(dias) {
    setDatos((d) => ({ ...d, dias: [...dias].sort((a, b) => a - b) }));
    setErrores((actuales) => ({ ...actuales, dias: undefined }));
    setConflictos([]);
  }

  const alternarDia = (idDia) => cambiarDias(
    datos.dias.includes(idDia) ? datos.dias.filter((d) => d !== idDia) : [...datos.dias, idDia],
  );

  async function guardar(e, ignorarConflictos = false) {
    e?.preventDefault();
    setGuardando(true);
    setErrorGeneral('');
    setErrores({});

    const cuerpo = { ...datos, fechaFin: datos.fechaFin || null, ignorarConflictos };

    try {
      const { programacion } = esEdicion
        ? await api(`/api/programaciones/${id}`, { method: 'PUT', body: cuerpo })
        : await api('/api/programaciones', { method: 'POST', body: cuerpo });
      navegar(`/programacion/${programacion.idProgramacion}`, {
        state: {
          aviso: esEdicion ? 'Los cambios se guardaron.' : `Ruta ${programacion.ruta.nombre} programada.`
            + (ignorarConflictos ? ' Quedó guardada a pesar de los conflictos.' : ''),
        },
      });
    } catch (error) {
      if (error.codigo === 'CONFLICTO_PROGRAMACION') {
        setConflictos(error.detalles?.conflictos || []);
      } else {
        const { general, campos } = erroresDelFormulario(error);
        setErrorGeneral(general);
        setErrores(campos);
        setConflictos([]);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setGuardando(false);
    }
  }

  const propsCampo = (nombre) => ({
    id: nombre,
    name: nombre,
    value: datos[nombre],
    onChange: cambiar,
    'aria-invalid': errores[nombre] ? 'true' : undefined,
    'aria-describedby': errores[nombre] ? `${nombre}-error` : undefined,
  });

  // Una opción deshabilitada que ya estaba elegida (al editar) se deja habilitada para que se vea y se pueda cambiar.
  const opcion = (valor, texto, motivo, campo) => (
    <option key={valor} value={valor} disabled={Boolean(motivo) && String(valor) !== datos[campo]}>
      {texto}{motivo ? ` — ${motivo}` : ''}
    </option>
  );

  const volverA = esEdicion ? `/programacion/${id}` : '/programacion';

  return (
    <>
      <div className="encabezado">
        <Link to={volverA} className="migas">← {esEdicion ? 'Volver a la programación' : 'Programación'}</Link>
        <h1>{esEdicion ? 'Editar programación' : 'Programar una ruta'}</h1>
        <p className="texto-suave">Elige la ruta, quién la hace y cuándo. Los campos con * son obligatorios.</p>
      </div>

      {!opciones ? (
        <div className="spinner" aria-label="Cargando" />
      ) : noEditable ? (
        <div className="tarjeta-mensaje">
          <h1>No se puede editar</h1>
          <p>{noEditable}</p>
          <Link to={volverA} className="boton">Volver a la programación</Link>
        </div>
      ) : (
        <form className="formulario-tarjeta" onSubmit={guardar} noValidate>
          <div style={{ height: 16 }} />
          <AlertaError mensaje={errorGeneral} />

          {conflictos.length > 0 && (
            <div className="conflictos" role="alert">
              <strong>⚠ Hay {conflictos.length === 1 ? 'un conflicto' : `${conflictos.length} conflictos`} con otras programaciones</strong>
              <ul>
                {conflictos.map((c) => (
                  <li key={`${c.idProgramacion}-${c.recurso}`}>
                    {c.mensaje}{' '}
                    <Link to={`/programacion/${c.idProgramacion}`} className="enlace" target="_blank">Ver</Link>
                  </li>
                ))}
              </ul>
              <div className="conflictos-acciones">
                <button type="button" className="boton boton-secundario" onClick={() => setConflictos([])}>
                  Cambiar los datos
                </button>
                <button type="button" className="boton boton-advertencia" disabled={guardando}
                  onClick={() => guardar(null, true)}>
                  Guardar de todos modos
                </button>
              </div>
            </div>
          )}

          <div className="formulario-grilla">
            <div style={{ gridColumn: '1 / -1' }}>
              <Campo id="idRuta" etiqueta="Ruta" obligatorio error={errores.idRuta}
                ayuda="Solo se pueden programar rutas activas y con el recorrido trazado.">
                <select {...propsCampo('idRuta')}>
                  <option value="">Selecciona una ruta</option>
                  {opciones.rutas.map((r) => opcion(r.idRuta, r.nombre, motivoRuta(r), 'idRuta'))}
                </select>
              </Campo>
            </div>

            <Campo id="idVehiculo" etiqueta="Vehículo" obligatorio error={errores.idVehiculo}>
              <select {...propsCampo('idVehiculo')}>
                <option value="">Selecciona un vehículo</option>
                {opciones.vehiculos.map((v) => opcion(v.idVehiculo, `${v.placa} · ${v.marca} ${v.modelo}`, motivoVehiculo(v), 'idVehiculo'))}
              </select>
            </Campo>

            <Campo id="idConductor" etiqueta="Conductor" obligatorio error={errores.idConductor}>
              <select {...propsCampo('idConductor')}>
                <option value="">Selecciona un conductor</option>
                {opciones.conductores.map((c) => opcion(c.idConductor, c.nombreCompleto, motivoConductor(c), 'idConductor'))}
              </select>
            </Campo>

            <Campo id="idTurno" etiqueta="Turno" obligatorio error={errores.idTurno}
              ayuda={<>¿Falta un horario? <Link to="/turnos/nuevo" className="enlace">Crear turno</Link></>}>
              <select {...propsCampo('idTurno')}>
                <option value="">Selecciona un turno</option>
                {opciones.turnos.map((t) => opcion(t.idTurno, `${t.nombre} · ${textoHorario(t)}`,
                  t.estado === 'INACTIVO' ? 'inactivo' : '', 'idTurno'))}
              </select>
            </Campo>

            <div />

            <Campo id="fechaInicio" etiqueta="Fecha de inicio" obligatorio error={errores.fechaInicio}>
              <input {...propsCampo('fechaInicio')} type="date" />
            </Campo>

            <Campo id="fechaFin" etiqueta="Fecha final" error={errores.fechaFin}
              ayuda="Opcional. Sin fecha final, sigue vigente hasta que la canceles o desactives.">
              <input {...propsCampo('fechaFin')} type="date" min={datos.fechaInicio || undefined} />
            </Campo>

            <div style={{ gridColumn: '1 / -1' }}>
              <Campo id="dia-1" etiqueta="Días de servicio" obligatorio error={errores.dias}>
                <div className="dias" role="group" aria-label="Días de servicio">
                  {DIAS.map((d) => (
                    <label key={d.id} className="dia" title={d.largo}>
                      <input id={`dia-${d.id}`} type="checkbox" checked={datos.dias.includes(d.id)}
                        onChange={() => alternarDia(d.id)} />
                      {d.corto}
                    </label>
                  ))}
                </div>
                <div className="dias-rapidos">
                  {RAPIDOS.map((r) => (
                    <button key={r.texto} type="button" onClick={() => cambiarDias(r.dias)}>{r.texto}</button>
                  ))}
                </div>
              </Campo>
            </div>
          </div>

          <div className="formulario-acciones">
            <Link to={volverA} className="boton boton-secundario">Cancelar</Link>
            <button type="submit" className="boton" disabled={guardando}>
              {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Programar ruta'}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
