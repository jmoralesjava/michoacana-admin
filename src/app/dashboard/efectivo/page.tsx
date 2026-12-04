"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import Guia from "@/components/dashboard/Guia";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const pesos = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);

const SEL =
  "h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900";

const TIPOS: Record<string, { label: string; clase: string }> = {
  recoleccion: { label: "Recolección", clase: "bg-blue-50 text-blue-700" },
  nomina: { label: "Nómina", clase: "bg-teal-50 text-teal-700" },
  gasto: { label: "Gasto", clase: "bg-amber-50 text-amber-700" },
};
const AJUSTE = { label: "Ajuste", clase: "bg-gray-100 text-gray-600" };

function fechaLocal(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function EfectivoPage() {
  const [unidades, setUnidades] = useState<any[]>([]);
  const [unidad, setUnidad] = useState("");
  const [estado, setEstado] = useState<any>(null);
  const [movimientos, setMovimientos] = useState<any[]>([]);
  const [tipo, setTipo] = useState("todos");
  const [desde, setDesde] = useState(fechaLocal(new Date(new Date().setDate(1))));
  const [hasta, setHasta] = useState(fechaLocal(new Date()));
  const [cargando, setCargando] = useState(true);
  const [fallo, setFallo] = useState("");
  const [esAdmin, setEsAdmin] = useState(false);
  useEffect(() => {
    try {
      const perfil = JSON.parse(localStorage.getItem("perfil_admin") || "null");
      setEsAdmin(perfil?.rol === "administrador");
    } catch {}
  }, []);

  async function cancelar(m: any) {
    const motivo = prompt(
      `Cancelar E-${m.folio} por ${pesos(Number(m.monto))}.${
        m.tipo === "nomina"
          ? " También se cancela el pago de nómina y la semana queda pendiente de pago."
          : ""
      }\n\nEscribe el motivo:`,
    );
    if (!motivo || !motivo.trim()) return;
    const { error } = await supabase.rpc("cancelar_movimiento_efectivo", {
      p_id: m.id,
      p_motivo: motivo.trim(),
    });
    if (error) return alert(`No se pudo cancelar: ${error.message}`);
    cargar();
  }

  async function ajustar() {
    const texto = prompt(
      `El sistema calcula ${pesos(resguardo)} guardados de cortes anteriores.\n\n¿Cuánto efectivo hay realmente guardado en la unidad?`,
    );
    if (texto === null) return;
    const real = parseFloat(texto.replace(/[$,\s]/g, ""));
    if (isNaN(real) || real < 0) return alert("Escribe una cantidad válida");
    const nota = prompt("Motivo del ajuste (opcional):", "Saldo inicial") || "";
    const { error } = await supabase.rpc("ajustar_efectivo_guardado", {
      p_sucursal: unidad,
      p_real: real,
      p_nota: nota,
    });
    if (error) return alert(`No se pudo ajustar: ${error.message}`);
    cargar();
  }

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
      setUnidad(data?.find((u) => u.id === guardada)?.id || data?.[0]?.id || "");
    }
    iniciar();
  }, []);

  useEffect(() => {
    if (unidad) cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unidad, desde, hasta]);

  async function cargar() {
    setCargando(true);
    const [e, m] = await Promise.all([
      supabase.rpc("efectivo_sucursal", { p_sucursal: unidad }),
      supabase
        .from("movimientos_efectivo")
        .select("*, perfiles:registrado_por(nombre_completo)")
        .eq("sucursal_id", unidad)
        .gte("created_at", new Date(`${desde}T00:00:00`).toISOString())
        .lte("created_at", new Date(`${hasta}T23:59:59.999`).toISOString())
        .order("created_at", { ascending: false }),
    ]);
    setFallo(e.error?.message || m.error?.message || "");
    setEstado(e.data || null);
    setMovimientos(m.data || []);
    setCargando(false);
  }

  function elegirUnidad(id: string) {
    setUnidad(id);
    try {
      localStorage.setItem("unidad_elegida", id);
    } catch {}
  }

  const caja = Number(estado?.caja || 0);
  const resguardo = Number(estado?.resguardo || 0);
  const suma = (t: string) =>
    movimientos
      .filter((m) => m.tipo === t && !m.cancelado_at)
      .reduce((s, m) => s + Number(m.monto || 0), 0);
  const visibles = movimientos.filter((m) => tipo === "todos" || m.tipo === tipo);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">
          Efectivo de las unidades
        </h1>
        <p className="text-sm text-gray-400 mt-1">
          Cuánto efectivo hay en cada unidad y cada salida: nómina, gastos y lo
          que recoge el supervisor
        </p>
        <div className="mt-2">
          <Guia tema="efectivo" />
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 mb-5">
        <select
          className={`${SEL} w-full sm:w-64`}
          value={unidad}
          onChange={(e) => elegirUnidad(e.target.value)}
        >
          {unidades.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nombre}
            </option>
          ))}
        </select>
        <input
          type="date"
          className={SEL}
          value={desde}
          onChange={(e) => setDesde(e.target.value)}
        />
        <input
          type="date"
          className={SEL}
          value={hasta}
          onChange={(e) => setHasta(e.target.value)}
        />
      </div>

      {fallo && (
        <p className="text-sm text-red-600 mb-4">No se pudo cargar: {fallo}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <p className="text-xs text-gray-400">Efectivo en la unidad ahora</p>
          <p className="text-2xl font-semibold text-gray-900 mt-1">
            {pesos(caja + resguardo)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <p className="text-xs text-gray-400">En caja del turno</p>
          <p className="text-2xl font-semibold text-gray-900 mt-1">{pesos(caja)}</p>
          <p className="text-xs text-gray-400 mt-1">
            {estado?.turno_id
              ? `Turno de ${estado.cajero || "cajero"}`
              : "Sin turno abierto"}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <p className="text-xs text-gray-400">Guardado de cortes anteriores</p>
          <p
            className={`text-2xl font-semibold mt-1 ${resguardo < 0 ? "text-red-600" : "text-gray-900"}`}
          >
            {pesos(resguardo)}
          </p>
          {resguardo < 0 && (
            <p className="text-xs text-red-600 mt-1">
              Salió más efectivo del que tienen registrado los cortes.
            </p>
          )}
          {esAdmin && (
            <button
              onClick={ajustar}
              className="text-xs font-medium text-blue-600 hover:underline mt-2"
            >
              Ajustar al efectivo real
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        {Object.entries(TIPOS).map(([id, t]) => (
          <div key={id} className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-400">{t.label} en el período</p>
            <p className="text-lg font-semibold text-gray-900 mt-1">
              {pesos(suma(id))}
            </p>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3 mb-3">
        <h2 className="text-base font-semibold text-gray-900 mr-auto">
          Salidas de efectivo
        </h2>
        <select
          className={SEL}
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
        >
          <option value="todos">Todos los tipos</option>
          {Object.entries(TIPOS).map(([id, t]) => (
            <option key={id} value={id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Folio</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Concepto</TableHead>
              <TableHead>Registró</TableHead>
              <TableHead className="text-right">De la caja</TableHead>
              <TableHead className="text-right">Del guardado</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibles.map((m) => (
              <TableRow key={m.id} className={m.cancelado_at ? "opacity-50" : ""}>
                <TableCell className="text-sm text-gray-500">E-{m.folio}</TableCell>
                <TableCell className="text-sm text-gray-500">
                  {new Date(m.created_at).toLocaleString("es-MX", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </TableCell>
                <TableCell>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${(TIPOS[m.tipo] || AJUSTE).clase}`}
                  >
                    {(TIPOS[m.tipo] || AJUSTE).label}
                  </span>
                </TableCell>
                <TableCell className="text-gray-900">
                  {m.concepto || "—"}
                  {m.cancelado_at && (
                    <span className="block text-xs text-red-600">
                      Cancelado: {m.cancelado_motivo || "sin motivo"}
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-gray-700">
                  {m.perfiles?.nombre_completo || "—"}
                </TableCell>
                <TableCell className="text-right text-gray-700">
                  {pesos(Number(m.monto_caja))}
                </TableCell>
                <TableCell className="text-right text-gray-700">
                  {pesos(Number(m.monto_resguardo))}
                </TableCell>
                <TableCell
                  className={`text-right font-medium text-gray-900 ${m.cancelado_at ? "line-through" : ""}`}
                >
                  {m.tipo === "ajuste" && Number(m.monto_resguardo) < 0 ? "+" : ""}
                  {pesos(Number(m.monto))}
                </TableCell>
                <TableCell className="text-right">
                  {esAdmin && !m.cancelado_at && m.tipo !== "ajuste" && (
                    <button
                      onClick={() => cancelar(m)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Cancelar
                    </button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {visibles.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-gray-400 py-8">
                  {cargando ? "Cargando..." : "No hay salidas en este período."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
