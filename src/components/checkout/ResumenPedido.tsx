import { ChevronDown, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { textoModificadores, type Carrito } from "@/lib/carrito";
import { formatearPrecio } from "@/lib/formato";

/**
 * Resumen del pedido arriba del checkout. Plegado muestra solo cuántos productos son y el total
 * (así no empuja el formulario hacia abajo en el celular); tocándolo se ve el detalle.
 */
export function ResumenPedido({
  lineas,
  envio,
  esDelivery,
  descuento,
  total,
}: {
  lineas: Carrito;
  envio: number;
  esDelivery: boolean;
  descuento: number;
  total: number;
}) {
  const cantidad = lineas.reduce((suma, l) => suma + l.cantidad, 0);

  return (
    <details className="group rounded-2xl border border-tinta/10 bg-tinta/5">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <ShoppingBag size={20} className="shrink-0 text-ki" aria-hidden />
        <span className="flex-1 font-semibold">
          Tu pedido · {cantidad} {cantidad === 1 ? "producto" : "productos"}
          <span className="block text-sm font-normal text-texto-suave group-open:hidden">Tocá para ver el detalle</span>
        </span>
        <strong className="font-titulos text-lg text-rosa">{formatearPrecio(total)}</strong>
        <ChevronDown size={18} className="shrink-0 text-texto-suave transition group-open:rotate-180" aria-hidden />
      </summary>

      <div className="border-t border-tinta/10 px-4 pb-4">
        <ul className="divide-y divide-tinta/10">
          {lineas.map((linea) => (
            <li key={linea.id} className="flex justify-between gap-4 py-2">
              <div>
                <p className="font-semibold">
                  {linea.cantidad} × {linea.nombre}
                </p>
                {linea.extras.length > 0 && <p className="text-sm text-texto-suave">{textoModificadores(linea.extras)}</p>}
                {linea.comentario && <p className="text-sm text-texto-suave italic">“{linea.comentario}”</p>}
              </div>
              <span className="font-titulos">{formatearPrecio(linea.precioUnitario * linea.cantidad)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-col gap-1 border-t border-tinta/10 pt-3">
          {esDelivery && (
            <div className="flex justify-between text-texto-suave">
              <span>Envío</span>
              <span>{envio === 0 ? "Gratis" : formatearPrecio(envio)}</span>
            </div>
          )}
          {descuento > 0 && (
            <div className="flex justify-between text-ki">
              <span>Descuento con puntos</span>
              <span>−{formatearPrecio(descuento)}</span>
            </div>
          )}
          <div className="flex justify-between text-lg">
            <span>Total</span>
            <strong className="font-titulos text-2xl text-rosa">{formatearPrecio(total)}</strong>
          </div>
        </div>
        <Link href="/" className="mt-3 inline-block text-sm text-ki hover:underline">
          ← Agregar algo más
        </Link>
      </div>
    </details>
  );
}
