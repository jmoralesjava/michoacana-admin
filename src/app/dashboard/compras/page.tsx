"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import Guia from "@/components/dashboard/Guia";
import {
  Plus,
  Search,
  X,
  Trash2,
  Phone,
  AlertTriangle,
  CheckCircle2,
  Clock,
  TrendingUp,
  TrendingDown,
  Truck,
  Wallet,
  PackageSearch,
  Pencil,
  ReceiptText,
} from "lucide-react";

const ROSA = "#c4127a";

const pesos = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n || 0);
const numero = (n: number) => Number(Number(n || 0).toFixed(3)).toString();

function fechaLocal(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const aFecha = (f: string) => new Date(`${f}T12:00:00`);
const fechaCorta = (f: string) =>
  aFecha(f).toLocaleDateString("es-MX", { day: "numeric", month: "short" });

const TONOS = [
  "bg-pink-100 text-pink-700",
  "bg-sky-100 text-sky-700",
  "bg-amber-100 text-amber-700",
  "bg-emerald-100 text-emerald-700",
  "bg-violet-100 text-violet-700",
  "bg-orange-100 text-orange-700",
];
function tono(texto: string) {
  let h = 0;
  for (const c of texto) h = (h * 31 + c.charCodeAt(0)) % 997;
  return TONOS[h % TONOS.length];
}
const iniciales = (t: string) =>
  t
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase())
    .join("");

const VALORACION: Record<string, { label: string; clase: string }> = {
  bueno: { label: "Buen servicio", clase: "bg-emerald-50 text-emerald-700" },
  regular: { label: "Servicio regular", clase: "bg-amber-50 text-amber-700" },
  malo: { label: "Mal servicio", clase: "bg-red-50 text-red-700" },
};

const ESTADO: Record<string, { label: string; clase: string }> = {
  pagada: { label: "Pagada", clase: "bg-emerald-50 text-emerald-700" },
  abono: { label: "Con abono", clase: "bg-sky-50 text-sky-700" },
  credito: { label: "A crédito", clase: "bg-amber-50 text-amber-700" },
  vencida: { label: "Vencida", clase: "bg-red-50 text-red-700" },
};

const CAMPO =
  "h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none focus:border-gray-400";

const saldoDe = (c: any) => Number(c.total || 0) - Number(c.pagado || 0);
function estadoDe(c: any) {
  if (saldoDe(c) <= 0.009) return "pagada";
  if (c.fecha_vencimiento && c.fecha_vencimiento < fechaLocal(new Date())) return "vencida";
  return Number(c.pagado) > 0 ? "abono" : "credito";
}

function Avatar({ nombre, grande }: { nombre: string; grande?: boolean }) {
  return (
    <div
      className={`shrink-0 rounded-full flex items-center justify-center font-semibold ${tono(nombre)} ${
        grande ? "w-12 h-12 text-base" : "w-9 h-9 text-xs"
      }`}
    >
      {iniciales(nombre) || "?"}
    </div>
  );
}

function Panel({
  titulo,
  subtitulo,
  onCerrar,
  children,
  pie,
}: {
  titulo: string;
  subtitulo?: string;
  onCerrar: () => void;
  children: React.ReactNode;
  pie?: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onCerrar} />
      <div className="relative w-full max-w-2xl h-full bg-gray-50 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
        <div className="flex items-start justify-between gap-4 px-6 py-5 bg-white border-b border-gray-100">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{titulo}</h2>
            {subtitulo && <p className="text-sm text-gray-400 mt-0.5">{subtitulo}</p>}
          </div>
          <button
            onClick={onCerrar}
            className="w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500"
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">{children}</div>
        {pie && <div className="px-6 py-4 bg-white border-t border-gray-100">{pie}</div>}
      </div>
    </div>
  );
}

const PROVEEDOR_VACIO = {
  id: "",
  nombre: "",
  contacto: "",
  telefono: "",
  surte: "",
  dias_credito: "0",
  valoracion: "bueno",
  observaciones: "",
};

