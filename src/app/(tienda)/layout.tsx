import { BarraPedidoMovil } from "@/components/carrito/BarraPedidoMovil";
import { PanelCarrito } from "@/components/carrito/PanelCarrito";
import { ProveedorPanelCarrito } from "@/components/carrito/PanelCarritoContexto";
import { obtenerMenu } from "@/lib/menu-db";

// Páginas de la tienda (menú y checkout). La carpeta "(tienda)" va entre
// paréntesis: agrupa páginas sin cambiar la dirección (sigue siendo "/" y "/checkout").
// Acá va lo que comparten: el panel "Mi pedido" y la barra del celular.
// El menú se pasa al panel para sugerir papas o bebida adentro de "Mi pedido" y para
// poner al día el carrito guardado en el celular (precios nuevos, productos que ya no se venden).
export default async function LayoutTienda({ children }: LayoutProps<"/">) {
  const { productos, extras } = await obtenerMenu();
  return (
    <ProveedorPanelCarrito>
      {children}
      <PanelCarrito productos={productos} extras={extras} />
      <BarraPedidoMovil />
    </ProveedorPanelCarrito>
  );
}
