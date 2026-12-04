"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Trash2, X } from "lucide-react";

const CAMPO =
  "h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none focus:border-gray-400";

const sinPermiso = "la base no aplicó el cambio (permisos)";

export default function RecetaInsumo({
  insumo,
  insumos,
  onCerrar,
  onGuardado,
}: {
  insumo: any;
  insumos: any[];
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [rinde, setRinde] = useState(insumo.lote_rinde ? String(insumo.lote_rinde) : "");
  const [ingredientes, setIngredientes] = useState<any[]>([]);
  const [nuevo, setNuevo] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    const { data } = await supabase
      .from("insumo_ingredientes")
      .select("*")
      .eq("insumo_id", insumo.id);
    setIngredientes(data || []);
  }

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insumo.id]);

  const dato = (id: string) => insumos.find((i) => i.id === id);
  const num = (v: string) => parseFloat(v.replace(",", ".")) || 0;

  async function guardarRinde() {
    setGuardando(true);
    const { data, error } = await supabase
      .from("insumos")
      .update({ lote_rinde: num(rinde) > 0 ? num(rinde) : null })
      .eq("id", insumo.id)
      .select("id");
    setGuardando(false);
    if (error || !data || data.length === 0) {
      alert(`No se pudo guardar: ${error?.message || sinPermiso}`);
      return;
    }
    onGuardado();
  }

  async function agregar() {
    if (!nuevo || num(cantidad) <= 0) {
      alert("Elige el ingrediente y escribe cuánto lleva un lote");
      return;
    }
    const { data, error } = await supabase
      .from("insumo_ingredientes")
      .upsert(
        { insumo_id: insumo.id, ingrediente_id: nuevo, cantidad: num(cantidad) },
        { onConflict: "insumo_id,ingrediente_id" },
      )
      .select("id");
    if (error || !data || data.length === 0) {
      alert(`No se pudo guardar: ${error?.message || sinPermiso}`);
      return;
    }
    setNuevo("");
    setCantidad("");
    cargar();
  }

  async function quitar(id: string) {
    await supabase.from("insumo_ingredientes").delete().eq("id", id);
    cargar();
  }

  const disponibles = insumos.filter(
    (i) => i.id !== insumo.id && !ingredientes.some((g) => g.ingrediente_id === i.id),
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onCerrar} />
      <div className="relative w-full max-w-lg h-full bg-gray-50 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
        <div className="flex items-start justify-between gap-4 px-6 py-5 bg-white border-b border-gray-100">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Receta de {insumo.nombre}
            </h2>
            <p className="text-sm text-gray-400 mt-0.5">
              Para lo que la fábrica prepara a granel, como aguas o base de helado
            </p>
          </div>
          <button
            onClick={onCerrar}
            className="w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
            <p className="text-sm font-semibold text-gray-900">Cuánto rinde un lote</p>
            <div className="flex items-end gap-3">
              <label className="block flex-1">
                <span className="text-xs text-gray-400">
                  Cantidad en {insumo.unidad_medida || "unidad"} (por ejemplo 20)
                </span>
                <input
                  className={CAMPO}
                  inputMode="decimal"
                  value={rinde}
                  onChange={(e) => setRinde(e.target.value.replace(/[^0-9.,]/g, ""))}
                />
              </label>
              <button
                onClick={guardarRinde}
                disabled={guardando}
                className="h-10 px-4 rounded-xl bg-gray-900 text-white text-sm font-semibold disabled:opacity-50"
              >
                {guardando ? "Guardando..." : "Guardar"}
              </button>
            </div>
            <p className="text-xs text-gray-400">
              Déjalo vacío si este insumo se compra y no se produce.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-4">
            <p className="text-sm font-semibold text-gray-900 mb-3">
              Ingredientes de un lote
            </p>
            <div className="divide-y divide-gray-100">
              {ingredientes.map((g) => (
                <div key={g.id} className="flex items-center gap-3 py-2.5">
                  <span className="flex-1 text-sm text-gray-900">
                    {dato(g.ingrediente_id)?.nombre || "Insumo"}
                  </span>
                  <span className="text-sm text-gray-500">
                    {Number(g.cantidad)} {dato(g.ingrediente_id)?.unidad_medida || ""}
                  </span>
                  <button
                    onClick={() => quitar(g.id)}
                    className="text-gray-300 hover:text-red-500"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              {ingredientes.length === 0 && (
                <p className="text-sm text-gray-400 py-4 text-center">
                  Aún no hay ingredientes.
                </p>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2 mt-3">
              <select
                className={CAMPO}
                value={nuevo}
                onChange={(e) => setNuevo(e.target.value)}
              >
                <option value="">Agregar ingrediente</option>
                {disponibles.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nombre} ({i.unidad_medida})
                  </option>
                ))}
              </select>
              <input
                className={`${CAMPO} sm:w-28`}
                inputMode="decimal"
                placeholder="Cantidad"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value.replace(/[^0-9.,]/g, ""))}
              />
              <button
                onClick={agregar}
                className="h-10 px-4 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-900"
              >
                Agregar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
