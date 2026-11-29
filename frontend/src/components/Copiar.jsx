import { useEffect, useState } from 'react';
import './Copiar.css';

/**
 * Botón pequeño que copia un texto al portapapeles y muestra "Copiado" un momento.
 * Útil para documentos, correos o teléfonos que se pegan en otros sistemas.
 */
export default function Copiar({ texto, etiqueta = 'Copiar' }) {
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!copiado) return undefined;
    const espera = setTimeout(() => setCopiado(false), 1600);
    return () => clearTimeout(espera);
  }, [copiado]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch {
      // Si el navegador no deja copiar (por ejemplo, sin HTTPS), el botón simplemente no hace nada.
    }
  }

  return (
    <button
      type="button"
      className={`boton-copiar${copiado ? ' boton-copiar-hecho' : ''}`}
      onClick={copiar}
      aria-label={`${etiqueta}: ${texto}`}
    >
      {copiado ? 'Copiado ✓' : etiqueta}
    </button>
  );
}
