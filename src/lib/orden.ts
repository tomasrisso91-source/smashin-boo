// Reordenar listas con flechas (categorías del menú, productos de una categoría).
// Se mueve un elemento un lugar y se renumera toda la lista de 10 en 10: así no importa
// si antes había números repetidos o salteados, y quedan huecos por si algún día se
// quiere meter algo en el medio.

export interface ConOrden {
  id: string;
  orden: number;
}

/**
 * Mueve `id` un lugar hacia arriba (-1) o hacia abajo (+1) en `lista` (ya ordenada como se ve).
 * Devuelve solo los elementos cuyo orden cambió, con su orden nuevo (lo que hay que guardar).
 * Si no se puede mover (primero hacia arriba, último hacia abajo), devuelve [].
 */
export function moverUnLugar<T extends ConOrden>(lista: T[], id: string, direccion: -1 | 1): ConOrden[] {
  const desde = lista.findIndex((e) => e.id === id);
  const hasta = desde + direccion;
  if (desde === -1 || hasta < 0 || hasta >= lista.length) return [];

  const nueva = [...lista];
  [nueva[desde], nueva[hasta]] = [nueva[hasta], nueva[desde]];
  return nueva
    .map((e, i) => ({ id: e.id, orden: (i + 1) * 10, antes: e.orden }))
    .filter((e) => e.orden !== e.antes)
    .map(({ id: idCambiado, orden }) => ({ id: idCambiado, orden }));
}
