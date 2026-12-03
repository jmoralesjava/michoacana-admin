"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  Download,
  TrendingUp,
  TrendingDown,
  X,
  Store,
  Factory,
  Warehouse,
  ChevronRight,
} from "lucide-react";

const ROSA = "#c4127a";

const pesos = (n: number) =>
  new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(Math.round(n || 0));
const pesosExactos = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n || 0);

function fechaLocal(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function rangoDe(id: string) {
  const hoy = new Date();
  const dia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  switch (id) {
    case "hoy":
      return [dia, dia];
    case "ayer": {
      const a = new Date(dia);
      a.setDate(a.getDate() - 1);
      return [a, a];
    }
    case "semana": {
      const l = new Date(dia);
      l.setDate(l.getDate() - ((l.getDay() + 6) % 7));
      return [l, dia];
    }
    case "pasado":
      return [
        new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1),
        new Date(hoy.getFullYear(), hoy.getMonth(), 0),
      ];
    default:
      return [new Date(hoy.getFullYear(), hoy.getMonth(), 1), dia];
  }
}

const PERIODOS = [
  { id: "hoy", label: "Hoy" },
  { id: "ayer", label: "Ayer" },
  { id: "semana", label: "Esta semana" },
  { id: "mes", label: "Este mes" },
  { id: "pasado", label: "Mes pasado" },
];

const TIPOS: Record<string, { label: string; icono: any }> = {
  sucursal: { label: "Sucursal", icono: Store },
  fabrica: { label: "Fábrica", icono: Factory },
  almacen_general: { label: "Almacén general", icono: Warehouse },
  almacen_regional: { label: "Almacén regional", icono: Warehouse },
};

function cuentas(u: any) {
  const ingresos =
    Number(u.ventas_publico) + Number(u.ventas_interno) + Number(u.ventas_mayoreo);
  const costo = Number(u.costo_vendido);
  const bruta = ingresos - costo;
  const gastos =
    Number(u.mermas) + Number(u.nomina) + Number(u.gastos_fijos) + Number(u.gastos_menores);
  const utilidad = bruta - gastos;
  return {
    ingresos,
    costo,
    bruta,
    gastos,
    utilidad,
    margen: ingresos > 0 ? (utilidad / ingresos) * 100 : null,
    conMovimiento: ingresos > 0.009 || gastos > 0.009 || costo > 0.009,
  };
}

function Renglon({
  etiqueta,
  nota,
  monto,
  base,
  resta,
  fuerte,
}: {
  etiqueta: string;
  nota?: string;
  monto: number;
  base: number;
  resta?: boolean;
  fuerte?: boolean;
}) {
  const ancho = base > 0 ? Math.min(100, (Math.abs(monto) / base) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className={`text-sm ${fuerte ? "font-semibold text-gray-900" : "text-gray-600"}`}>
          {etiqueta}
          {nota && <span className="text-xs text-gray-400"> · {nota}</span>}
        </span>
        <span
          className={`text-sm shrink-0 ${
            fuerte
              ? `font-semibold ${monto < 0 ? "text-red-600" : "text-gray-900"}`
              : "text-gray-700"
          }`}
        >
          {resta && monto > 0 ? "−" : ""}
          {pesosExactos(resta ? Math.abs(monto) : monto)}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-gray-100 mt-1.5 overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{
            width: `${ancho}%`,
            background: fuerte ? (monto < 0 ? "#dc2626" : "#059669") : resta ? "#f3a8cf" : ROSA,
          }}
        />
      </div>
    </div>
  );
}

