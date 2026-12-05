import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../../api.js';
import { AlertaError, AlertaExito } from '../../../components/Formulario.jsx';
import Confirmar from '../../../components/Confirmar.jsx';
import { formatoFechaHora } from '../rutasInfo.jsx';
import MapaRecorrido from './MapaRecorrido.jsx';
import { caminoPorCalles, calleMasCercana } from './calles.js';
import {
  DIBUJO_VACIO, agregarParada, dibujoDesdeLinea, lineaDe, moverParada, quitarParada,
} from './dibujo.js';
import {
  MAX_PUNTOS, aGeoJson, deGeoJson, dentroDeBuenaventura, distanciaTotal, mismosPuntos, simplificar, textoDistancia,
} from './geo.js';
import '../../../components/Animaciones.css';
import './Recorrido.css';

const MAX_PARADAS = 100;
// Si el clic quedó a más de estos metros de una calle (en el agua, sobre casas…), se avisa que se movió.
const METROS_PARA_AVISAR_AJUSTE = 25;

const mismoPunto = (a, b) => a[0] === b[0] && a[1] === b[1];

/**
 * Sección "Recorrido" del detalle de una ruta: muestra el trazado en el mapa y permite dibujarlo.
 *
 * Al dibujar:
 *   - cada clic agrega una parada al final (la primera es el inicio A y la última el final B);
 *   - con "Seguir las calles" (activado por defecto) cada tramo va por la carretera, calculado con
 *     OSRM (calles.js), y un clic en el agua o sobre casas se pega a la calle más cercana;
 *   - las paradas se arrastran para corregirlas y se quitan con clic derecho;
 *   - "Ajustar a las calles" vuelve a calcular todos los tramos por la carretera (útil para
 *     recorridos viejos trazados en línea recta);
 *   - "Deshacer" (o Ctrl+Z) vuelve un paso atrás y Esc cancela;
 *   - "Guardar recorrido" lo envía a PUT /api/rutas/:id/trazado como GeoJSON LineString.
 * Al recargar la página, el recorrido se reconstruye con lo que devuelve GET /api/rutas/:id.
 *
 * Props: ruta (con su trazado) y onCambio(rutaActualizada), para que el detalle se entere al guardar.
 */
