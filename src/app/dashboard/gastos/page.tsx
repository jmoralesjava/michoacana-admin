"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";

const pesos = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);

const SEL =
  "h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900";

const SUGERIDOS = ["Renta", "Luz", "Agua", "Internet", "Gas", "Seguridad"];

export default function GastosFijosPage() {
  const [unidades, setUnidades] = useState<any[]>([]);
  const [unidad, setUnidad] = useState("");
  const [gastos, setGastos] = useState<any[]>([]);
  const [concepto, setConcepto] = useState("");
  const [monto, setMonto] = useState("");
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState("");

  useEffect(() => {
    async function iniciar() {
      const { data } = await supabase
        .from("sucursales")
        .select("id, nombre")
        .order("nombre");
      setUnidades(data || []);
      let guardada = "";
      try {
        guardada = localStorage.getItem("unidad_elegida") || "";
      } catch {}
      const inicial = data?.find((u) => u.id === guardada)?.id || data?.[0]?.id || "";
      setUnidad(inicial);
    }
    iniciar();
  }, []);

  useEffect(() => {
    if (unidad) cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unidad]);

  async function cargar() {
    const { data, error } = await supabase
      .from("gastos_fijos")
      .select("*")
      .eq("sucursal_id", unidad)
      .eq("activo", true)
      .order("concepto");
    setFallo(error?.message || "");
    setGastos(data || []);
  }

  function elegirUnidad(id: string) {
    setUnidad(id);
    limpiar();
    try {
      localStorage.setItem("unidad_elegida", id);
    } catch {}
  }

  function limpiar() {
    setConcepto("");
    setMonto("");
    setEditandoId(null);
  }

  async function guardar() {
    const valor = parseFloat(monto.replace(",", "."));
    if (!concepto.trim() || isNaN(valor) || valor < 0) {
      alert("Escribe el concepto y cuánto se paga al mes");
      return;
    }
    setGuardando(true);
    const fila = { concepto: concepto.trim(), monto_mensual: valor };
    const { data, error } = editandoId
      ? await supabase.from("gastos_fijos").update(fila).eq("id", editandoId).select("id")
      : await supabase
          .from("gastos_fijos")
          .insert({ ...fila, sucursal_id: unidad })
          .select("id");
    setGuardando(false);
    if (error || !data || data.length === 0) {
      alert(
        `No se pudo guardar: ${error?.message || "la base no aplicó el cambio (permisos)"}`,
      );
      return;
    }
    limpiar();
    cargar();
  }

  async function quitar(g: any) {
    if (!confirm(`¿Quitar "${g.concepto}" de los gastos fijos?`)) return;
    const { data, error } = await supabase
      .from("gastos_fijos")
      .update({ activo: false })
      .eq("id", g.id)
      .select("id");
    if (error || !data || data.length === 0) {
      alert(
        `No se pudo quitar: ${error?.message || "la base no aplicó el cambio (permisos)"}`,
      );
      return;
    }
    cargar();
  }

  const hoy = new Date();
  const diasMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  const totalMes = gastos.reduce((s, g) => s + Number(g.monto_mensual || 0), 0);

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Gastos fijos</h1>
        <p className="text-sm text-gray-400 mt-1">
          Lo que cada unidad paga mes con mes. Se reparte entre los días del mes
          para compararlo con la venta en el detalle del corte.
        </p>
      </div>

      <select
        className={`${SEL} w-full sm:w-64 mb-5`}
        value={unidad}
        onChange={(e) => elegirUnidad(e.target.value)}
      >
        {unidades.map((u) => (
          <option key={u.id} value={u.id}>
            {u.nombre}
          </option>
        ))}
      </select>

      {fallo && (
        <p className="text-sm text-red-600 mb-4">No se pudo cargar: {fallo}</p>
      )}

      <div className="grid grid-cols-2 gap-4 mb-5">
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <p className="text-xs text-gray-400">Total al mes</p>
          <p className="text-2xl font-semibold text-gray-900 mt-1">
            {pesos(totalMes)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <p className="text-xs text-gray-400">
            Equivale por día ({diasMes} días este mes)
          </p>
          <p className="text-2xl font-semibold text-gray-900 mt-1">
            {pesos(totalMes / diasMes)}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 mb-5">
        <p className="text-sm font-semibold text-gray-900 mb-3">
          {editandoId ? "Editar gasto" : "Agregar gasto"}
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            list="conceptos-sugeridos"
            placeholder="Concepto, por ejemplo Renta"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            maxLength={60}
          />
          <datalist id="conceptos-sugeridos">
            {SUGERIDOS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <Input
            className="sm:w-44"
            inputMode="decimal"
            placeholder="Monto al mes"
            value={monto}
            onChange={(e) => setMonto(e.target.value.replace(/[^0-9.,]/g, ""))}
          />
          <Button onClick={guardar} disabled={guardando || !unidad}>
            {guardando ? "Guardando..." : editandoId ? "Guardar" : "Agregar"}
          </Button>
          {editandoId && (
            <Button variant="outline" onClick={limpiar}>
              Cancelar
            </Button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 divide-y divide-gray-100">
        {gastos.map((g) => (
          <div key={g.id} className="flex items-center gap-3 px-5 py-3.5">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {g.concepto}
              </p>
              <p className="text-xs text-gray-400">
                {pesos(Number(g.monto_mensual) / diasMes)} por día
              </p>
            </div>
            <p className="text-sm font-semibold text-gray-900">
              {pesos(Number(g.monto_mensual))}
            </p>
            <button
              title="Editar"
              className="text-gray-400 hover:text-gray-600 p-1"
              onClick={() => {
                setEditandoId(g.id);
                setConcepto(g.concepto);
                setMonto(String(g.monto_mensual));
              }}
            >
              <Pencil size={15} />
            </button>
            <button
              title="Quitar"
              className="text-gray-400 hover:text-red-600 p-1"
              onClick={() => quitar(g)}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        {gastos.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-8">
            Esta unidad aún no tiene gastos fijos registrados.
          </p>
        )}
      </div>
    </div>
  );
}
