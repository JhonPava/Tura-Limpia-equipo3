import { useEffect } from 'react';

/**
 * Ejecuta `accion` cuando se presiona `tecla` en cualquier parte de la página,
 * excepto mientras se escribe en un campo (para no interrumpir lo que se está escribiendo).
 *
 * Ejemplo: useAtajoTeclado('/', () => buscador.current.focus());
 */
export default function useAtajoTeclado(tecla, accion) {
  useEffect(() => {
    function alPresionar(e) {
      const escribiendo = e.target.closest?.('input, textarea, select, [contenteditable="true"]');
      if (escribiendo || e.ctrlKey || e.metaKey || e.altKey || e.key !== tecla) return;
      e.preventDefault();
      accion();
    }
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [tecla, accion]);
}