export default function RecorridoRuta({ ruta, onCambio }) {
  const guardados = deGeoJson(ruta.trazado);
  const [editando, setEditando] = useState(false);
  const [dibujo, setDibujo] = useState(DIBUJO_VACIO);
  const [seguirCalles, setSeguirCalles] = useState(true);
  const [pendientes, setPendientes] = useState(0); // cálculos de camino en espera o en curso
  const calculando = pendientes > 0;
  const [encuadre, setEncuadre] = useState(0); // al aumentar, el mapa vuelve a mostrar todo el recorrido
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [nota, setNota] = useState(''); // aviso pequeño sobre el mapa
  const [preguntandoCancelar, setPreguntandoCancelar] = useState(false);

  // Copia del dibujo más reciente y fila de cálculos: los clics rápidos esperan su turno, en orden,
  // y cada cálculo parte del dibujo que dejó el anterior (no de uno viejo).
  const dibujoActual = useRef(DIBUJO_VACIO);
  const historial = useRef([]); // dibujos anteriores, para "Deshacer"
  const fila = useRef(Promise.resolve());

  const linea = editando ? lineaDe(dibujo) : guardados;
  const hayCambios = editando && !mismosPuntos(linea, guardados);
  const distancia = distanciaTotal(linea);

  // ---------- Camino entre dos paradas ----------

  /**
   * Tramo entre `desde` y `hasta`. Con "Seguir las calles" va por la carretera; si no (o si el
   * servicio de calles no responde), en línea recta.
   *   moverFinal: true  → el final se pega a la calle (parada nueva o arrastrada);
   *               false → el final se queda donde está (es una parada que ya existía).
   * Devuelve { tramo, final, metros }: los puntos del tramo, dónde quedó el final y cuánto se movió.
   */
  async function tramoEntre(desde, hasta, { moverFinal }) {
    if (!seguirCalles) return { tramo: [desde, hasta], final: hasta, metros: 0 };
    try {
      const { puntos, metrosAjuste } = await caminoPorCalles(desde, hasta);
      let tramo = mismoPunto(puntos[0], desde) ? puntos : [desde, ...puntos];
      if (!moverFinal && !mismoPunto(tramo[tramo.length - 1], hasta)) tramo = [...tramo, hasta];
      return { tramo, final: tramo[tramo.length - 1], metros: moverFinal ? metrosAjuste : 0 };
    } catch {
      setNota('No se pudo consultar el camino por las calles: este tramo quedó en línea recta.');
      return { tramo: [desde, hasta], final: hasta, metros: 0 };
    }
  }

  /** Primera parada: se pega a la calle más cercana si se están siguiendo las calles. */
  async function pegarACalle(punto) {
    if (!seguirCalles) return { final: punto, metros: 0 };
    try {
      const { punto: cercano, metros } = await calleMasCercana(punto);
      return { final: cercano, metros };
    } catch {
      setNota('No se pudo consultar el mapa de calles: el punto quedó donde hiciste clic.');
      return { final: punto, metros: 0 };
    }
  }

  function avisarAjuste(metros) {
    if (metros > METROS_PARA_AVISAR_AJUSTE) {
      setNota(`El punto quedaba fuera de la calle: se movió ${Math.round(metros)} m hasta la calle más cercana.`);
    }
  }

  /** Cambia el dibujo; si `conHistorial`, guarda el anterior para poder deshacer. */
  function cambiarDibujo(nuevo, { conHistorial = true } = {}) {
    if (conHistorial) historial.current = [...historial.current, dibujoActual.current];
    dibujoActual.current = nuevo;
    setDibujo(nuevo);
  }

  /**
   * Pone en la fila un cálculo que puede tardar (consultar el camino por las calles).
   * `tarea(dibujo)` recibe el dibujo más reciente y devuelve el nuevo (o nada, si no cambia).
   */
  function calcular(tarea) {
    setPendientes((n) => n + 1);
    setNota('');
    fila.current = fila.current.then(async () => {
      try {
        const nuevo = await tarea(dibujoActual.current);
        if (nuevo) cambiarDibujo(nuevo);
      } finally {
        setPendientes((n) => n - 1);
      }
    });
  }

  // ---------- Acciones del dibujo ----------

  function empezar() {
    historial.current = [];
    cambiarDibujo(dibujoDesdeLinea(guardados), { conHistorial: false });
    setAviso('');
    setError('');
    setEditando(true);
  }

  function agregar(punto) {
    if (!dentroDeBuenaventura(punto)) {
      setNota('Ese punto queda fuera de Buenaventura. Haz clic dentro de la ciudad.');
      return;
    }
    calcular(async (actual) => {
      if (actual.paradas.length >= MAX_PARADAS) {
        setNota(`Se pueden marcar máximo ${MAX_PARADAS} paradas.`);
        return null;
      }
      const anterior = actual.paradas[actual.paradas.length - 1];
      if (!anterior) {
        const { final, metros } = await pegarACalle(punto);
        avisarAjuste(metros);
        return agregarParada(actual, final);
      }
      const { tramo, final, metros } = await tramoEntre(anterior, punto, { moverFinal: true });
      avisarAjuste(metros);
      return agregarParada(actual, final, tramo);
    });
  }

  function mover(i, punto) {
    if (!dentroDeBuenaventura(punto)) {
      setNota('Ese punto queda fuera de Buenaventura: se devolvió a donde estaba.');
      setDibujo({ ...dibujoActual.current }); // vuelve a dibujar la parada en su lugar
      return;
    }
    calcular(async (actual) => {
      const { paradas } = actual;
      let nueva = punto;
      let tramoAntes = null;
      let tramoDespues = null;
      if (i > 0) {
        const r = await tramoEntre(paradas[i - 1], punto, { moverFinal: true });
        [nueva, tramoAntes] = [r.final, r.tramo];
        avisarAjuste(r.metros);
      } else {
        const r = await pegarACalle(punto);
        nueva = r.final;
        avisarAjuste(r.metros);
      }
      if (i < paradas.length - 1) {
        tramoDespues = (await tramoEntre(nueva, paradas[i + 1], { moverFinal: false })).tramo;
      }
      return moverParada(actual, i, nueva, tramoAntes, tramoDespues);
    });
  }

  function quitar(i) {
    calcular(async (actual) => {
      const { paradas } = actual;
      const enMedio = i > 0 && i < paradas.length - 1;
      const tramoNuevo = enMedio ? (await tramoEntre(paradas[i - 1], paradas[i + 1], { moverFinal: false })).tramo : null;
      return quitarParada(actual, i, tramoNuevo);
    });
  }

  /** Vuelve a calcular todos los tramos por la carretera, pegando cada parada a su calle. */
  function ajustarACalles() {
    calcular(async ({ paradas }) => {
      const primera = await pegarACalle(paradas[0]);
      let nuevo = agregarParada(DIBUJO_VACIO, primera.final);
      for (let i = 1; i < paradas.length; i += 1) {
        const r = await tramoEntre(nuevo.paradas[i - 1], paradas[i], { moverFinal: true });
        nuevo = agregarParada(nuevo, r.final, r.tramo);
      }
      setEncuadre((n) => n + 1);
      return nuevo;
    });
  }

  const borrarTodo = () => {
    cambiarDibujo(DIBUJO_VACIO);
    setNota('');
  };

  // Deshacer también espera su turno: si se pulsa justo después de un clic, deshace ese clic.
  const deshacer = useCallback(() => {
    fila.current = fila.current.then(() => {
      const anterior = historial.current[historial.current.length - 1];
      if (!anterior) return;
      historial.current = historial.current.slice(0, -1);
      cambiarDibujo(anterior, { conHistorial: false });
      setNota('');
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const terminarEdicion = useCallback(() => {
    setEditando(false);
    setPreguntandoCancelar(false);
    setNota('');
    setEncuadre((n) => n + 1);
  }, []);

  const cancelar = useCallback(() => {
    if (hayCambios) setPreguntandoCancelar(true);
    else terminarEdicion();
  }, [hayCambios, terminarEdicion]);

  async function guardar() {
    setGuardando(true);
    setError('');
    // Las calles traen muchas curvas: si pasan del máximo que acepta el backend, se dejan las que dan la forma.
    const aGuardar = simplificar(linea, MAX_PUNTOS);
    try {
      const { ruta: actualizada } = await api(`/api/rutas/${ruta.idRuta}/trazado`, {
        method: 'PUT',
        body: { trazado: aGeoJson(aGuardar) },
      });
      onCambio(actualizada);
      terminarEdicion();
      setAviso(`Recorrido guardado: ${textoDistancia(distanciaTotal(aGuardar))} con ${actualizada.puntos} puntos.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  }

  // ---------- Atajos y protección de cambios ----------

  // Mientras se dibuja: Ctrl+Z deshace y Esc cancela (si no hay una ventana abierta).
  useEffect(() => {
    if (!editando) return undefined;
    function alPresionar(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        deshacer();
      } else if (e.key === 'Escape' && !preguntandoCancelar) {
        // Sin esto, la misma tecla Esc que abre la ventana de confirmación la cerraría al instante.
        e.preventDefault();
        cancelar();
      }
    }
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [editando, deshacer, cancelar, preguntandoCancelar]);

  // Si hay puntos sin guardar, el navegador pregunta antes de cerrar o recargar la pestaña.
  useEffect(() => {
    if (!hayCambios) return undefined;
    const avisar = (e) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [hayCambios]);

  // Si se llegó con /rutas/:id#recorrido (por ejemplo, desde el dashboard), baja hasta el mapa.
  useEffect(() => {
    if (window.location.hash === '#recorrido') {
      document.getElementById('recorrido')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  // La nota sobre el mapa se borra sola a los pocos segundos.
  useEffect(() => {
    if (!nota) return undefined;
    const espera = setTimeout(() => setNota(''), 4500);
    return () => clearTimeout(espera);
  }, [nota]);

  // ---------- Pantalla ----------

  const { paradas } = dibujo;

  return (
    <section className={`recorrido-tarjeta${editando ? ' recorrido-editando' : ''}`} id="recorrido" aria-label="Recorrido de la ruta">
      <div className="recorrido-cabecera">
        <div>
          <h2>Recorrido</h2>
          <Resumen editando={editando} paradas={paradas.length} distancia={distancia} ruta={ruta} />
        </div>
        {!editando && (
          <div className="recorrido-botones">
            {guardados.length > 1 && (
              <button type="button" className="boton boton-secundario" onClick={() => setEncuadre((n) => n + 1)}>
                Ver todo
              </button>
            )}
            <button type="button" className="boton" onClick={empezar}>
              {ruta.tieneTrazado ? 'Editar recorrido' : 'Dibujar recorrido'}
            </button>
          </div>
        )}
      </div>

      {aviso && <div className="aparecer" key={aviso}><AlertaExito mensaje={aviso} /></div>}
      <AlertaError mensaje={error} />

      {editando && (
        <div className="recorrido-herramientas aparecer">
          <div className="recorrido-fila">
            <p className="recorrido-ayuda">
              {paradas.length === 0
                ? 'Haz clic en el mapa donde empieza la ruta (A) y sigue marcando hasta el final (B).'
                : 'Sigue marcando el camino. Arrastra una parada para corregirla o haz clic derecho para quitarla.'}
            </p>
            <label className="interruptor" title="Cada tramo va por la carretera, no en línea recta">
              <input type="checkbox" checked={seguirCalles} onChange={(e) => setSeguirCalles(e.target.checked)} />
              <span className="interruptor-pista" aria-hidden="true" />
              Seguir las calles
            </label>
          </div>
          <div className="recorrido-acciones">
            <button type="button" className="boton boton-secundario" onClick={deshacer} disabled={!historial.current.length} title="Ctrl + Z">
              ↶ Deshacer
            </button>
            <button type="button" className="boton boton-secundario" onClick={borrarTodo} disabled={!paradas.length || calculando}>
              Borrar todo
            </button>
            {seguirCalles && paradas.length > 1 && (
              <button
                type="button"
                className="boton boton-secundario"
                onClick={ajustarACalles}
                disabled={calculando}
                title="Vuelve a trazar todos los tramos por la carretera"
              >
                Ajustar a las calles
              </button>
            )}
            <span className="recorrido-separador" />
            <button type="button" className="boton boton-secundario" onClick={cancelar} disabled={guardando || calculando} title="Esc">
              Cancelar
            </button>
            <button type="button" className="boton" onClick={guardar} disabled={guardando || calculando || linea.length < 2 || !hayCambios}>
              {guardando ? 'Guardando…' : 'Guardar recorrido'}
            </button>
          </div>
        </div>
      )}

      <div className={`mapa-contenedor${calculando ? ' mapa-calculando' : ''}`}>
        <MapaRecorrido
          linea={linea}
          paradas={editando ? paradas : undefined}
          editable={editando}
          onAgregar={agregar}
          onMover={mover}
          onQuitar={quitar}
          encuadre={encuadre}
        />
        {calculando && <div className="mapa-nota aparecer" role="status">Buscando el camino por las calles…</div>}
        {!calculando && nota && <div className="mapa-nota aparecer" role="status">{nota}</div>}
        {!editando && !ruta.tieneTrazado && (
          <div className="mapa-vacio">
            <strong>Esta ruta todavía no tiene recorrido</strong>
            <span>Sin recorrido no se puede programar. Dibújalo con el botón “Dibujar recorrido”.</span>
          </div>
        )}
      </div>

      <Confirmar
        abierto={preguntandoCancelar}
        titulo="¿Descartar el recorrido sin guardar?"
        textoConfirmar="Descartar cambios"
        textoCancelar="Seguir dibujando"
        peligro
        onConfirmar={terminarEdicion}
        onCancelar={() => setPreguntandoCancelar(false)}
      >
        <p>Los puntos que marcaste se van a perder y el mapa vuelve al recorrido guardado.</p>
      </Confirmar>
    </section>
  );
}

/** Línea de datos bajo el título: largo aproximado, paradas marcadas o cuándo se guardó. */
function Resumen({ editando, paradas, distancia, ruta }) {
  if (!editando && !ruta.tieneTrazado) {
    return <p className="texto-suave">Sin recorrido trazado.</p>;
  }
  return (
    <ul className="recorrido-datos">
      <li><strong>{textoDistancia(distancia)}</strong> aprox.</li>
      {editando ? (
        <>
          <li><strong>{paradas}</strong> {paradas === 1 ? 'parada marcada' : 'paradas marcadas'}</li>
          <li className="recorrido-dibujando">Dibujando…</li>
        </>
      ) : (
        <>
          <li><strong>{ruta.puntos}</strong> puntos</li>
          <li>Actualizado el {formatoFechaHora(ruta.trazadoActualizadoEn)}</li>
        </>
      )}
    </ul>
  );
}
