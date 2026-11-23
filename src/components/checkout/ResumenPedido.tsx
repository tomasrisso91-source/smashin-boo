"use client";

import Link from "next/link";
import { useCarrito } from "@/components/carrito/useCarrito";
import { formatearPrecio } from "@/lib/formato";

/** Resumen del pedido en la página de checkout. */
export function ResumenPedido() {
  const { lineas, total } = useCarrito();

  if (lineas.length === 0) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
        <p className="text-texto-suave">Tu pedido está vacío.</p>
        <Link href="/" className="mt-3 inline-block font-semibold text-ki hover:underline">
          Ver el menú
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/5 px-5">
        {lineas.map((linea) => (
          <li key={linea.id} className="flex justify-between gap-4 py-3">
            <div>
              <p className="font-semibold">
                {linea.cantidad} × {linea.nombre}
              </p>
              {linea.comentario && <p className="text-sm text-texto-suave italic">“{linea.comentario}”</p>}
            </div>
            <span className="font-titulos font-bold">{formatearPrecio(linea.precioUnitario * linea.cantidad)}</span>
          </li>
        ))}
        <li className="flex justify-between py-4 text-lg">
          <span>Total</span>
          <strong className="font-titulos text-2xl text-ki">{formatearPrecio(total)}</strong>
        </li>
      </ul>

      <p className="rounded-xl border border-dashed border-ki/40 p-4 text-center text-texto-suave">
        🚧 Próximo paso: acá va el formulario con tus datos, delivery o take away, horario y forma de pago.
      </p>
    </div>
  );
}
