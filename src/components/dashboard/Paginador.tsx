"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

type Props = {
  total: number;
  pagina: number;
  porPagina: number;
  onPagina: (p: number) => void;
  onPorPagina: (n: number) => void;
};

export default function Paginador({
  total,
  pagina,
  porPagina,
  onPagina,
  onPorPagina,
}: Props) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const actual = Math.min(pagina, paginas);
  const desde = total === 0 ? 0 : (actual - 1) * porPagina + 1;
  const hasta = Math.min(total, actual * porPagina);
  const boton =
    "h-8 w-8 flex items-center justify-center rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:hover:bg-white";

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 text-sm text-gray-500">
      <span>
        {desde}–{hasta} de {total}
      </span>
      <div className="flex items-center gap-3">
        <select
          className="h-8 rounded-md border border-gray-200 bg-white px-2 text-sm text-gray-700"
          value={porPagina}
          onChange={(e) => onPorPagina(Number(e.target.value))}
        >
          {[25, 50, 100].map((n) => (
            <option key={n} value={n}>
              {n} por página
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <button
            className={boton}
            disabled={actual <= 1}
            onClick={() => onPagina(actual - 1)}
            aria-label="Página anterior"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="whitespace-nowrap">
            {actual} / {paginas}
          </span>
          <button
            className={boton}
            disabled={actual >= paginas}
            onClick={() => onPagina(actual + 1)}
            aria-label="Página siguiente"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
