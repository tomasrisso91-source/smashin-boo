"use server";

// La tienda guarda en memoria (caché) la configuración del local y el menú por unos
// minutos, para cargar rápido (obtenerConfiguracion y obtenerMenu). Cuando el admin
// cambia algo (alias, horario, un producto, un extra), lo llama para que la tienda lo
// muestre en el acto, sin esperar esos minutos.
//
// No hace falta revisar quién la llama: no cambia ningún dato, solo hace que la
// próxima visita vuelva a leer de la base. Lo peor que puede hacer un extraño es
// que la tienda consulte la base una vez más.

import { updateTag } from "next/cache";
import { ETIQUETA_CONFIGURACION } from "@/lib/configuracion-db";
import { ETIQUETA_MENU } from "@/lib/menu-db";

/** Que la tienda vuelva a leer la configuración y el menú en la próxima visita. */
export async function refrescarTienda(): Promise<void> {
  updateTag(ETIQUETA_CONFIGURACION);
  updateTag(ETIQUETA_MENU);
}
