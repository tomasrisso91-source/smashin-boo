// Pruebas del centro de alertas (lo que se calcula en el momento). Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { conteoPendiente } from "@/lib/alertas";

const insumo = (id: number, nombre: string, extra: { conteoDiario?: boolean; hayConfirmadoEn?: string | null; activo?: boolean } = {}) => ({
  id,
  nombre,
  activo: extra.activo ?? true,
  conteoDiario: extra.conteoDiario ?? false,
  hayConfirmadoEn: extra.hayConfirmadoEn ?? null,
});

test("conteo del día: avisa los insumos clave sin contar y los que dijeron «No, hay»", () => {
  const insumos = [
    insumo(1, "Carne", { conteoDiario: true }),
    insumo(2, "Pan de papa", { conteoDiario: true }),
    insumo(3, "Bacon", { hayConfirmadoEn: "2026-12-09T23:00:00Z" }),
    insumo(4, "Sal"), // no es clave: no se pide
    insumo(5, "Rúcula", { conteoDiario: true, activo: false }), // dado de baja: no se pide
  ];
  const aviso = conteoPendiente(insumos, new Set([2]));
  assert.equal(aviso?.titulo, "Falta el conteo de hoy (2 insumos)");
  assert.match(aviso?.detalle ?? "", /^Carne, Bacon\./);
  // Con todo contado, no hay aviso.
  assert.equal(conteoPendiente(insumos, new Set([1, 2, 3])), null);
  // Muchos: muestra 4 nombres y "y N más".
  const muchos = Array.from({ length: 6 }, (_, i) => insumo(i + 10, `Insumo ${i + 1}`, { conteoDiario: true }));
  assert.match(conteoPendiente(muchos, new Set())?.detalle ?? "", /Insumo 4 y 2 más\./);
});
