import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../api.js';
import { AlertaError, AlertaExito } from '../../../components/Formulario.jsx';
import Confirmar from '../../../components/Confirmar.jsx';
import { formatoFechaHora } from '../rutasInfo.jsx';
import MapaRecorrido from './MapaRecorrido.jsx';
import {
  MAX_PUNTOS, aGeoJson, deGeoJson, dentroDeBuenaventura, distanciaTotal, mismosPuntos, textoDistancia,
} from './geo.js';
import '../../../components/Animaciones.css';
import './Recorrido.css';

/**
 * Sección "Recorrido" del detalle de una ruta: muestra el trazado en el mapa y permite dibujarlo.
 *
 * Al dibujar:
 *   - cada clic en el mapa agrega un punto al final (el primero es el inicio A y el último el final B);
 *   - los puntos se pueden arrastrar para corregirlos y quitar con clic derecho;
 *   - "Deshacer" (o Ctrl+Z) vuelve un paso atrás y Esc cancela;
 *   - "Guardar recorrido" lo envía a PUT /api/rutas/:id/trazado como GeoJSON LineString.
 * Al recargar la página, el recorrido se reconstruye con lo que devuelve GET /api/rutas/:id.
 *
 * Props: ruta (con su trazado) y onCambio(rutaActualizada), para que el detalle se entere al guardar.
 */
export default function RecorridoRuta({ ruta, onCambio }) {
  const guardados = deGeoJson(ruta.trazado);
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState([]);
  const [historial, setHistorial] = useState([]); // versiones anteriores del borrador, para "Deshacer"
  const [encuadre, setEncuadre] = useState(0); // al aumentar, el mapa vuelve a mostrar todo el recorrido
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [nota, setNota] = useState(''); // aviso pequeño sobre el mapa (punto fuera de la zona, límite de puntos)
  const [preguntandoCancelar, setPreguntandoCancelar] = useState(false);

  const puntos = editando ? borrador : guardados;
  const hayCambios = editando && !mismosPuntos(borrador, guardados);
  const distancia = distanciaTotal(puntos);

  // ---------- Acciones del dibujo ----------

  /** Cambia el borrador y guarda la versión anterior para poder deshacer. */
  const cambiarBorrador = useCallback((nuevo) => {
    setHistorial((h) => [...h, borrador]);
    setBorrador(nuevo);
    setNota('');
  }, [borrador]);

  function empezar() {
    setBorrador(guardados);
    setHistorial([]);
    setAviso('');
    setError('');
    setEditando(true);
  }

  function agregar(punto) {
    if (!dentroDeBuenaventura(punto)) return setNota('Ese punto queda fuera de Buenaventura. Haz clic dentro de la ciudad.');
    if (borrador.length >= MAX_PUNTOS) return setNota(`El recorrido admite máximo ${MAX_PUNTOS} puntos.`);
    return cambiarBorrador([...borrador, punto]);
  }

  function mover(indice, punto) {
    if (!dentroDeBuenaventura(punto)) {
      setNota('Ese punto queda fuera de Buenaventura: se devolvió a donde estaba.');
      setBorrador([...borrador]); // vuelve a dibujar el punto en su lugar
      return;
    }
    cambiarBorrador(borrador.map((p, i) => (i === indice ? punto : p)));
  }

  const quitar = (indice) => cambiarBorrador(borrador.filter((_, i) => i !== indice));
  const borrarTodo = () => cambiarBorrador([]);

  const deshacer = useCallback(() => {
    if (!historial.length) return;
    setBorrador(historial[historial.length - 1]);
    setHistorial((h) => h.slice(0, -1));
    setNota('');
  }, [historial]);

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
    try {
      const { ruta: actualizada } = await api(`/api/rutas/${ruta.idRuta}/trazado`, {
        method: 'PUT',
        body: { trazado: aGeoJson(borrador) },
      });
      onCambio(actualizada);
      terminarEdicion();
      setAviso(`Recorrido guardado: ${actualizada.puntos} puntos, ${textoDistancia(distanciaTotal(borrador))}.`);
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
    const espera = setTimeout(() => setNota(''), 3500);
    return () => clearTimeout(espera);
  }, [nota]);

  // ---------- Pantalla ----------

  return (
    <section className={`recorrido-tarjeta${editando ? ' recorrido-editando' : ''}`} id="recorrido" aria-label="Recorrido de la ruta">
      <div className="recorrido-cabecera">
        <div>
          <h2>Recorrido</h2>
          <Resumen editando={editando} puntos={puntos} distancia={distancia} ruta={ruta} />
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
          <p className="recorrido-ayuda">
            {borrador.length === 0
              ? 'Haz clic en el mapa donde empieza la ruta (A) y sigue marcando las calles hasta el final (B).'
              : 'Sigue marcando el camino. Arrastra un punto para corregirlo o haz clic derecho para quitarlo.'}
          </p>
          <div className="recorrido-acciones">
            <button type="button" className="boton boton-secundario" onClick={deshacer} disabled={!historial.length} title="Ctrl + Z">
              ↶ Deshacer
            </button>
            <button type="button" className="boton boton-secundario" onClick={borrarTodo} disabled={!borrador.length}>
              Borrar todo
            </button>
            <span className="recorrido-separador" />
            <button type="button" className="boton boton-secundario" onClick={cancelar} disabled={guardando} title="Esc">
              Cancelar
            </button>
            <button type="button" className="boton" onClick={guardar} disabled={guardando || borrador.length < 2 || !hayCambios}>
              {guardando ? 'Guardando…' : 'Guardar recorrido'}
            </button>
          </div>
        </div>
      )}

      <div className="mapa-contenedor">
        <MapaRecorrido
          puntos={puntos}
          editable={editando}
          onAgregar={agregar}
          onMover={mover}
          onQuitar={quitar}
          encuadre={encuadre}
        />
        {nota && <div className="mapa-nota aparecer" role="status">{nota}</div>}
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

/** Línea de datos bajo el título: puntos, largo aproximado y cuándo se guardó. */
function Resumen({ editando, puntos, distancia, ruta }) {
  if (!editando && !ruta.tieneTrazado) {
    return <p className="texto-suave">Sin recorrido trazado.</p>;
  }
  return (
    <ul className="recorrido-datos">
      <li><strong>{puntos.length}</strong> {puntos.length === 1 ? 'punto' : 'puntos'}</li>
      <li><strong>{textoDistancia(distancia)}</strong> aprox.</li>
      {editando
        ? <li className="recorrido-dibujando">Dibujando…</li>
        : <li>Actualizado el {formatoFechaHora(ruta.trazadoActualizadoEn)}</li>}
    </ul>
  );
}