export default function UtilidadesPage() {
  const [periodo, setPeriodo] = useState("mes");
  const [desde, setDesde] = useState(fechaLocal(rangoDe("mes")[0]));
  const [hasta, setHasta] = useState(fechaLocal(rangoDe("mes")[1]));
  const [unidades, setUnidades] = useState<any[]>([]);
  const [dias, setDias] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [fallo, setFallo] = useState("");
  const [activa, setActiva] = useState<any>(null);

  useEffect(() => {
    async function cargar() {
      setCargando(true);
      const { data, error } = await supabase.rpc("reporte_utilidades", {
        p_desde: desde,
        p_hasta: hasta,
      });
      setFallo(error?.message || "");
      setUnidades(data?.unidades || []);
      setDias(data?.dias || []);
      setCargando(false);
    }
    if (desde && hasta && desde <= hasta) cargar();
  }, [desde, hasta]);

  function elegirPeriodo(id: string) {
    const [a, b] = rangoDe(id);
    setPeriodo(id);
    setDesde(fechaLocal(a));
    setHasta(fechaLocal(b));
  }

  const filas = useMemo(
    () =>
      unidades
        .map((u) => ({ ...u, c: cuentas(u) }))
        .filter((u) => u.c.conMovimiento)
        .sort((a, b) => b.c.utilidad - a.c.utilidad),
    [unidades],
  );

  const total = useMemo(() => {
    const s = (campo: string) => unidades.reduce((t, u) => t + Number(u[campo] || 0), 0);
    const dueno = s("consumo_dueno");
    const interno = s("ventas_interno");
    const ingresos = s("ventas_publico") + s("ventas_mayoreo") - dueno;
    const costo = s("costo_vendido") - interno;
    const mermas = s("mermas");
    const nomina = s("nomina");
    const fijos = s("gastos_fijos");
    const menores = s("gastos_menores");
    const utilidad = ingresos - costo - mermas - nomina - fijos - menores;
    return {
      publico: s("ventas_publico"),
      mayoreo: s("ventas_mayoreo"),
      dueno,
      interno,
      ingresos,
      costo,
      mermas,
      nomina,
      fijos,
      menores,
      utilidad,
      ordenes: s("ordenes"),
      margen: ingresos > 0 ? (utilidad / ingresos) * 100 : null,
    };
  }, [unidades]);

  const gana = total.utilidad >= 0;
  const maxDia = Math.max(1, ...dias.map((d) => Number(d.ventas)));
  const maxUtilidad = Math.max(1, ...filas.map((f) => Math.abs(f.c.utilidad)));

  function descargar() {
    const cab = [
      "Unidad",
      "Tipo",
      "Venta al público",
      "Venta a otras unidades",
      "Venta a mayoristas",
      "Costo de lo vendido",
      "Mermas",
      "Nómina",
      "Gastos fijos",
      "Gastos menores",
      "Utilidad",
      "Consumos del dueño",
    ];
    const lineas = filas.map((u) =>
      [
        `"${u.nombre}"`,
        TIPOS[u.tipo]?.label || u.tipo,
        u.ventas_publico,
        u.ventas_interno,
        u.ventas_mayoreo,
        u.costo_vendido,
        u.mermas,
        u.nomina,
        u.gastos_fijos,
        u.gastos_menores,
        u.c.utilidad,
        u.consumo_dueno,
      ]
        .map((x) => (typeof x === "number" ? x.toFixed(2) : x))
        .join(","),
    );
    const blob = new Blob(["﻿" + [cab.join(","), ...lineas].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `utilidades_${desde}_a_${hasta}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const etiquetaRango =
    desde === hasta
      ? new Date(`${desde}T12:00:00`).toLocaleDateString("es-MX", {
          day: "numeric",
          month: "long",
        })
      : `${new Date(`${desde}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" })} al ${new Date(`${hasta}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}`;

  return (
    <div>
      <div
        className="rounded-3xl p-6 sm:p-8 mb-6 text-white relative overflow-hidden"
        style={{ background: "linear-gradient(120deg, #1a1a1a 0%, #4a0a30 60%, #c4127a 130%)" }}
      >
        <div className="absolute -right-12 -top-20 w-72 h-72 rounded-full bg-white/5" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm text-white/60">Todas las unidades · {etiquetaRango}</p>
            <h1 className="text-lg font-medium mt-1 text-white/90">
              {gana ? "Utilidad del periodo" : "Pérdida del periodo"}
            </h1>
            <p className="text-5xl font-semibold mt-1 tracking-tight">
              {cargando ? "..." : `${gana ? "" : "−"}${pesos(Math.abs(total.utilidad))}`}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
                  gana ? "bg-emerald-400/20 text-emerald-200" : "bg-red-400/25 text-red-100"
                }`}
              >
                {gana ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                {gana ? "Ganando" : "Perdiendo"}
              </span>
              {total.margen !== null && (
                <span className="text-xs text-white/70">
                  {total.margen.toFixed(1)}% de cada peso vendido
                </span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              ["Vendido", pesos(total.ingresos)],
              ["Ventas", String(total.ordenes)],
              [
                "Ticket promedio",
                total.ordenes > 0 ? pesos(total.publico / total.ordenes) : "$0",
              ],
            ].map(([t, v]) => (
              <div key={t} className="rounded-2xl bg-white/10 px-4 py-3 min-w-24">
                <p className="text-[11px] text-white/60">{t}</p>
                <p className="text-lg font-semibold mt-0.5">{v}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-6">
        {PERIODOS.map((p) => (
          <button
            key={p.id}
            onClick={() => elegirPeriodo(p.id)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              periodo === p.id
                ? "bg-gray-900 text-white"
                : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            {p.label}
          </button>
        ))}
        <div className="flex items-center gap-2 ml-auto">
          <input
            type="date"
            className="h-9 rounded-xl border border-gray-200 bg-white px-2 text-sm text-gray-900"
            value={desde}
            max={hasta}
            onChange={(e) => {
              setPeriodo("");
              setDesde(e.target.value);
            }}
          />
          <span className="text-sm text-gray-400">a</span>
          <input
            type="date"
            className="h-9 rounded-xl border border-gray-200 bg-white px-2 text-sm text-gray-900"
            value={hasta}
            min={desde}
            onChange={(e) => {
              setPeriodo("");
              setHasta(e.target.value);
            }}
          />
          <button
            onClick={descargar}
            title="Descargar en Excel (CSV)"
            className="h-9 px-3 rounded-xl border border-gray-200 bg-white text-sm text-gray-700 flex items-center gap-2 hover:bg-gray-50"
          >
            <Download size={15} /> <span className="hidden sm:inline">Descargar</span>
          </button>
        </div>
      </div>

      {fallo && <p className="text-sm text-red-600 mb-4">No se pudo cargar: {fallo}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 mb-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 p-5">
          <p className="text-sm font-semibold text-gray-900">De la venta a la utilidad</p>
          <p className="text-xs text-gray-400 mb-4">
            Todo el negocio junto. Las ventas entre unidades no cuentan aquí.
          </p>
          <div className="space-y-3.5">
            <Renglon etiqueta="Venta al público" monto={total.publico} base={total.publico + total.mayoreo} />
            {total.mayoreo > 0.009 && (
              <Renglon etiqueta="Venta a mayoristas" monto={total.mayoreo} base={total.publico + total.mayoreo} />
            )}
            {total.dueno > 0.009 && (
              <Renglon
                etiqueta="Consumos del dueño"
                nota="no es ingreso"
                monto={total.dueno}
                base={total.publico + total.mayoreo}
                resta
              />
            )}
            <Renglon etiqueta="Costo del producto" monto={total.costo} base={total.publico + total.mayoreo} resta />
            <Renglon etiqueta="Nómina" monto={total.nomina} base={total.publico + total.mayoreo} resta />
            <Renglon etiqueta="Gastos fijos" monto={total.fijos} base={total.publico + total.mayoreo} resta />
            {total.menores > 0.009 && (
              <Renglon etiqueta="Gastos menores" monto={total.menores} base={total.publico + total.mayoreo} resta />
            )}
            {total.mermas > 0.009 && (
              <Renglon etiqueta="Mermas" monto={total.mermas} base={total.publico + total.mayoreo} resta />
            )}
            <div className="pt-3 border-t border-gray-100">
              <Renglon
                etiqueta={gana ? "Utilidad" : "Pérdida"}
                monto={total.utilidad}
                base={total.publico + total.mayoreo}
                fuerte
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 bg-white rounded-2xl border border-gray-100 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-gray-900">Venta al público por día</p>
              <p className="text-xs text-gray-400 mb-4">
                La parte oscura es lo que costó el producto vendido
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-gray-500">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: "#f3c6de" }} /> Venta
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: ROSA }} /> Costo
              </span>
            </div>
          </div>
          {dias.length === 0 ? (
            <p className="text-sm text-gray-400 py-12 text-center">
              {cargando ? "Cargando..." : "Sin datos en el periodo."}
            </p>
          ) : (
            <div className="flex items-end gap-1 h-48 overflow-x-auto">
              {dias.map((d) => {
                const v = Number(d.ventas);
                const c = Math.min(Number(d.costo), v);
                const f = new Date(`${d.fecha}T12:00:00`);
                return (
                  <div
                    key={d.fecha}
                    className="flex-1 min-w-3 h-full flex flex-col justify-end items-center gap-1"
                    title={`${f.toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" })}: vendió ${pesosExactos(v)}, costó ${pesosExactos(Number(d.costo))}`}
                  >
                    <div
                      className="w-full rounded-t-md overflow-hidden flex flex-col justify-end"
                      style={{
                        height: `${Math.max(2, (v / maxDia) * 100)}%`,
                        background: "#f3c6de",
                      }}
                    >
                      <div
                        style={{ height: `${v > 0 ? (c / v) * 100 : 0}%`, background: ROSA }}
                      />
                    </div>
                    {dias.length <= 31 && (
                      <span className="text-[9px] text-gray-400">{f.getDate()}</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-baseline justify-between mb-3">
        <h2 className="text-base font-semibold text-gray-900">Por unidad</h2>
        <p className="text-xs text-gray-400">Toca una unidad para ver su estado de resultados</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
        {filas.map((u) => {
          const Icono = TIPOS[u.tipo]?.icono || Store;
          const bien = u.c.utilidad >= 0;
          return (
            <button
              key={u.id}
              onClick={() => setActiva(u)}
              className="bg-white rounded-2xl border border-gray-100 p-5 text-left hover:border-gray-300 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                    bien ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
                  }`}
                >
                  <Icono size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{u.nombre}</p>
                  <p className="text-xs text-gray-400">{TIPOS[u.tipo]?.label || u.tipo}</p>
                </div>
                <ChevronRight size={18} className="text-gray-300" />
              </div>
              <p
                className={`text-2xl font-semibold mt-4 ${bien ? "text-gray-900" : "text-red-600"}`}
              >
                {bien ? "" : "−"}
                {pesos(Math.abs(u.c.utilidad))}
              </p>
              <p className="text-xs text-gray-400">
                {bien ? "de utilidad" : "de pérdida"}
                {u.c.margen !== null ? ` · ${u.c.margen.toFixed(0)}% de su venta` : ""}
              </p>
              <div className="h-2 rounded-full bg-gray-100 mt-3 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${(Math.abs(u.c.utilidad) / maxUtilidad) * 100}%`,
                    background: bien ? "#059669" : "#dc2626",
                  }}
                />
              </div>
              <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                {[
                  ["Vendió", u.c.ingresos],
                  ["Costo", u.c.costo],
                  ["Gastos", u.c.gastos],
                ].map(([t, v]) => (
                  <div key={t as string} className="bg-gray-50 rounded-xl py-2">
                    <p className="text-[11px] text-gray-400">{t}</p>
                    <p className="text-xs font-semibold text-gray-900">{pesos(v as number)}</p>
                  </div>
                ))}
              </div>
            </button>
          );
        })}
        {filas.length === 0 && (
          <p className="md:col-span-2 xl:col-span-3 text-sm text-gray-400 text-center py-10 bg-white rounded-2xl border border-gray-100">
            {cargando ? "Cargando..." : "Ninguna unidad tuvo movimiento en este periodo."}
          </p>
        )}
      </div>

      <p className="text-xs text-gray-400 max-w-3xl">
        La nómina es lo devengado por las jornadas registradas y los gastos fijos
        se reparten por día. La utilidad de todo el negocio es la suma de las
        unidades menos los consumos del dueño.
      </p>

      {activa && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setActiva(null)} />
          <div className="relative w-full max-w-lg h-full bg-gray-50 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
            <div className="flex items-start justify-between gap-4 px-6 py-5 bg-white border-b border-gray-100">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">{activa.nombre}</h2>
                <p className="text-sm text-gray-400 mt-0.5">
                  {TIPOS[activa.tipo]?.label || activa.tipo} · {etiquetaRango}
                </p>
              </div>
              <button
                onClick={() => setActiva(null)}
                className="w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <div
                className={`rounded-2xl p-5 ${activa.c.utilidad >= 0 ? "bg-emerald-50" : "bg-red-50"}`}
              >
                <p
                  className={`text-xs font-semibold ${activa.c.utilidad >= 0 ? "text-emerald-700" : "text-red-700"}`}
                >
                  {activa.c.utilidad >= 0 ? "Ganando" : "Perdiendo"}
                </p>
                <p
                  className={`text-3xl font-semibold mt-1 ${activa.c.utilidad >= 0 ? "text-emerald-700" : "text-red-700"}`}
                >
                  {activa.c.utilidad >= 0 ? "" : "−"}
                  {pesosExactos(Math.abs(activa.c.utilidad))}
                </p>
                {activa.c.margen !== null && (
                  <p className="text-xs text-gray-600 mt-1">
                    {activa.c.margen.toFixed(1)}% de lo que vendió
                  </p>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3.5">
                <p className="text-sm font-semibold text-gray-900">Ingresos</p>
                {Number(activa.ventas_publico) > 0.009 && (
                  <Renglon
                    etiqueta="Venta al público"
                    nota={`${activa.ordenes} ventas`}
                    monto={Number(activa.ventas_publico)}
                    base={activa.c.ingresos}
                  />
                )}
                {Number(activa.ventas_interno) > 0.009 && (
                  <Renglon
                    etiqueta="Surtido a otras unidades"
                    monto={Number(activa.ventas_interno)}
                    base={activa.c.ingresos}
                  />
                )}
                {Number(activa.ventas_mayoreo) > 0.009 && (
                  <Renglon
                    etiqueta="Venta a mayoristas"
                    monto={Number(activa.ventas_mayoreo)}
                    base={activa.c.ingresos}
                  />
                )}
                {activa.c.ingresos <= 0.009 && (
                  <p className="text-sm text-gray-400">Sin ingresos en el periodo.</p>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3.5">
                <p className="text-sm font-semibold text-gray-900">Costos y gastos</p>
                <Renglon etiqueta="Costo de lo vendido" monto={activa.c.costo} base={activa.c.ingresos} resta />
                <Renglon
                  etiqueta="Nómina"
                  nota={`${activa.empleados} ${Number(activa.empleados) === 1 ? "empleado" : "empleados"}`}
                  monto={Number(activa.nomina)}
                  base={activa.c.ingresos}
                  resta
                />
                <Renglon etiqueta="Gastos fijos" monto={Number(activa.gastos_fijos)} base={activa.c.ingresos} resta />
                <Renglon etiqueta="Gastos menores" monto={Number(activa.gastos_menores)} base={activa.c.ingresos} resta />
                <Renglon etiqueta="Mermas" monto={Number(activa.mermas)} base={activa.c.ingresos} resta />
                <div className="pt-3 border-t border-gray-100">
                  <Renglon
                    etiqueta={activa.c.utilidad >= 0 ? "Utilidad" : "Pérdida"}
                    monto={activa.c.utilidad}
                    base={activa.c.ingresos}
                    fuerte
                  />
                </div>
              </div>

              {Number(activa.consumo_dueno) > 0.009 && (
                <p className="text-xs text-gray-500 bg-white rounded-2xl border border-gray-100 p-4">
                  De su venta, {pesosExactos(Number(activa.consumo_dueno))} fueron consumos
                  del dueño. A esta unidad se le abonan con nota de crédito; en el total
                  del negocio se restan porque no son ingreso.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
