import {
  BellRing,
  Motorbike,
  ChefHat,
  CircleCheck,
  GraduationCap,
  Navigation,
  MonitorCog,
  MousePointerClick,
  Star,
  Zap,
  Printer,
  Scissors,
  Smartphone,
  SlidersHorizontal,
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
    icono: Motorbike,
    titulo: "Entregarlo",
    texto:
      "Delivery: elegí el repartidor y tocá \"Salió el delivery\". Retiro: cuando lo buscan, tocá \"Lo retiraron\"; si figura sin pagar, te pregunta si lo cobraste (\"Sí, lo cobré\" lo marca pagado).",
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
    icono: Smartphone,
    titulo: "Ícono en el celular",
    texto:
      "Una sola vez: en Chrome, menú ⋮ → \"Agregar a la pantalla principal\" (o \"Instalar app\"). En iPhone: Safari → Compartir → \"Agregar a inicio\". Queda un ícono \"Reparto\" que abre tus pedidos directo.",
  },
  {
    icono: BellRing,
    titulo: "Aviso de pedido nuevo",
    texto:
      "Tocá \"Activar notificaciones\" una sola vez: cuando la cocina te asigna un pedido te llega un aviso, aunque tengas el celular bloqueado. Con la app abierta, además suena y vibra.",
  },
  {
    icono: Navigation,
    titulo: "Tus pedidos",
    texto:
      "Aparecen solos cuando la cocina te los asigna (la pantalla se actualiza sola). \"Mapa\" abre la dirección y \"Llamar\" llama al cliente.",
  },
  {
    icono: Motorbike,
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

// Configurar la impresora térmica en la compu de la cocina (una sola vez).
// Chrome en Windows solo usa los tamaños de papel que ofrece el controlador de la
// impresora: si está en A4, el ticket sale bien pero tira el resto de una hoja en blanco.
export const GUIA_IMPRESORA: PasoGuia[] = [
  {
    icono: MonitorCog,
    titulo: "Papel en Windows",
    texto:
      "Inicio → Configuración → Bluetooth y dispositivos → Impresoras y escáneres → la térmica → Preferencias de impresión. En Papel elegí el de rollo (\"80mm x 3276mm\", \"Roll Paper 80 x 297 mm\" o parecido; si hay varios, el más largo).",
  },
  {
    icono: Scissors,
    titulo: "Corte al final",
    texto:
      "En las mismas preferencias, si hay una opción de corte (\"Paper cut\", \"Cortar\"), ponela en \"al final del documento\": así corta apenas termina el ticket. Aceptá y marcala como impresora predeterminada.",
  },
  {
    icono: Printer,
    titulo: "Chrome, la primera vez",
    texto:
      "Imprimí una comanda (sirve una Práctica). En el cartel elegí la térmica y abrí \"Más opciones\": Tamaño del papel, el mismo rollo; Márgenes, Ninguno.",
  },
  {
    icono: SlidersHorizontal,
    titulo: "Escala y detalles",
    texto:
      "Escala: Predeterminada. Destildá \"Encabezados y pies de página\" y tildá \"Gráficos de fondo\" (el número del pedido sale en negro). Chrome lo recuerda para la próxima.",
  },
  {
    icono: GraduationCap,
    titulo: "Probar",
    texto:
      "En la cocina, arriba, elegí \"Rollo térmico 80 mm\" (o 58 mm). Hacé una Práctica y aceptala: tiene que salir un solo ticket, del largo justo. Si sigue saliendo papel de más, anotá la marca y el modelo de la impresora.",
  },
];

// Imprimir sin el cartel de Chrome (opcional): un acceso directo que abre la cocina
// con --kiosk-printing. El destino lo arma DestinoAccesoDirecto en la hoja /guia.
export const GUIA_IMPRESION_DIRECTA: PasoGuia[] = [
  {
    icono: Star,
    titulo: "Térmica predeterminada",
    texto:
      "Hacé antes los pasos de arriba (papel de rollo y corte al final). En Impresoras y escáneres, destildá \"Permitir que Windows administre mi impresora predeterminada\" y marcá la térmica como predeterminada: la comanda sale siempre por ahí.",
  },
  {
    icono: MousePointerClick,
    titulo: "Crear el acceso directo",
    texto:
      "En el escritorio: clic derecho → Nuevo → Acceso directo. En \"Ubicación\" pegá el destino de abajo (botón \"Copiar\"), tocá Siguiente y ponele de nombre \"Cocina Smashing Buu\". Si no abre, Chrome está en otra carpeta: copiá la ubicación del acceso directo de Chrome de siempre (clic derecho → Propiedades → Destino) y reemplazá la primera parte.",
  },
  {
    icono: ChefHat,
    titulo: "Entrar una vez",
    texto:
      "Abrí la cocina con ese acceso directo (se abre en su propia ventana) e ingresá con el usuario de la cocina. Queda guardado: las próximas veces entra directo.",
  },
  {
    icono: Zap,
    titulo: "Probar",
    texto:
      "Hacé una Práctica y aceptala: la comanda tiene que salir sola, sin cartel. Para imprimir en otra impresora (por ejemplo una A4), usá el Chrome de siempre: ahí el cartel sigue apareciendo.",
  },
];
