import { formatearPrecio } from "@/lib/formato";
import { formatearHora, minutosDelDiaEnElLocal } from "@/lib/horarios";
import { NOMBRE_PAGO, unidadesTotales, vuelto, type PedidoCocina } from "@/lib/pedidos-cocina";

// Comanda para imprimir: ocupa la mitad de arriba de una hoja A4.
// Solo se ve al imprimir (ver app/cocina/cocina.css). Blanco y negro, letra grande.
export function ComandaImpresion({ pedido }: { pedido: PedidoCocina }) {
  const horaPedido = formatearHora(minutosDelDiaEnElLocal(new Date(pedido.creadoEn)));
  const cambio = vuelto(pedido);

  return (
    <div className="comanda-impresion">
      <div className="comanda__encabezado">
        <span className="comanda__numero">#{pedido.id}</span>
        <span className="comanda__tipo">{pedido.entrega === "delivery" ? "DELIVERY" : "RETIRA EN LOCAL"}</span>
        <span>
          Pedido {horaPedido}
          {pedido.cuando === "programado" && pedido.horarioProgramado !== null && (
            <strong className="comanda__programado"> · PARA LAS {formatearHora(pedido.horarioProgramado)}</strong>
          )}
        </span>
      </div>

      <div className="comanda__cuerpo">
        <div className="comanda__productos">
          <ul>
            {pedido.items.map((item) => (
              <li key={item.id}>
                <strong>
                  {item.cantidad} × {item.nombre}
                </strong>
                {item.comentario && <span className="comanda__comentario">→ {item.comentario}</span>}
              </li>
            ))}
          </ul>
          <p className="comanda__unidades">{unidadesTotales(pedido)} unidades</p>
          {pedido.aclaraciones && <p className="comanda__aclaraciones">NOTA: {pedido.aclaraciones}</p>}
        </div>

        <div className="comanda__datos">
          <p>
            <strong>{pedido.clienteNombre}</strong>
          </p>
          <p>Tel: {pedido.clienteTelefono}</p>
          {pedido.entrega === "delivery" && (
            <>
              <p className="comanda__direccion">{pedido.direccion}</p>
              {pedido.referencia && <p>({pedido.referencia})</p>}
            </>
          )}
          <hr />
          <p>Pago: {NOMBRE_PAGO[pedido.pago]}</p>
          {pedido.envio > 0 && <p>Envío: {formatearPrecio(pedido.envio)}</p>}
          <p className="comanda__total">Total: {formatearPrecio(pedido.total)}</p>
          {cambio !== null && cambio > 0 && (
            <p>
              Paga con {formatearPrecio(pedido.pagaCon ?? 0)} — vuelto {formatearPrecio(cambio)}
            </p>
          )}
          <p className="comanda__pagado">{pedido.pagado ? "PAGADO" : "A COBRAR"}</p>
        </div>
      </div>
    </div>
  );
}
