import { useEffect, useRef } from 'react';
import './Confirmar.css';

/**
 * Ventana para confirmar una acción (reemplaza a window.confirm, que no se puede diseñar).
 * Usa la etiqueta <dialog> del navegador: bloquea la página de atrás, se cierra con Esc
 * y devuelve el foco al botón que la abrió.
 *
 * Uso:
 *   <Confirmar
 *     abierto={preguntando}
 *     titulo="¿Desactivar a Carlos Rivas?"
 *     textoConfirmar="Sí, desactivar"
 *     peligro
 *     onConfirmar={desactivar}
 *     onCancelar={() => setPreguntando(false)}
 *   >
 *     <p>Explicación de lo que va a pasar.</p>
 *   </Confirmar>
 */
export default function Confirmar({
  abierto,
  titulo,
  children,
  textoConfirmar = 'Confirmar',
  textoCancelar = 'Cancelar',
  peligro = false,
  ocupado = false,
  onConfirmar,
  onCancelar,
}) {
  const ventana = useRef(null);

  useEffect(() => {
    const dialogo = ventana.current;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  // Un clic en el fondo oscuro (fuera de la ventana) también cancela.
  function clicFuera(e) {
    if (e.target === ventana.current && !ocupado) onCancelar();
  }

  return (
    <dialog
      ref={ventana}
      className="confirmar"
      aria-labelledby="confirmar-titulo"
      onCancel={(e) => {
        e.preventDefault(); // Esc: se cierra desde aquí para que el estado de React no quede desfasado
        if (!ocupado) onCancelar();
      }}
      onClick={clicFuera}
    >
      <div className="confirmar-contenido">
        <h2 id="confirmar-titulo">{titulo}</h2>
        {children}
      </div>
      <div className="confirmar-acciones">
        <button type="button" className="boton boton-secundario" onClick={onCancelar} disabled={ocupado}>
          {textoCancelar}
        </button>
        <button
          type="button"
          className={`boton${peligro ? ' boton-peligro' : ''}`}
          onClick={onConfirmar}
          disabled={ocupado}
          autoFocus
        >
          {ocupado ? 'Un momento…' : textoConfirmar}
        </button>
      </div>
    </dialog>
  );
}
