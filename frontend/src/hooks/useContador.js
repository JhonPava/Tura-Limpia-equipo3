import { useEffect, useRef, useState } from 'react';

const reducirMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Devuelve un número que "cuenta" suavemente hasta `valor` (por ejemplo 0 → 6).
 * Cuando el valor cambia, cuenta desde el número anterior hasta el nuevo.
 * Si la persona pidió reducir movimiento, devuelve el valor de una vez.
 */
export default function useContador(valor, duracion = 700) {
  const [mostrado, setMostrado] = useState(reducirMovimiento() ? valor : 0);
  const desde = useRef(mostrado);

  useEffect(() => {
    if (reducirMovimiento()) {
      setMostrado(valor);
      return undefined;
    }
    const inicio = performance.now();
    const origen = desde.current;
    let cuadro;

    function paso(ahora) {
      const avance = Math.min((ahora - inicio) / duracion, 1);
      const suavizado = 1 - (1 - avance) ** 3; // arranca rápido y frena al final
      const actual = Math.round(origen + (valor - origen) * suavizado);
      desde.current = actual;
      setMostrado(actual);
      if (avance < 1) cuadro = requestAnimationFrame(paso);
    }

    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [valor, duracion]);

  return mostrado;
}
