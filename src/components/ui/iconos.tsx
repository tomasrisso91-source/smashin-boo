import {
  Ban,
  Banknote,
  Motorbike,
  CirclePlus,
  ClipboardList,
  Clock,
  CreditCard,
  CupSoda,
  Dog,
  Flame,
  Footprints,
  Globe,
  House,
  Landmark,
  Laptop,
  Lightbulb,
  Lock,
  Megaphone,
  Moon,
  OctagonX,
  Package,
  Phone,
  Popcorn,
  Puzzle,
  Receipt,
  Search,
  ShoppingCart,
  SprayCan,
  Star,
  Store,
  Timer,
  Trash2,
  TrendingDown,
  TrendingUp,
  Truck,
  Undo2,
  Users,
  WifiOff,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { IconoAlertaEnVivo, TipoAlerta } from "@/lib/alertas";
import type { MedioPago } from "@/lib/cierre";
import type { Estacion } from "@/lib/cocina";
import type { ClaseMenu } from "@/lib/costos";
import type { CategoriaGasto } from "@/lib/gastos";
import type { OrigenPedido } from "@/lib/pedidos-cocina";
import type { TipoMovimiento } from "@/lib/stock";

// Qué ícono lleva cada cosa del sistema, todo en un solo lugar.
// Los íconos son de lucide-react (https://lucide.dev): dibujos SVG de línea fina,
// todos del mismo estilo. Para cambiar uno, buscá otro nombre en esa página y reemplazalo acá.
// La lógica (src/lib) solo guarda el tipo; acá se decide el dibujo.

/** Tamaño estándar: 16 px en texto, 18 px en botones, 20 px en títulos. */
export const TAM_ICONO = { texto: 16, boton: 18, titulo: 20 } as const;

export const ICONO_ESTACION: Record<Estacion, LucideIcon> = {
  plancha: Flame,
  freidora: Popcorn,
  bebidas: CupSoda,
  otros: Package,
};

export const ICONO_ORIGEN: Record<OrigenPedido, LucideIcon> = {
  tienda: Globe,
  mostrador: Store,
  telefono: Phone,
};

export const ICONO_ENTREGA = { delivery: Motorbike, "take-away": Footprints } as const;

export const ICONO_CUANDO = { ya: Zap, programado: Clock } as const;

export const ICONO_PAGO: Record<MedioPago, LucideIcon> = {
  efectivo: Banknote,
  transferencia: Landmark,
  mercadopago: CreditCard,
};

export const ICONO_ALERTA: Record<TipoAlerta, LucideIcon> = {
  stock_bajo: TrendingDown,
  sin_stock: OctagonX,
  agotado_auto: Ban,
  suba_costo: TrendingUp,
  diferencia_conteo: Search,
  precio_compra: Receipt,
};

export const ICONO_ALERTA_EN_VIVO: Record<IconoAlertaEnVivo, LucideIcon> = {
  demora: Timer,
  candado: Lock,
  desconectada: WifiOff,
  noche: Moon,
  conteo: ClipboardList,
};

export const ICONO_MOVIMIENTO: Record<TipoMovimiento, LucideIcon> = {
  venta: Receipt,
  devolucion: Undo2,
  compra: ShoppingCart,
  merma: Trash2,
  inicial: ClipboardList,
  conteo: ClipboardList,
};

export const ICONO_GASTO: Record<CategoriaGasto, LucideIcon> = {
  alquiler: House,
  servicios: Lightbulb,
  sueldos: Users,
  repartidores: Truck,
  impuestos: Receipt,
  publicidad: Megaphone,
  comisiones: CreditCard,
  mantenimiento: Wrench,
  limpieza: SprayCan,
  sistemas: Laptop,
  otros: Package,
};

export const ICONO_CLASE_MENU: Record<ClaseMenu, LucideIcon> = {
  estrella: Star,
  caballo: TrendingUp,
  rompecabezas: Puzzle,
  perro: Dog,
};

/** Para "Agregar…" en listas (un mismo dibujo en todo el sistema). */
export const IconoAgregar = CirclePlus;
