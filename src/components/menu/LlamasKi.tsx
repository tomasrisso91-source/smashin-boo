/**
 * Aura de ki con llamas (y rayos azules desde la Fase 2).
 * Va adentro de un elemento con las clases "ki ki--1", "ki ki--2" o "ki ki--3".
 * Los 5 <i> son los rayos; el CSS decide cuántos se ven según la fase.
 */
export function LlamasKi() {
  return (
    <span className="ki__llamas" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
