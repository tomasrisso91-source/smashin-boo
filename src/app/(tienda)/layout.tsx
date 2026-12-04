import { BarraPedidoMovil } from "@/components/carrito/BarraPedidoMovil";
import { PanelCarrito } from "@/components/carrito/PanelCarrito";
import { ProveedorPanelCarrito } from "@/components/carrito/PanelCarritoContexto";
import { AvisoPausa } from "@/components/menu/AvisoPausa";

// Páginas de la tienda (menú y checkout). La carpeta "(tienda)" va entre
// paréntesis: agrupa páginas sin cambiar la dirección (sigue siendo "/" y "/checkout").
// Acá va lo que comparten: el aviso de pausa, el panel "Mi pedido" y la barra del celular.
export default function LayoutTienda({ children }: LayoutProps<"/">) {
  return (
    <ProveedorPanelCarrito>
      <AvisoPausa />
      {children}
      <PanelCarrito />
      <BarraPedidoMovil />
    </ProveedorPanelCarrito>
  );
}
