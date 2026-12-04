"use client";

import { PuertaPersonal } from "@/components/personal/PuertaPersonal";
import { TableroPedidos } from "./TableroPedidos";

// Panel de cocina: pide ingresar (PuertaPersonal) y muestra el tablero de pedidos.
export function PanelCocina() {
  return (
    <PuertaPersonal titulo="Cocina">
      {(sesion) => <TableroPedidos nombre={sesion.nombre} esAdmin={sesion.esAdmin} esEncargado={sesion.esEncargado} onSalir={sesion.salir} />}
    </PuertaPersonal>
  );
}
