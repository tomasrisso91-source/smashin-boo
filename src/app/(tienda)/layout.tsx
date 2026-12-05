import { BarraPedidoMovil } from "@/components/carrito/BarraPedidoMovil";
import { PanelCarrito } from "@/components/carrito/PanelCarrito";
import { ProveedorPanelCarrito } from "@/components/carrito/PanelCarritoContexto";
import { AvisoPausa } from "@/components/menu/AvisoPausa";
import { obtenerConfiguracion } from "@/lib/configuracion-db";
import { obtenerMenu } from "@/lib/menu-db";

// Páginas de la tienda (menú y checkout). La carpeta "(tienda)" va entre
// paréntesis: agrupa páginas sin cambiar la dirección (sigue siendo "/" y "/checkout").
// Acá va lo que comparten: el aviso de pausa, el panel "Mi pedido" y la barra del celular.
// El menú se pasa al panel para sugerir papas o bebida adentro de "Mi pedido".
export default async function LayoutTienda({ children }: LayoutProps<"/">) {
  const [config, { productos }] = await Promise.all([obtenerConfiguracion(), obtenerMenu()]);
  return (
    <ProveedorPanelCarrito>
      <AvisoPausa whatsapp={config.whatsapp} />
      {children}
      <PanelCarrito productos={productos} />
      <BarraPedidoMovil />
    </ProveedorPanelCarrito>
  );
}
