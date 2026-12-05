import type { CSSProperties } from "react";
import { LOCAL } from "@/data/local";
import { separarModificadores } from "@/lib/carrito";
import type { FormatoImpresion } from "@/lib/formatos-impresion";
import { formatearPrecio } from "@/lib/formato";
import { formatearHora, minutosDelDiaEnElLocal } from "@/lib/horarios";
import { NOMBRE_PAGO, unidadesTotales, vuelto, type PedidoCocina } from "@/lib/pedidos-cocina";

// Comanda para imprimir, pensada para impresora térmica de rollo:
// una sola columna, solo negro, sin emojis, letra grande y en negrita.
// El ancho y el tamaño de letra salen del formato elegido (lib/formatos-impresion.ts).
// En pantalla no se ve: los estilos están en app/cocina/cocina.css.

const formatoFecha = new Intl.DateTimeFormat("es-AR", {
  timeZone: LOCAL.zonaHoraria,
  day: "2-digit",
  month: "2-digit",
});

export function ComandaImpresion({ pedido, formato }: { pedido: PedidoCocina; formato: FormatoImpresion }) {
  const creado = new Date(pedido.creadoEn);
  const cambio = vuelto(pedido);
  const horaProgramada = pedido.cuando === "programado" ? pedido.horarioProgramado : null;

  const variables = {
    "--comanda-ancho": `${formato.anchoMm}mm`,
    "--comanda-escala": formato.escala,
  } as CSSProperties;

  return (
    <div className="comanda-impresion" style={variables}>
      <p className="comanda__local">{LOCAL.nombre.toUpperCase()}</p>

      {pedido.practica && <p className="comanda__programado">*** PRÁCTICA · NO PREPARAR ***</p>}
      <p className="comanda__numero">#{pedido.id}</p>
      <p className="comanda__tipo">{pedido.entrega === "delivery" ? "DELIVERY" : "RETIRA EN EL LOCAL"}</p>
      {horaProgramada !== null && <p className="comanda__programado">PARA LAS {formatearHora(horaProgramada)}</p>}
      <p className="comanda__fecha">
        Pedido {formatoFecha.format(creado)} {formatearHora(minutosDelDiaEnElLocal(creado))}
        {horaProgramada === null && " · LO ANTES POSIBLE"}
      </p>

      <hr className="comanda__linea" />

      <ul className="comanda__productos">
        {pedido.items.map((item) => (
          <li key={item.id}>
            <span className="comanda__cantidad">{item.cantidad}x</span>
            <span className="comanda__producto">
              {item.nombre.toUpperCase()}
              {/* Primero lo que se saca, en un recuadro para que no se pase por alto. */}
              {separarModificadores(item.extras).quitados.map((extra) => (
                <span key={extra.nombre} className="comanda__extra comanda__quitar">
                  {extra.nombre.toUpperCase()}
                </span>
              ))}
              {separarModificadores(item.extras).agregados.map((extra) => (
                <span key={extra.nombre} className="comanda__extra">
                  + {extra.nombre.toUpperCase()}
                </span>
              ))}
              {item.comentario && <span className="comanda__comentario">&gt; {item.comentario}</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="comanda__unidades">{unidadesTotales(pedido)} unidades</p>

      {pedido.aclaraciones && (
        <p className="comanda__nota">
          <strong>NOTA:</strong> {pedido.aclaraciones}
        </p>
      )}

      <hr className="comanda__linea" />

      <p className="comanda__cliente">{pedido.clienteNombre}</p>
      {pedido.clienteTelefono && <p>Tel: {pedido.clienteTelefono}</p>}
      {pedido.entrega === "delivery" && (
        <>
          <p className="comanda__direccion">{pedido.direccion}</p>
          {pedido.referencia && <p>({pedido.referencia})</p>}
        </>
      )}

      <hr className="comanda__linea" />

      <dl className="comanda__cuentas">
        <dt>Pago</dt>
        <dd>{NOMBRE_PAGO[pedido.pago]}</dd>
        {pedido.envio > 0 && (
          <>
            <dt>Envío</dt>
            <dd>{formatearPrecio(pedido.envio)}</dd>
          </>
        )}
        {pedido.descuentoPuntos > 0 && (
          <>
            <dt>Desc. puntos</dt>
            <dd>−{formatearPrecio(pedido.descuentoPuntos)}</dd>
          </>
        )}
        <dt className="comanda__total">TOTAL</dt>
        <dd className="comanda__total">{formatearPrecio(pedido.total)}</dd>
        {cambio !== null && cambio > 0 && (
          <>
            <dt>Paga con</dt>
            <dd>{formatearPrecio(pedido.pagaCon ?? 0)}</dd>
            <dt>Vuelto</dt>
            <dd>{formatearPrecio(cambio)}</dd>
          </>
        )}
      </dl>

      <p className="comanda__pagado">{pedido.pagado ? "PAGADO" : "A COBRAR"}</p>
    </div>
  );
}