export default function ComprasPage() {
  const [unidades, setUnidades] = useState<any[]>([]);
  const [unidad, setUnidad] = useState("");
  const [proveedores, setProveedores] = useState<any[]>([]);
  const [compras, setCompras] = useState<any[]>([]);
  const [insumos, setInsumos] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [fallo, setFallo] = useState("");
  const [esAdmin, setEsAdmin] = useState(false);
  const [vista, setVista] = useState<"compras" | "pagar" | "proveedores">("compras");
  const [buscar, setBuscar] = useState("");
  const [filtroProveedor, setFiltroProveedor] = useState("todos");

  const [nueva, setNueva] = useState(false);
  const [detalle, setDetalle] = useState<any>(null);
  const [formProveedor, setFormProveedor] = useState<any>(null);
  const [guardando, setGuardando] = useState(false);

  const [cProveedor, setCProveedor] = useState("");
  const [cFecha, setCFecha] = useState(fechaLocal(new Date()));
  const [cReferencia, setCReferencia] = useState("");
  const [cNotas, setCNotas] = useState("");
  const [cLineas, setCLineas] = useState<any[]>([]);
  const [cBuscar, setCBuscar] = useState("");
  const [cPago, setCPago] = useState<"pagada" | "abono" | "credito">("pagada");
  const [cAbono, setCAbono] = useState("");
  const [cMetodo, setCMetodo] = useState("efectivo");
  const [cVence, setCVence] = useState("");

  const [pagoMonto, setPagoMonto] = useState("");
  const [pagoMetodo, setPagoMetodo] = useState("efectivo");
  const [pagoNota, setPagoNota] = useState("");

  useEffect(() => {
    try {
      const perfil = JSON.parse(localStorage.getItem("perfil_admin") || "null");
      setEsAdmin(perfil?.rol === "administrador");
    } catch {}
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function cargar() {
    const [u, p, c, i] = await Promise.all([
      supabase.from("sucursales").select("id, nombre, tipo").order("nombre"),
      supabase.from("proveedores").select("*").eq("activo", true).order("nombre"),
      supabase
        .from("compras")
        .select("*, compra_items(*), compra_pagos(*)")
        .order("fecha", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(500),
      supabase
        .from("insumos")
        .select("id, nombre, codigo, unidad_medida, unidad_compra, factor_conversion")
        .order("nombre"),
    ]);
    setFallo(p.error?.message || c.error?.message || "");
    const almacenes = (u.data || []).filter((x) =>
      ["almacen_general", "almacen_regional"].includes(x.tipo),
    );
    setUnidades(almacenes);
    setUnidad(
      (actual) =>
        actual ||
        almacenes.find((x) => x.tipo === "almacen_general")?.id ||
        almacenes[0]?.id ||
        "",
    );
    setProveedores(p.data || []);
    setCompras(c.data || []);
    setInsumos(i.data || []);
    setCargando(false);
    return c.data || [];
  }

  const nombreProveedor = (id: string) =>
    proveedores.find((p) => p.id === id)?.nombre || "Proveedor";
  const deUnidad = useMemo(
    () => compras.filter((c) => !unidad || c.unidad_id === unidad),
    [compras, unidad],
  );

  const hoy = new Date();
  const mesActual = fechaLocal(hoy).slice(0, 7);
  const mesPasado = fechaLocal(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)).slice(0, 7);
  const suma = (lista: any[]) => lista.reduce((s, c) => s + Number(c.total || 0), 0);
  const delMes = deUnidad.filter((c) => c.fecha.startsWith(mesActual));
  const totalMes = suma(delMes);
  const totalMesPasado = suma(deUnidad.filter((c) => c.fecha.startsWith(mesPasado)));
  const variacion =
    totalMesPasado > 0 ? ((totalMes - totalMesPasado) / totalMesPasado) * 100 : null;
  const pendientes = deUnidad.filter((c) => saldoDe(c) > 0.009);
  const porPagar = pendientes.reduce((s, c) => s + saldoDe(c), 0);
  const vencidas = pendientes.filter((c) => estadoDe(c) === "vencida");

  const semanas = useMemo(() => {
    const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7));
    return Array.from({ length: 8 }, (_, k) => {
      const inicio = new Date(lunes);
      inicio.setDate(lunes.getDate() - (7 - k) * 7);
      const fin = new Date(inicio);
      fin.setDate(inicio.getDate() + 6);
      const a = fechaLocal(inicio);
      const b = fechaLocal(fin);
      return {
        etiqueta: inicio.toLocaleDateString("es-MX", { day: "numeric", month: "short" }),
        total: suma(deUnidad.filter((c) => c.fecha >= a && c.fecha <= b)),
        actual: k === 7,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deUnidad]);
  const maxSemana = Math.max(1, ...semanas.map((s) => s.total));

  const topProveedores = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const c of delMes) mapa[c.proveedor_id] = (mapa[c.proveedor_id] || 0) + Number(c.total);
    return Object.entries(mapa)
      .map(([id, total]) => ({ id, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [delMes.length, totalMes]);

  const topInsumo = useMemo(() => {
    const mapa: Record<string, { nombre: string; total: number }> = {};
    for (const c of delMes)
      for (const it of c.compra_items || []) {
        mapa[it.insumo_id] ||= { nombre: it.nombre, total: 0 };
        mapa[it.insumo_id].total += Number(it.importe || 0);
      }
    return Object.values(mapa).sort((a, b) => b.total - a.total)[0] || null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [delMes.length, totalMes]);

  const ultimoPrecio = useMemo(() => {
    const mapa: Record<string, { precio: number; fecha: string; proveedor: string }> = {};
    for (const c of compras)
      for (const it of c.compra_items || []) {
        if (mapa[it.insumo_id]) continue;
        mapa[it.insumo_id] = {
          precio: Number(it.precio_unitario) / Number(it.factor || 1),
          fecha: c.fecha,
          proveedor: c.proveedor_id,
        };
      }
    return mapa;
  }, [compras]);

  const saldoProveedor = (id: string) =>
    compras.filter((c) => c.proveedor_id === id).reduce((s, c) => s + Math.max(0, saldoDe(c)), 0);

  const visibles = deUnidad.filter((c) => {
    if (filtroProveedor !== "todos" && c.proveedor_id !== filtroProveedor) return false;
    const t = buscar.trim().toLowerCase();
    if (!t) return true;
    return (
      nombreProveedor(c.proveedor_id).toLowerCase().includes(t) ||
      String(c.folio).includes(t) ||
      (c.referencia || "").toLowerCase().includes(t) ||
      (c.compra_items || []).some((it: any) => it.nombre.toLowerCase().includes(t))
    );
  });

  function abrirNueva(proveedorId = "") {
    setCProveedor(proveedorId);
    setCFecha(fechaLocal(new Date()));
    setCReferencia("");
    setCNotas("");
    setCLineas([]);
    setCBuscar("");
    setCPago("pagada");
    setCAbono("");
    setCMetodo("efectivo");
    setCVence("");
    setNueva(true);
  }

  const proveedorElegido = proveedores.find((p) => p.id === cProveedor);

  function elegirProveedor(id: string) {
    setCProveedor(id);
    const p = proveedores.find((x) => x.id === id);
    if (p && Number(p.dias_credito) > 0) {
      const v = aFecha(cFecha);
      v.setDate(v.getDate() + Number(p.dias_credito));
      setCVence(fechaLocal(v));
    }
  }

  function agregarLinea(insumo: any) {
    setCBuscar("");
    if (cLineas.some((l) => l.insumo_id === insumo.id)) return;
    const factor = Number(insumo.factor_conversion) > 1 ? Number(insumo.factor_conversion) : 1;
    const previo = ultimoPrecio[insumo.id];
    setCLineas((prev) => [
      ...prev,
      {
        insumo_id: insumo.id,
        nombre: insumo.nombre,
        base: insumo.unidad_medida || "pieza",
        empaque: factor > 1 ? insumo.unidad_compra || "empaque" : null,
        factorEmpaque: factor,
        porEmpaque: factor > 1,
        cantidad: "",
        precio: previo ? (previo.precio * factor).toFixed(2) : "",
      },
    ]);
  }

  function cambiarLinea(id: string, cambios: any) {
    setCLineas((prev) => prev.map((l) => (l.insumo_id === id ? { ...l, ...cambios } : l)));
  }

  const num = (v: string) => parseFloat(String(v).replace(",", ".")) || 0;
  const factorDe = (l: any) => (l.porEmpaque ? l.factorEmpaque : 1);
  const totalNueva = cLineas.reduce((s, l) => s + num(l.cantidad) * num(l.precio), 0);
  const pagoNueva =
    cPago === "pagada" ? totalNueva : cPago === "abono" ? Math.min(num(cAbono), totalNueva) : 0;

  const sugerencias = cBuscar.trim()
    ? insumos
        .filter(
          (i) =>
            (i.nombre.toLowerCase().includes(cBuscar.trim().toLowerCase()) ||
              String(i.codigo || "").includes(cBuscar.trim())) &&
            !cLineas.some((l) => l.insumo_id === i.id),
        )
        .slice(0, 6)
    : [];

  async function guardarCompra() {
    if (!unidad) return alert("No hay un almacén dado de alta para recibir la compra");
    if (!cProveedor) return alert("Elige el proveedor");
    const lineas = cLineas.filter((l) => num(l.cantidad) > 0);
    if (lineas.length === 0) return alert("Agrega al menos un insumo con cantidad");
    if (cPago === "abono" && num(cAbono) <= 0) return alert("Escribe cuánto se abonó");

    setGuardando(true);
    const { error } = await supabase.rpc("registrar_compra", {
      p_unidad: unidad,
      p_proveedor: cProveedor,
      p_fecha: cFecha,
      p_items: lineas.map((l) => ({
        insumo_id: l.insumo_id,
        nombre: l.nombre,
        unidad: l.porEmpaque ? l.empaque : l.base,
        cantidad: num(l.cantidad),
        factor: factorDe(l),
        precio: num(l.precio),
      })),
      p_pago: pagoNueva,
      p_metodo: cMetodo,
      p_vencimiento: cPago === "pagada" ? null : cVence || null,
      p_referencia: cReferencia,
      p_notas: cNotas,
    });
    setGuardando(false);
    if (error) return alert(`No se pudo guardar: ${error.message}`);
    setNueva(false);
    cargar();
  }

  function abrirDetalle(c: any) {
    setDetalle(c);
    setPagoMonto(saldoDe(c) > 0.009 ? saldoDe(c).toFixed(2) : "");
    setPagoMetodo("efectivo");
    setPagoNota("");
  }

  async function registrarPago() {
    if (num(pagoMonto) <= 0) return alert("Escribe el monto del pago");
    setGuardando(true);
    const { error } = await supabase.rpc("registrar_pago_compra", {
      p_compra: detalle.id,
      p_monto: num(pagoMonto),
      p_metodo: pagoMetodo,
      p_nota: pagoNota,
    });
    setGuardando(false);
    if (error) return alert(`No se pudo registrar: ${error.message}`);
    const lista = await cargar();
    const fresca = lista.find((c: any) => c.id === detalle.id);
    if (fresca) abrirDetalle(fresca);
  }

  async function guardarProveedor() {
    const f = formProveedor;
    if (!f.nombre.trim()) return alert("Escribe el nombre del proveedor");
    const fila = {
      nombre: f.nombre.trim(),
      contacto: f.contacto.trim() || null,
      telefono: f.telefono.trim() || null,
      surte: f.surte.trim() || null,
      dias_credito: parseInt(f.dias_credito) || 0,
      valoracion: f.valoracion,
      observaciones: f.observaciones.trim() || null,
    };
    setGuardando(true);
    const { data, error } = f.id
      ? await supabase.from("proveedores").update(fila).eq("id", f.id).select("id")
      : await supabase.from("proveedores").insert(fila).select("id");
    setGuardando(false);
    if (error || !data || data.length === 0)
      return alert(
        `No se pudo guardar: ${error?.message || "la base no aplicó el cambio (permisos)"}`,
      );
    setFormProveedor(null);
    cargar();
  }

  const chip = (id: typeof vista, texto: string, cuenta?: number) => (
    <button
      onClick={() => setVista(id)}
      className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
        vista === id
          ? "bg-gray-900 text-white"
          : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
      }`}
    >
      {texto}
      {cuenta ? (
        <span
          className={`ml-2 text-xs px-1.5 py-0.5 rounded-full ${vista === id ? "bg-white/20" : "bg-gray-100"}`}
        >
          {cuenta}
        </span>
      ) : null}
    </button>
  );

  return (
    <div>
      <div
        className="rounded-3xl p-6 sm:p-8 mb-6 text-white relative overflow-hidden"
        style={{ background: `linear-gradient(120deg, ${ROSA} 0%, #7a0b4c 100%)` }}
      >
        <div className="absolute -right-10 -top-16 w-64 h-64 rounded-full bg-white/10" />
        <div className="absolute right-24 -bottom-24 w-56 h-56 rounded-full bg-white/5" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-white/70">Almacén general</p>
            <h1 className="text-3xl font-semibold mt-1">Compras</h1>
            <p className="text-sm text-white/80 mt-2 max-w-md">
              Lo que se compra a proveedores entra al inventario y fija el costo
              de cada insumo.
            </p>
            <div className="mt-3">
              <Guia tema="compras" claro />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {unidades.length > 1 && (
              <select
                className="h-11 rounded-xl bg-white/15 border border-white/25 px-3 text-sm text-white outline-none [&>option]:text-gray-900"
                value={unidad}
                onChange={(e) => setUnidad(e.target.value)}
              >
                {unidades.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </select>
            )}
            {esAdmin && (
              <button
                onClick={() => abrirNueva()}
                className="h-11 px-5 rounded-xl bg-white text-sm font-semibold flex items-center gap-2 hover:bg-white/90"
                style={{ color: ROSA }}
              >
                <Plus size={17} /> Nueva compra
              </button>
            )}
          </div>
        </div>
      </div>

      {fallo && <p className="text-sm text-red-600 mb-4">No se pudo cargar: {fallo}</p>}
      {!cargando && unidades.length === 0 && (
        <p className="text-sm text-amber-700 bg-amber-50 rounded-xl p-4 mb-4">
          No hay ninguna unidad de tipo almacén. Dala de alta en Sucursales para
          poder registrar compras.
        </p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-gray-100 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-400">Comprado este mes</p>
            <ReceiptText size={16} className="text-gray-300" />
          </div>
          <p className="text-2xl font-semibold text-gray-900 mt-2">{pesos(totalMes)}</p>
          {variacion !== null && (
            <p
              className={`text-xs mt-1 flex items-center gap-1 ${variacion > 0 ? "text-amber-600" : "text-emerald-600"}`}
            >
              {variacion > 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
              {Math.abs(variacion).toFixed(0)}% contra el mes pasado
            </p>
          )}
        </div>
        <div
          className={`rounded-2xl border p-5 ${vencidas.length ? "bg-red-50 border-red-100" : "bg-white border-gray-100"}`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-400">Por pagar a proveedores</p>
            <Wallet size={16} className="text-gray-300" />
          </div>
          <p
            className={`text-2xl font-semibold mt-2 ${vencidas.length ? "text-red-700" : "text-gray-900"}`}
          >
            {pesos(porPagar)}
          </p>
          <p className={`text-xs mt-1 ${vencidas.length ? "text-red-600" : "text-gray-400"}`}>
            {vencidas.length
              ? `${vencidas.length} ${vencidas.length === 1 ? "compra vencida" : "compras vencidas"}`
              : `${pendientes.length} compras con saldo`}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-400">Proveedores</p>
            <Truck size={16} className="text-gray-300" />
          </div>
          <p className="text-2xl font-semibold text-gray-900 mt-2">{proveedores.length}</p>
          <p className="text-xs text-gray-400 mt-1">
            {proveedores.filter((p) => p.valoracion !== "bueno").length} con observación de
            servicio
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-400">Lo que más se compró</p>
            <PackageSearch size={16} className="text-gray-300" />
          </div>
          <p className="text-lg font-semibold text-gray-900 mt-2 truncate">
            {topInsumo?.nombre || "Sin compras"}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {topInsumo ? `${pesos(topInsumo.total)} este mes` : "Este mes"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 p-5">
          <p className="text-sm font-semibold text-gray-900">Compras por semana</p>
          <p className="text-xs text-gray-400 mb-4">Últimas 8 semanas</p>
          <div className="flex items-end gap-2 sm:gap-3 h-40">
            {semanas.map((s, k) => (
              <div key={k} className="flex-1 h-full flex flex-col items-center justify-end gap-1.5">
                <span className="text-[10px] text-gray-400">
                  {s.total > 0 ? `$${Math.round(s.total / 100) / 10}k` : ""}
                </span>
                <div
                  title={pesos(s.total)}
                  className="w-full rounded-t-lg transition-all"
                  style={{
                    height: `${Math.max(3, (s.total / maxSemana) * 100)}%`,
                    background: s.actual ? ROSA : "#f3c6de",
                  }}
                />
                <span className="text-[10px] text-gray-400 whitespace-nowrap">{s.etiqueta}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-5">
          <p className="text-sm font-semibold text-gray-900">A quién se le compró más</p>
          <p className="text-xs text-gray-400 mb-4">Este mes</p>
          {topProveedores.length === 0 ? (
            <p className="text-sm text-gray-400">Aún no hay compras este mes.</p>
          ) : (
            <div className="space-y-3">
              {topProveedores.map((t) => (
                <div key={t.id}>
                  <div className="flex justify-between text-sm gap-3">
                    <span className="text-gray-700 truncate">{nombreProveedor(t.id)}</span>
                    <span className="font-medium text-gray-900 shrink-0">{pesos(t.total)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-100 mt-1 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${(t.total / topProveedores[0].total) * 100}%`,
                        background: ROSA,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 mb-4 overflow-x-auto">
        {chip("compras", "Compras")}
        {chip("pagar", "Por pagar", pendientes.length)}
        {chip("proveedores", "Proveedores")}
      </div>

      {vista === "compras" && (
        <>
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-3 text-gray-400" />
              <input
                className={`${CAMPO} pl-9`}
                placeholder="Buscar por proveedor, folio, factura o insumo"
                value={buscar}
                onChange={(e) => setBuscar(e.target.value)}
              />
            </div>
            <select
              className={`${CAMPO} sm:w-60`}
              value={filtroProveedor}
              onChange={(e) => setFiltroProveedor(e.target.value)}
            >
              <option value="todos">Todos los proveedores</option>
              {proveedores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-100">
            {visibles.map((c) => {
              const e = ESTADO[estadoDe(c)];
              const items = c.compra_items || [];
              return (
                <button
                  key={c.id}
                  onClick={() => abrirDetalle(c)}
                  className="w-full flex items-center gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-gray-50"
                >
                  <Avatar nombre={nombreProveedor(c.proveedor_id)} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {nombreProveedor(c.proveedor_id)}
                    </p>
                    <p className="text-xs text-gray-400 truncate">
                      C-{c.folio} · {fechaCorta(c.fecha)} ·{" "}
                      {items
                        .slice(0, 3)
                        .map((it: any) => it.nombre)
                        .join(", ")}
                      {items.length > 3 ? ` y ${items.length - 3} más` : ""}
                    </p>
                  </div>
                  <span
                    className={`hidden sm:inline text-xs px-2.5 py-1 rounded-full font-medium ${e.clase}`}
                  >
                    {e.label}
                  </span>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-gray-900">{pesos(Number(c.total))}</p>
                    {saldoDe(c) > 0.009 && (
                      <p className="text-xs text-amber-600">Debe {pesos(saldoDe(c))}</p>
                    )}
                  </div>
                </button>
              );
            })}
            {visibles.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-10">
                {cargando ? "Cargando..." : "No hay compras que mostrar."}
              </p>
            )}
          </div>
        </>
      )}

      {vista === "pagar" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {proveedores
            .map((p) => ({
              p,
              lista: pendientes.filter((c) => c.proveedor_id === p.id),
            }))
            .filter((g) => g.lista.length > 0)
            .sort(
              (a, b) =>
                b.lista.reduce((s, c) => s + saldoDe(c), 0) -
                a.lista.reduce((s, c) => s + saldoDe(c), 0),
            )
            .map(({ p, lista }) => (
              <div key={p.id} className="bg-white rounded-2xl border border-gray-100 p-5">
                <div className="flex items-center gap-3 mb-4">
                  <Avatar nombre={p.nombre} grande />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{p.nombre}</p>
                    <p className="text-xs text-gray-400">
                      {lista.length} {lista.length === 1 ? "compra" : "compras"} con saldo
                    </p>
                  </div>
                  <p className="text-xl font-semibold text-gray-900">
                    {pesos(lista.reduce((s, c) => s + saldoDe(c), 0))}
                  </p>
                </div>
                <div className="space-y-2">
                  {lista.map((c) => {
                    const vencida = estadoDe(c) === "vencida";
                    return (
                      <button
                        key={c.id}
                        onClick={() => abrirDetalle(c)}
                        className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left ${
                          vencida ? "bg-red-50" : "bg-gray-50 hover:bg-gray-100"
                        }`}
                      >
                        {vencida ? (
                          <AlertTriangle size={16} className="text-red-500 shrink-0" />
                        ) : (
                          <Clock size={16} className="text-gray-400 shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-900">
                            C-{c.folio} · {fechaCorta(c.fecha)}
                          </p>
                          <p className={`text-xs ${vencida ? "text-red-600" : "text-gray-400"}`}>
                            {c.fecha_vencimiento
                              ? `${vencida ? "Venció" : "Vence"} el ${fechaCorta(c.fecha_vencimiento)}`
                              : "Sin fecha de pago"}
                          </p>
                        </div>
                        <p className="text-sm font-semibold text-gray-900">{pesos(saldoDe(c))}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          {pendientes.length === 0 && (
            <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 py-12 text-center">
              <CheckCircle2 size={28} className="mx-auto text-emerald-500 mb-2" />
              <p className="text-sm text-gray-500">No se le debe nada a ningún proveedor.</p>
            </div>
          )}
        </div>
      )}

      {vista === "proveedores" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {esAdmin && (
            <button
              onClick={() => setFormProveedor({ ...PROVEEDOR_VACIO })}
              className="rounded-2xl border-2 border-dashed border-gray-200 min-h-40 flex flex-col items-center justify-center gap-2 text-gray-400 hover:border-gray-300 hover:text-gray-600"
            >
              <Plus size={22} />
              <span className="text-sm font-medium">Nuevo proveedor</span>
            </button>
          )}
          {proveedores.map((p) => {
            const v = VALORACION[p.valoracion] || VALORACION.bueno;
            const ultima = compras.find((c) => c.proveedor_id === p.id);
            const debe = saldoProveedor(p.id);
            return (
              <div key={p.id} className="bg-white rounded-2xl border border-gray-100 p-5 flex flex-col">
                <div className="flex items-start gap-3">
                  <Avatar nombre={p.nombre} grande />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{p.nombre}</p>
                    <p className="text-xs text-gray-400 truncate">{p.surte || "Sin giro"}</p>
                    <span
                      className={`inline-block mt-1.5 text-[11px] px-2 py-0.5 rounded-full font-medium ${v.clase}`}
                    >
                      {v.label}
                    </span>
                  </div>
                  {esAdmin && (
                    <button
                      title="Editar"
                      onClick={() =>
                        setFormProveedor({
                          id: p.id,
                          nombre: p.nombre,
                          contacto: p.contacto || "",
                          telefono: p.telefono || "",
                          surte: p.surte || "",
                          dias_credito: String(p.dias_credito || 0),
                          valoracion: p.valoracion,
                          observaciones: p.observaciones || "",
                        })
                      }
                      className="text-gray-300 hover:text-gray-600 p-1"
                    >
                      <Pencil size={15} />
                    </button>
                  )}
                </div>
                {p.observaciones && (
                  <p
                    className={`text-xs rounded-xl p-3 mt-3 ${
                      p.valoracion === "bueno"
                        ? "bg-gray-50 text-gray-600"
                        : p.valoracion === "malo"
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {p.observaciones}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2 mt-3 text-center">
                  <div className="bg-gray-50 rounded-xl py-2">
                    <p className="text-[11px] text-gray-400">Se le debe</p>
                    <p
                      className={`text-sm font-semibold ${debe > 0.009 ? "text-amber-700" : "text-gray-900"}`}
                    >
                      {pesos(debe)}
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-xl py-2">
                    <p className="text-[11px] text-gray-400">Última compra</p>
                    <p className="text-sm font-semibold text-gray-900">
                      {ultima ? fechaCorta(ultima.fecha) : "Nunca"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100 text-xs text-gray-500">
                  <span className="flex items-center gap-1.5 truncate">
                    <Phone size={13} />
                    {p.telefono || "Sin teléfono"}
                    {p.contacto ? ` · ${p.contacto}` : ""}
                  </span>
                  {esAdmin && (
                    <button
                      onClick={() => abrirNueva(p.id)}
                      className="font-semibold shrink-0"
                      style={{ color: ROSA }}
                    >
                      Comprarle
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {proveedores.length === 0 && !esAdmin && (
            <p className="text-sm text-gray-400">Aún no hay proveedores.</p>
          )}
        </div>
      )}

      {nueva && (
        <Panel
          titulo="Nueva compra"
          subtitulo={`Entra al inventario de ${unidades.find((u) => u.id === unidad)?.nombre || "almacén"}`}
          onCerrar={() => !guardando && setNueva(false)}
          pie={
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <p className="text-xs text-gray-400">Total de la compra</p>
                <p className="text-2xl font-semibold text-gray-900">{pesos(totalNueva)}</p>
                {cPago !== "pagada" && totalNueva > 0 && (
                  <p className="text-xs text-amber-600">
                    Queda a deber {pesos(totalNueva - pagoNueva)}
                  </p>
                )}
              </div>
              <button
                onClick={guardarCompra}
                disabled={guardando}
                className="h-12 px-6 rounded-xl text-white text-sm font-semibold disabled:opacity-50"
                style={{ background: ROSA }}
              >
                {guardando ? "Guardando..." : "Registrar compra"}
              </button>
            </div>
          }
        >
          <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
            <p className="text-sm font-semibold text-gray-900">Proveedor</p>
            <select
              className={CAMPO}
              value={cProveedor}
              onChange={(e) => elegirProveedor(e.target.value)}
            >
              <option value="">Elige un proveedor</option>
              {proveedores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
            {proveedorElegido && (
              <div
                className={`rounded-xl p-3 flex gap-3 ${
                  proveedorElegido.valoracion === "malo"
                    ? "bg-red-50"
                    : proveedorElegido.valoracion === "regular"
                      ? "bg-amber-50"
                      : "bg-emerald-50"
                }`}
              >
                {proveedorElegido.valoracion === "bueno" ? (
                  <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle
                    size={18}
                    className={`shrink-0 mt-0.5 ${proveedorElegido.valoracion === "malo" ? "text-red-600" : "text-amber-600"}`}
                  />
                )}
                <div className="text-sm">
                  <p className="font-medium text-gray-900">
                    {VALORACION[proveedorElegido.valoracion]?.label}
                    {saldoProveedor(proveedorElegido.id) > 0.009
                      ? ` · se le deben ${pesos(saldoProveedor(proveedorElegido.id))}`
                      : ""}
                  </p>
                  <p className="text-gray-600 mt-0.5">
                    {proveedorElegido.observaciones || "Sin observaciones registradas."}
                  </p>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-gray-400">Fecha</span>
                <input
                  type="date"
                  className={CAMPO}
                  value={cFecha}
                  onChange={(e) => setCFecha(e.target.value)}
                />
              </label>
              <label className="block">
                <span className="text-xs text-gray-400">Factura o nota (opcional)</span>
                <input
                  className={CAMPO}
                  value={cReferencia}
                  onChange={(e) => setCReferencia(e.target.value)}
                  maxLength={40}
                />
              </label>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-4">
            <p className="text-sm font-semibold text-gray-900 mb-3">Insumos</p>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3 text-gray-400" />
              <input
                className={`${CAMPO} pl-9`}
                placeholder="Escribe el nombre o el código del insumo"
                value={cBuscar}
                onChange={(e) => setCBuscar(e.target.value)}
              />
              {sugerencias.length > 0 && (
                <div className="absolute z-10 left-0 right-0 mt-1 bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
                  {sugerencias.map((i) => (
                    <button
                      key={i.id}
                      onClick={() => agregarLinea(i)}
                      className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-gray-50"
                    >
                      <span className="text-sm text-gray-900">{i.nombre}</span>
                      <span className="text-xs text-gray-400">
                        {ultimoPrecio[i.id]
                          ? `último ${pesos(ultimoPrecio[i.id].precio)} por ${i.unidad_medida}`
                          : "primera compra"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-3 space-y-3">
              {cLineas.map((l) => {
                const previo = ultimoPrecio[l.insumo_id];
                const porBase = num(l.precio) / factorDe(l);
                const cambio =
                  previo && previo.precio > 0 && num(l.precio) > 0
                    ? ((porBase - previo.precio) / previo.precio) * 100
                    : null;
                return (
                  <div key={l.insumo_id} className="rounded-xl bg-gray-50 p-3">
                    <div className="flex items-center gap-2">
                      <p className="flex-1 text-sm font-medium text-gray-900 truncate">
                        {l.nombre}
                      </p>
                      {l.empaque && (
                        <div className="flex rounded-lg bg-white border border-gray-200 p-0.5 text-xs">
                          {[true, false].map((modo) => (
                            <button
                              key={String(modo)}
                              onClick={() => {
                                if (modo === l.porEmpaque) return;
                                const f = l.factorEmpaque;
                                cambiarLinea(l.insumo_id, {
                                  porEmpaque: modo,
                                  precio: num(l.precio)
                                    ? (modo ? num(l.precio) * f : num(l.precio) / f).toFixed(2)
                                    : "",
                                });
                              }}
                              className={`px-2 py-1 rounded-md ${
                                l.porEmpaque === modo ? "bg-gray-900 text-white" : "text-gray-500"
                              }`}
                            >
                              {modo ? l.empaque : l.base}
                            </button>
                          ))}
                        </div>
                      )}
                      <button
                        onClick={() =>
                          setCLineas((prev) => prev.filter((x) => x.insumo_id !== l.insumo_id))
                        }
                        className="text-gray-300 hover:text-red-500 p-1"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2 mt-2">
                      <label className="block">
                        <span className="text-[11px] text-gray-400">
                          Cantidad ({l.porEmpaque ? l.empaque : l.base})
                        </span>
                        <input
                          className={CAMPO}
                          inputMode="decimal"
                          value={l.cantidad}
                          onChange={(e) =>
                            cambiarLinea(l.insumo_id, {
                              cantidad: e.target.value.replace(/[^0-9.,]/g, ""),
                            })
                          }
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-gray-400">Precio unitario</span>
                        <input
                          className={CAMPO}
                          inputMode="decimal"
                          value={l.precio}
                          onChange={(e) =>
                            cambiarLinea(l.insumo_id, {
                              precio: e.target.value.replace(/[^0-9.,]/g, ""),
                            })
                          }
                        />
                      </label>
                      <div>
                        <span className="text-[11px] text-gray-400">Importe</span>
                        <p className="h-10 flex items-center text-sm font-semibold text-gray-900">
                          {pesos(num(l.cantidad) * num(l.precio))}
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1.5">
                      {l.porEmpaque && num(l.cantidad) > 0
                        ? `Entran ${numero(num(l.cantidad) * l.factorEmpaque)} ${l.base}. `
                        : ""}
                      {previo ? (
                        <>
                          Última vez {pesos(previo.precio)} por {l.base} con{" "}
                          {nombreProveedor(previo.proveedor)}
                          {cambio !== null && Math.abs(cambio) >= 1 && (
                            <span
                              className={`ml-1 font-medium ${cambio > 0 ? "text-red-600" : "text-emerald-600"}`}
                            >
                              {cambio > 0 ? "subió" : "bajó"} {Math.abs(cambio).toFixed(0)}%
                            </span>
                          )}
                        </>
                      ) : (
                        "Primera compra registrada de este insumo."
                      )}
                    </p>
                  </div>
                );
              })}
              {cLineas.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">
                  Busca arriba los insumos que llegaron en esta compra.
                </p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
            <p className="text-sm font-semibold text-gray-900">Pago</p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["pagada", "Se pagó completa"],
                  ["abono", "Se dio un abono"],
                  ["credito", "Queda a crédito"],
                ] as const
              ).map(([id, texto]) => (
                <button
                  key={id}
                  onClick={() => setCPago(id)}
                  className={`rounded-xl py-2.5 text-xs sm:text-sm font-medium border ${
                    cPago === id
                      ? "bg-gray-900 text-white border-gray-900"
                      : "bg-white text-gray-600 border-gray-200"
                  }`}
                >
                  {texto}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              {cPago === "abono" && (
                <label className="block">
                  <span className="text-xs text-gray-400">Abono</span>
                  <input
                    className={CAMPO}
                    inputMode="decimal"
                    value={cAbono}
                    onChange={(e) => setCAbono(e.target.value.replace(/[^0-9.,]/g, ""))}
                  />
                </label>
              )}
              {cPago !== "credito" && (
                <label className="block">
                  <span className="text-xs text-gray-400">Forma de pago</span>
                  <select
                    className={CAMPO}
                    value={cMetodo}
                    onChange={(e) => setCMetodo(e.target.value)}
                  >
                    <option value="efectivo">Efectivo</option>
                    <option value="transferencia">Transferencia</option>
                    <option value="tarjeta">Tarjeta</option>
                  </select>
                </label>
              )}
              {cPago !== "pagada" && (
                <label className="block">
                  <span className="text-xs text-gray-400">Fecha límite de pago</span>
                  <input
                    type="date"
                    className={CAMPO}
                    value={cVence}
                    onChange={(e) => setCVence(e.target.value)}
                  />
                </label>
              )}
            </div>
            <label className="block">
              <span className="text-xs text-gray-400">Notas (opcional)</span>
              <input
                className={CAMPO}
                value={cNotas}
                onChange={(e) => setCNotas(e.target.value)}
                maxLength={200}
              />
            </label>
          </div>
        </Panel>
      )}

      {detalle && (
        <Panel
          titulo={`Compra C-${detalle.folio}`}
          subtitulo={`${nombreProveedor(detalle.proveedor_id)} · ${aFecha(detalle.fecha).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })}`}
          onCerrar={() => !guardando && setDetalle(null)}
        >
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white rounded-2xl border border-gray-100 p-4">
              <p className="text-xs text-gray-400">Total</p>
              <p className="text-lg font-semibold text-gray-900">{pesos(Number(detalle.total))}</p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 p-4">
              <p className="text-xs text-gray-400">Pagado</p>
              <p className="text-lg font-semibold text-emerald-700">
                {pesos(Number(detalle.pagado))}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 p-4">
              <p className="text-xs text-gray-400">Saldo</p>
              <p
                className={`text-lg font-semibold ${saldoDe(detalle) > 0.009 ? "text-amber-700" : "text-gray-900"}`}
              >
                {pesos(Math.max(0, saldoDe(detalle)))}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`px-2.5 py-1 rounded-full font-medium ${ESTADO[estadoDe(detalle)].clase}`}
            >
              {ESTADO[estadoDe(detalle)].label}
            </span>
            {detalle.referencia && (
              <span className="text-gray-500">Factura o nota: {detalle.referencia}</span>
            )}
            {detalle.fecha_vencimiento && saldoDe(detalle) > 0.009 && (
              <span className="text-gray-500">
                Fecha límite: {fechaCorta(detalle.fecha_vencimiento)}
              </span>
            )}
          </div>
          {detalle.notas && <p className="text-sm text-gray-600">{detalle.notas}</p>}

          <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-100">
            {(detalle.compra_items || []).map((it: any) => (
              <div key={it.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{it.nombre}</p>
                  <p className="text-xs text-gray-400">
                    {numero(it.cantidad)} {it.unidad} a {pesos(Number(it.precio_unitario))}
                  </p>
                </div>
                <p className="text-sm font-semibold text-gray-900">{pesos(Number(it.importe))}</p>
              </div>
            ))}
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-900 mb-2">Pagos</p>
            <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-100">
              {(detalle.compra_pagos || []).map((g: any) => (
                <div key={g.id} className="flex items-center gap-3 px-4 py-3">
                  <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900 capitalize">{g.metodo}</p>
                    <p className="text-xs text-gray-400 truncate">
                      {new Date(g.created_at).toLocaleDateString("es-MX", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                      {g.nota ? ` · ${g.nota}` : ""}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-gray-900">{pesos(Number(g.monto))}</p>
                </div>
              ))}
              {(detalle.compra_pagos || []).length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">Aún no hay pagos.</p>
              )}
            </div>
          </div>

          {esAdmin && saldoDe(detalle) > 0.009 && (
            <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
              <p className="text-sm font-semibold text-gray-900">Registrar pago</p>
              <div className="grid grid-cols-2 gap-3">
                <input
                  className={CAMPO}
                  inputMode="decimal"
                  placeholder="Monto"
                  value={pagoMonto}
                  onChange={(e) => setPagoMonto(e.target.value.replace(/[^0-9.,]/g, ""))}
                />
                <select
                  className={CAMPO}
                  value={pagoMetodo}
                  onChange={(e) => setPagoMetodo(e.target.value)}
                >
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia</option>
                  <option value="tarjeta">Tarjeta</option>
                </select>
              </div>
              <input
                className={CAMPO}
                placeholder="Nota (opcional)"
                value={pagoNota}
                onChange={(e) => setPagoNota(e.target.value)}
                maxLength={120}
              />
              <button
                onClick={registrarPago}
                disabled={guardando}
                className="w-full h-11 rounded-xl text-white text-sm font-semibold disabled:opacity-50"
                style={{ background: ROSA }}
              >
                {guardando ? "Guardando..." : "Registrar pago"}
              </button>
            </div>
          )}
        </Panel>
      )}

      {formProveedor && (
        <Panel
          titulo={formProveedor.id ? "Editar proveedor" : "Nuevo proveedor"}
          onCerrar={() => !guardando && setFormProveedor(null)}
          pie={
            <button
              onClick={guardarProveedor}
              disabled={guardando}
              className="w-full h-12 rounded-xl text-white text-sm font-semibold disabled:opacity-50"
              style={{ background: ROSA }}
            >
              {guardando ? "Guardando..." : "Guardar proveedor"}
            </button>
          }
        >
          <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
            <label className="block">
              <span className="text-xs text-gray-400">Nombre</span>
              <input
                className={CAMPO}
                value={formProveedor.nombre}
                onChange={(e) => setFormProveedor({ ...formProveedor, nombre: e.target.value })}
                maxLength={80}
              />
            </label>
            <label className="block">
              <span className="text-xs text-gray-400">Qué surte</span>
              <input
                className={CAMPO}
                placeholder="Por ejemplo lácteos, fruta, desechables"
                value={formProveedor.surte}
                onChange={(e) => setFormProveedor({ ...formProveedor, surte: e.target.value })}
                maxLength={80}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-gray-400">Persona de contacto</span>
                <input
                  className={CAMPO}
                  value={formProveedor.contacto}
                  onChange={(e) =>
                    setFormProveedor({ ...formProveedor, contacto: e.target.value })
                  }
                  maxLength={60}
                />
              </label>
              <label className="block">
                <span className="text-xs text-gray-400">Teléfono</span>
                <input
                  className={CAMPO}
                  inputMode="tel"
                  value={formProveedor.telefono}
                  onChange={(e) =>
                    setFormProveedor({ ...formProveedor, telefono: e.target.value })
                  }
                  maxLength={20}
                />
              </label>
            </div>
            <label className="block">
              <span className="text-xs text-gray-400">Días de crédito que da</span>
              <input
                className={CAMPO}
                inputMode="numeric"
                value={formProveedor.dias_credito}
                onChange={(e) =>
                  setFormProveedor({
                    ...formProveedor,
                    dias_credito: e.target.value.replace(/\D/g, ""),
                  })
                }
              />
            </label>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
            <p className="text-sm font-semibold text-gray-900">Cómo ha sido su servicio</p>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(VALORACION).map(([id, v]) => (
                <button
                  key={id}
                  onClick={() => setFormProveedor({ ...formProveedor, valoracion: id })}
                  className={`rounded-xl py-2.5 text-xs sm:text-sm font-medium border ${
                    formProveedor.valoracion === id
                      ? `${v.clase} border-current`
                      : "bg-white text-gray-500 border-gray-200"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <label className="block">
              <span className="text-xs text-gray-400">
                Observaciones para quien haga la próxima compra
              </span>
              <textarea
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-gray-400 resize-none"
                rows={4}
                placeholder="Por ejemplo: entrega tarde los lunes, revisar caducidad al recibir"
                value={formProveedor.observaciones}
                onChange={(e) =>
                  setFormProveedor({ ...formProveedor, observaciones: e.target.value })
                }
                maxLength={400}
              />
            </label>
          </div>
        </Panel>
      )}
    </div>
  );
}
