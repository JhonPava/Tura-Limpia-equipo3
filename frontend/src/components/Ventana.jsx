import { useEffect, useRef } from 'react';
import './Ventana.css';

/**
 * Ventana sobre la página (por ejemplo, para ver el mapa de una ruta sin salir del dashboard).
 * Usa la etiqueta <dialog>: bloquea la página de atrás, se cierra con Esc, con la X o con un clic
 * en el fondo oscuro, y devuelve el foco a donde estaba.
 *
 * Uso:
 *   <Ventana abierta={ruta !== null} titulo="Recorrido" subtitulo="Barrido Centro" onCerrar={() => setRuta(null)}>
 *     …contenido…
 *   </Ventana>
 */
export default function Ventana({ abierta, titulo, subtitulo, onCerrar, children }) {
  const ventana = useRef(null);

  useEffect(() => {
    const dialogo = ventana.current;
    if (abierta && !dialogo.open) dialogo.showModal();
    if (!abierta && dialogo.open) dialogo.close();
  }, [abierta]);

  return (
    <dialog
      ref={ventana}
      className="ventana"
      aria-labelledby="ventana-titulo"
      onCancel={(e) => {
        e.preventDefault(); // Esc: se cierra desde aquí para que el estado de React no quede desfasado
        onCerrar();
      }}
      onClick={(e) => e.target === ventana.current && onCerrar()}
    >
      <div className="ventana-cabecera">
        <div>
          <h2 id="ventana-titulo">{titulo}</h2>
          {subtitulo && <p className="ventana-subtitulo">{subtitulo}</p>}
        </div>
        <button type="button" className="ventana-cerrar" onClick={onCerrar} aria-label="Cerrar">×</button>
      </div>
      <div className="ventana-contenido">{abierta && children}</div>
    </dialog>
  );
}
