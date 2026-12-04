import {
  BellRing,
  Bike,
  ChefHat,
  CircleCheck,
  GraduationCap,
  Navigation,
  Printer,
  Undo2,
  type LucideIcon,
} from "lucide-react";

// Guías de uso para el personal nuevo. Las usan el botón "¿Cómo se usa?" de la
// cocina y del reparto, la bienvenida del repartidor y la hoja para imprimir (/guia).
// Los nombres entre comillas son EXACTAMENTE los textos de los botones: si se cambia
// un botón, cambiarlo también acá.

export interface PasoGuia {
  icono: LucideIcon;
  titulo: string;
  texto: string;
}

export const GUIA_COCINA: PasoGuia[] = [
  {
    icono: BellRing,
    titulo: "Al llegar",
    texto:
      "Tocá el cartel amarillo para activar el sonido y completá la lista \"Antes de abrir\". Sin sonido no te enterás de los pedidos nuevos.",
  },
  {
    icono: Printer,
    titulo: "Entra un pedido",
    texto: "Suena y aparece en \"Nuevos\". Tocá \"Aceptar e imprimir\": pasa a preparación y sale la comanda.",
  },
  {
    icono: ChefHat,
    titulo: "Prepararlo",
    texto:
      "Tachá cada producto cuando está hecho (se ve en todas las tablets). Cuando está todo, tocá \"Está listo\". Si la tarjeta se pone amarilla, se está atrasando; rosa, ya está atrasado.",
  },
  {
    icono: Bike,
    titulo: "Entregarlo",
    texto:
      "Delivery: elegí el repartidor y tocá \"Salió el delivery\". Retiro: cuando lo buscan, cobrá, tocá \"Sin pagar\" para que diga \"Pagado\" y después \"Lo retiraron\".",
  },
  {
    icono: Undo2,
    titulo: "Si te equivocás",
    texto:
      "La flecha deshace el último paso. La X de la izquierda cancela el pedido (pide el motivo). Para practicar sin miedo: botón \"Práctica\" de arriba; al terminar, \"Terminar práctica\".",
  },
];

export const GUIA_REPARTO: PasoGuia[] = [
  {
    icono: Navigation,
    titulo: "Tus pedidos",
    texto:
      "Aparecen solos cuando la cocina te los asigna (la pantalla se actualiza sola). \"Mapa\" abre la dirección y \"Llamar\" llama al cliente.",
  },
  {
    icono: Bike,
    titulo: "Salir",
    texto: "Cuando te vas con el pedido, tocá \"Salgo con el pedido\": el cliente ve que va en camino.",
  },
  {
    icono: CircleCheck,
    titulo: "Entregar",
    texto:
      "Al entregarlo, tocá \"Entregado\". Si es en efectivo, la tarjeta te dice cuánto cobrar y cuánto vuelto dar. Arriba ves el efectivo que tenés que rendir.",
  },
  {
    icono: GraduationCap,
    titulo: "Practicar",
    texto:
      "Pedile a la cocina un pedido de práctica de delivery: te aparece marcado PRÁCTICA. No se lleva ni se cobra, y no suma al efectivo a rendir.",
  },
];
