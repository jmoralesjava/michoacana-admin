"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DollarSign, TrendingUp, CreditCard, Smartphone, Users } from "lucide-react";
import ActivosAhora from "@/components/dashboard/ActivosAhora";

function fechaLocal(d: Date) {
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

export default function CortesPage() {
  const [cortes, setCortes] = useState<any[]>([]);
  const [sucursales, setSucursales] = useState<any[]>([]);
  const [sucursalFiltro, setSucursalFiltro] = useState("todas");
  const [desde, setDesde] = useState(fechaLocal(new Date(new Date().setDate(1))));
  const [hasta, setHasta] = useState(fechaLocal(new Date()));
  const [loading, setLoading] = useState(false);
  const [fallo, setFallo] = useState("");
  const [corteActivo, setCorteActivo] = useState<any>(null);
  const [productividad, setProductividad] = useState<any[]>([]);
  const [cargandoProd, setCargandoProd] = useState(false);
  const [resultado, setResultado] = useState<any>(null);

  useEffect(() => {
    if (!corteActivo) {
      setProductividad([]);
      setResultado(null);
      return;
    }
    cargarProductividad(corteActivo);
    cargarResultado(corteActivo);
  }, [corteActivo]);

  async function cargarResultado(corte: any) {
    setResultado(null);
    const dia = new Date(corte.cerrado_at);
    const inicio = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate());
    const fin = new Date(inicio.getTime() + 86400000);
    const diasMes = new Date(dia.getFullYear(), dia.getMonth() + 1, 0).getDate();

    const [ordenes, gastos, jornadas, vendidos] = await Promise.all([
      supabase
        .from("ordenes")
        .select("total, total_con_descuento")
        .eq("sucursal_id", corte.sucursal_id)
        .eq("estado", "cerrada")
        .gte("cerrada_at", inicio.toISOString())
        .lt("cerrada_at", fin.toISOString()),
      supabase
        .from("gastos_fijos")
        .select("concepto, monto_mensual")
        .eq("sucursal_id", corte.sucursal_id)
        .eq("activo", true)
        .order("concepto"),
      supabase
        .from("jornadas")
        .select(
          "perfil_id, inicio_at, fin_at, perfiles(nombre_completo, apellido, rol, foto_url, salario_diario, hora_entrada, hora_salida)",
        )
        .eq("sucursal_id", corte.sucursal_id)
        .gte("inicio_at", inicio.toISOString())
        .lt("inicio_at", fin.toISOString()),
      supabase
        .from("orden_items")
        .select("cantidad, costo_unitario, ordenes!inner(sucursal_id, estado, cerrada_at)")
        .eq("ordenes.sucursal_id", corte.sucursal_id)
        .eq("ordenes.estado", "cerrada")
        .gte("ordenes.cerrada_at", inicio.toISOString())
        .lt("ordenes.cerrada_at", fin.toISOString()),
    ]);
    const costoVendido = (vendidos.data || []).reduce(
      (s, x: any) => s + Number(x.cantidad || 0) * Number(x.costo_unitario || 0),
      0,
    );

    const ventas = (ordenes.data || []).reduce(
      (s, o) => s + (Number(o.total_con_descuento ?? o.total) || 0),
      0,
    );
    const fijos = (gastos.data || []).map((g) => ({
      concepto: g.concepto,
      diario: Number(g.monto_mensual || 0) / diasMes,
    }));

    const aMinutos = (hora: string) => {
      const [h, m] = hora.split(":").map(Number);
      return h * 60 + (m || 0);
    };
    const tope = Math.min(Date.now(), fin.getTime());
    const empleados = new Set<string>();
    const personal: any[] = [];
    let nomina = 0;
    for (const j of (jornadas.data || []) as any[]) {
      const perfil = Array.isArray(j.perfiles) ? j.perfiles[0] : j.perfiles;
      let minutosJornada = 480;
      if (perfil?.hora_entrada && perfil?.hora_salida) {
        const d = aMinutos(perfil.hora_salida) - aMinutos(perfil.hora_entrada);
        if (d > 0) minutosJornada = d;
      }
      const termino = j.fin_at ? new Date(j.fin_at).getTime() : tope;
      const trabajados = Math.max(
        0,
        (termino - new Date(j.inicio_at).getTime()) / 60000,
      );
      nomina +=
        (Number(perfil?.salario_diario) || 0) *
        Math.min(1, trabajados / minutosJornada);
      if (!empleados.has(j.perfil_id)) {
        personal.push({
          id: j.perfil_id,
          nombre: `${perfil?.nombre_completo || "Empleado"} ${perfil?.apellido || ""}`.trim(),
          rol: perfil?.rol || "",
          foto: perfil?.foto_url || null,
          entrada: j.inicio_at,
          salida: j.fin_at,
        });
      }
      empleados.add(j.perfil_id);
    }

    setResultado({
      fecha: inicio,
      diasMes,
      ventas,
      fijos,
      totalFijos: fijos.reduce((s, g) => s + g.diario, 0),
      nomina,
      costoVendido,
      empleados: empleados.size,
      personal,
      sinTabla: !!gastos.error,
    });
  }

  async function cargarProductividad(corte: any) {
    setCargandoProd(true);
    const { data } = await supabase
      .from("ordenes")
      .select("vendedor_id, total, total_con_descuento")
      .eq("sucursal_id", corte.sucursal_id)
      .eq("estado", "cerrada")
      .gte("cerrada_at", corte.abierto_at)
      .lte("cerrada_at", corte.cerrado_at);

    const porVendedor: Record<string, { ventas: number; ordenes: number }> = {};
    for (const o of data || []) {
      const id = o.vendedor_id || "sin";
      porVendedor[id] ||= { ventas: 0, ordenes: 0 };
      porVendedor[id].ventas += Number(o.total_con_descuento ?? o.total) || 0;
      porVendedor[id].ordenes += 1;
    }

    const ids = Object.keys(porVendedor).filter((id) => id !== "sin");
    const { data: nombres } = ids.length
      ? await supabase.from("perfiles").select("id, nombre_completo").in("id", ids)
      : { data: [] as any[] };

    setProductividad(
      Object.entries(porVendedor)
        .map(([id, v]) => ({
          id,
          nombre:
            (nombres || []).find((n: any) => n.id === id)?.nombre_completo ||
            "Sin vendedor",
          ventas: v.ventas,
          ordenes: v.ordenes,
          promedio: v.ordenes ? v.ventas / v.ordenes : 0,
        }))
        .sort((a, b) => b.ventas - a.ventas),
    );
    setCargandoProd(false);
  }
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    cargarSucursales();
    cargarCortes();
  }, []);

  async function cargarSucursales() {
    const { data } = await supabase
      .from("sucursales")
      .select("id, nombre")
      .eq("activa", true);
    if (data) setSucursales(data);
  }

  async function cargarCortes() {
    setLoading(true);
    setFallo("");

    const inicio = new Date(`${desde}T00:00:00`);
    const fin = new Date(`${hasta}T23:59:59.999`);

    let query = supabase
      .from("turnos")
      .select("*")
      .eq("estado", "cerrado")
      .gte("cerrado_at", inicio.toISOString())
      .lte("cerrado_at", fin.toISOString())
      .order("cerrado_at", { ascending: false });

    if (sucursalFiltro !== "todas") {
      query = query.eq("sucursal_id", sucursalFiltro);
    }

    const { data, error } = await query;
    if (error) {
      setFallo(error.message);
      setCortes([]);
      setLoading(false);
      return;
    }

    const filas = data || [];
    const idsPerfil = [...new Set(filas.map((c) => c.vendedor_id).filter(Boolean))];
    const idsSucursal = [...new Set(filas.map((c) => c.sucursal_id).filter(Boolean))];

    const [perfiles, sucs] = await Promise.all([
      idsPerfil.length
        ? supabase.from("perfiles").select("id, nombre_completo, apellido").in("id", idsPerfil)
        : Promise.resolve({ data: [] as any[] }),
      idsSucursal.length
        ? supabase.from("sucursales").select("id, nombre").in("id", idsSucursal)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    setCortes(
      filas.map((c) => ({
        ...c,
        perfiles: (perfiles.data || []).find((p: any) => p.id === c.vendedor_id) || null,
        sucursales: (sucs.data || []).find((x: any) => x.id === c.sucursal_id) || null,
      })),
    );
    setLoading(false);
  }

  const totalEfectivo = cortes.reduce(
    (s, c) => s + Number(c.efectivo_contado || 0),
    0,
  );
  const totalVentas = cortes.reduce(
    (s, c) => s + Number(c.total_ventas || 0),
    0,
  );
  const totalDiferencia = cortes.reduce(
    (s, c) => s + Number(c.diferencia || 0),
    0,
  );

  function abrirDetalle(corte: any) {
    setCorteActivo(corte);
    setDialogOpen(true);
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gray-900">Cortes de caja</h1>
        <p className="text-sm text-gray-400 mt-1">
          Historial de cierres por sucursal
        </p>
      </div>

      {/* FILTROS */}
      <div className="flex items-end gap-3 mb-6 flex-wrap">
        <div className="space-y-1.5">
          <p className="text-xs text-gray-400">Sucursal</p>
          <Select value={sucursalFiltro} onValueChange={setSucursalFiltro}>
            <SelectTrigger className="w-44 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas</SelectItem>
              {sucursales.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <p className="text-xs text-gray-400">Desde</p>
          <Input
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="w-36 h-9 text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs text-gray-400">Hasta</p>
          <Input
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="w-36 h-9 text-sm"
          />
        </div>
        <Button size="sm" onClick={cargarCortes} disabled={loading}>
          {loading ? "Buscando..." : "Buscar"}
        </Button>
      </div>

      {/* MÉTRICAS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <Card className="border-gray-100 shadow-none">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-gray-400">Total efectivo contado</p>
              <div className="w-7 h-7 bg-green-50 rounded-lg flex items-center justify-center">
                <DollarSign size={14} className="text-green-600" />
              </div>
            </div>
            <p className="text-xl font-semibold text-gray-900">
              ${totalEfectivo.toFixed(2)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-gray-100 shadow-none">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-gray-400">Total ventas registradas</p>
              <div className="w-7 h-7 bg-blue-50 rounded-lg flex items-center justify-center">
                <TrendingUp size={14} className="text-blue-600" />
              </div>
            </div>
            <p className="text-xl font-semibold text-gray-900">
              ${totalVentas.toFixed(2)}
            </p>
          </CardContent>
        </Card>
        <Card
          className={`shadow-none border ${totalDiferencia < 0 ? "border-red-200" : "border-gray-100"}`}
        >
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-gray-400">Diferencia total</p>
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center ${totalDiferencia < 0 ? "bg-red-50" : "bg-gray-50"}`}
              >
                <DollarSign
                  size={14}
                  className={
                    totalDiferencia < 0 ? "text-red-600" : "text-gray-400"
                  }
                />
              </div>
            </div>
            <p
              className={`text-xl font-semibold ${totalDiferencia < 0 ? "text-red-600" : totalDiferencia > 0 ? "text-green-600" : "text-gray-900"}`}
            >
              {totalDiferencia >= 0 ? "+" : ""}${totalDiferencia.toFixed(2)}
            </p>
          </CardContent>
        </Card>
        <ActivosAhora sucursalId={sucursalFiltro} />
      </div>

      {/* TABLA */}
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Sucursal</TableHead>
              <TableHead>Cajero</TableHead>
              <TableHead className="text-right">Fondo inicial</TableHead>
              <TableHead className="text-right">Ventas</TableHead>
              <TableHead className="text-right">Efectivo contado</TableHead>
              <TableHead className="text-right">Diferencia</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-8 text-gray-400 text-sm"
                >
                  Cargando...
                </TableCell>
              </TableRow>
            ) : cortes.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-8 text-gray-400 text-sm"
                >
                  {fallo
                    ? `No se pudieron cargar los cortes: ${fallo}`
                    : "No hay cortes en este período"}
                </TableCell>
              </TableRow>
            ) : (
              cortes.map((c) => {
                const diferencia = Number(c.diferencia || 0);
                return (
                  <TableRow key={c.id}>
                    <TableCell className="text-sm text-gray-500">
                      {new Date(c.cerrado_at).toLocaleDateString("es-MX", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </TableCell>
                    <TableCell className="font-medium text-gray-900">
                      {(c.sucursales as any)?.nombre}
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {(c.perfiles as any)?.nombre_completo}{" "}
                      {(c.perfiles as any)?.apellido}
                    </TableCell>
                    <TableCell className="text-right text-sm text-gray-500">
                      ${Number(c.fondo_inicial || 0).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right text-sm font-medium text-gray-900">
                      ${Number(c.total_ventas || 0).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right text-sm text-gray-900">
                      ${Number(c.efectivo_contado || 0).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      <span
                        className={`text-sm font-medium ${diferencia < 0 ? "text-red-600" : diferencia > 0 ? "text-green-600" : "text-gray-400"}`}
                      >
                        {diferencia >= 0 ? "+" : ""}${diferencia.toFixed(2)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <button
                        onClick={() => abrirDetalle(c)}
                        className="text-xs text-blue-500 hover:underline"
                      >
                        Ver detalle
                      </button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* MODAL DETALLE */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[92vh] overflow-y-auto p-6">
          <DialogHeader>
            <DialogTitle>Detalle del corte</DialogTitle>
          </DialogHeader>
          {corteActivo && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 pr-8">
                <span className="text-sm font-semibold text-gray-900 bg-gray-100 rounded-full px-3 py-1">
                  {corteActivo.sucursales?.nombre}
                </span>
                <span className="text-sm text-gray-600 bg-gray-100 rounded-full px-3 py-1">
                  Cajero: {corteActivo.perfiles?.nombre_completo}
                </span>
                <span className="text-sm text-gray-600 bg-gray-100 rounded-full px-3 py-1">
                  {new Date(corteActivo.cerrado_at).toLocaleString("es-MX", {
                    day: "numeric",
                    month: "long",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                <div className="space-y-5">
              <div className="rounded-2xl bg-gray-50 p-5 space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Fondo inicial</span>
                  <span>
                    ${Number(corteActivo.fondo_inicial || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="flex items-center gap-1.5 text-gray-500">
                    <DollarSign size={13} /> Efectivo
                  </span>
                  <span>
                    ${Number(corteActivo.ventas_efectivo || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="flex items-center gap-1.5 text-gray-500">
                    <CreditCard size={13} /> Tarjeta
                  </span>
                  <span>
                    ${Number(corteActivo.ventas_tarjeta || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="flex items-center gap-1.5 text-gray-500">
                    <Smartphone size={13} /> Transferencia
                  </span>
                  <span>
                    ${Number(corteActivo.ventas_transferencia || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-medium border-t border-gray-100 pt-3">
                  <span>Total ventas</span>
                  <span>
                    ${Number(corteActivo.total_ventas || 0).toFixed(2)}
                  </span>
                </div>
                {Number(corteActivo.salidas_efectivo || 0) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">
                      Nómina, gastos y recolecciones
                    </span>
                    <span>
                      −${Number(corteActivo.salidas_efectivo).toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Efectivo esperado en caja</span>
                  <span>
                    $
                    {(
                      Number(corteActivo.fondo_inicial || 0) +
                      Number(corteActivo.ventas_efectivo || 0) -
                      Number(corteActivo.salidas_efectivo || 0)
                    ).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Efectivo contado</span>
                  <span>
                    ${Number(corteActivo.efectivo_contado || 0).toFixed(2)}
                  </span>
                </div>
                <div
                  className={`flex justify-between text-sm font-semibold ${Number(corteActivo.diferencia) < 0 ? "text-red-600" : "text-green-600"}`}
                >
                  <span>Diferencia</span>
                  <span>
                    {Number(corteActivo.diferencia) >= 0 ? "+" : ""}$
                    {Number(corteActivo.diferencia || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-gray-100 p-5">
                <p className="text-sm font-semibold text-gray-900">
                  Productividad por vendedor
                </p>
                <p className="text-xs text-gray-400 mb-3">
                  Ventas cobradas en la sucursal durante este turno
                </p>
                {cargandoProd ? (
                  <p className="text-sm text-gray-400">Calculando...</p>
                ) : productividad.length === 0 ? (
                  <p className="text-sm text-gray-400">
                    No hubo ventas en este turno.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {productividad.map((v, i) => {
                      const maximo = productividad[0].ventas || 1;
                      return (
                        <div key={v.id}>
                          <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="font-medium text-gray-900 truncate">
                              {i + 1}. {v.nombre}
                            </span>
                            <span className="font-semibold text-gray-900 shrink-0">
                              ${v.ventas.toFixed(2)}
                            </span>
                          </div>
                          <div className="mt-1 h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${i === 0 ? "bg-green-500" : "bg-gray-400"}`}
                              style={{ width: `${Math.max(3, (v.ventas / maximo) * 100)}%` }}
                            />
                          </div>
                          <p className="mt-1 text-xs text-gray-500">
                            {v.ordenes} ventas, ticket promedio ${v.promedio.toFixed(2)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
                </div>
                <div className="space-y-5">
              <div
                className="rounded-2xl p-5 text-white relative overflow-hidden"
                style={{ background: "linear-gradient(120deg, #c4127a 0%, #7a0b4c 100%)" }}
              >
                <div className="absolute -right-8 -top-10 w-36 h-36 rounded-full bg-white/10" />
                <div className="relative flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
                    <Users size={22} />
                  </div>
                  <div className="flex-1">
                    <p className="text-3xl font-semibold leading-none">
                      {resultado ? resultado.empleados : "..."}
                    </p>
                    <p className="text-xs text-white/80 mt-1">
                      {resultado?.empleados === 1
                        ? "persona trabajó ese día"
                        : "personas trabajaron ese día"}
                    </p>
                  </div>
                  <div className="flex -space-x-2">
                    {(resultado?.personal || []).slice(0, 5).map((p: any) => (
                      <img
                        key={p.id}
                        src={p.foto || "/logo_michoacana.jpg"}
                        alt={p.nombre}
                        title={p.nombre}
                        className="w-9 h-9 rounded-full object-cover bg-white ring-2 ring-white/60"
                      />
                    ))}
                  </div>
                </div>
                {(resultado?.personal || []).length > 0 && (
                  <div className="relative flex flex-wrap gap-1.5 mt-4">
                    {resultado.personal.map((p: any) => (
                      <span
                        key={p.id}
                        className="text-[11px] bg-white/15 rounded-full px-2.5 py-1"
                      >
                        {p.nombre} ·{" "}
                        {new Date(p.entrada).toLocaleTimeString("es-MX", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {p.salida
                          ? ` a ${new Date(p.salida).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`
                          : " sin salida"}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-gray-100 p-5">
                <p className="text-sm font-semibold text-gray-900">
                  Resultado del día
                </p>
                {!resultado ? (
                  <p className="text-sm text-gray-400 mt-2">Calculando...</p>
                ) : (
                  (() => {
                    const costos =
                      resultado.totalFijos + resultado.nomina + resultado.costoVendido;
                    const neto = resultado.ventas - costos;
                    const gana = neto >= 0;
                    const pct = (n: number) =>
                      resultado.ventas > 0
                        ? `${((n / resultado.ventas) * 100).toFixed(0)}% de la venta`
                        : "sin ventas";
                    return (
                      <>
                        <p className="text-xs text-gray-400 mb-3">
                          Toda la sucursal el{" "}
                          {resultado.fecha.toLocaleDateString("es-MX", {
                            day: "numeric",
                            month: "long",
                          })}
                          , sumando todos sus cortes
                        </p>
                        <div
                          className={`rounded-xl p-4 mb-3 ${gana ? "bg-green-50" : "bg-red-50"}`}
                        >
                          <p
                            className={`text-xs font-medium ${gana ? "text-green-700" : "text-red-700"}`}
                          >
                            {gana ? "Ganando" : "Perdiendo"}
                          </p>
                          <p
                            className={`text-2xl font-semibold ${gana ? "text-green-700" : "text-red-700"}`}
                          >
                            {gana ? "+" : "−"}${Math.abs(neto).toFixed(2)}
                          </p>
                          <p className="text-xs text-gray-600 mt-1">
                            {gana
                              ? "La venta cubrió el costo del producto, los gastos fijos y la nómina."
                              : `Faltaron $${Math.abs(neto).toFixed(2)} para cubrir el costo del producto, los gastos fijos y la nómina.`}
                          </p>
                        </div>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-gray-500">Venta del día</span>
                            <span className="font-medium">
                              ${resultado.ventas.toFixed(2)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-500">
                              Costo de lo vendido
                              <span className="block text-xs text-gray-400">
                                {resultado.costoVendido > 0
                                  ? pct(resultado.costoVendido)
                                  : "aún sin costos registrados"}
                              </span>
                            </span>
                            <span>−${resultado.costoVendido.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-500">
                              Gastos fijos del día
                              <span className="block text-xs text-gray-400">
                                {pct(resultado.totalFijos)}
                              </span>
                            </span>
                            <span>−${resultado.totalFijos.toFixed(2)}</span>
                          </div>
                          {resultado.fijos.map((g: any) => (
                            <div
                              key={g.concepto}
                              className="flex justify-between text-xs text-gray-400 pl-3"
                            >
                              <span>{g.concepto}</span>
                              <span>${g.diario.toFixed(2)}</span>
                            </div>
                          ))}
                          {resultado.fijos.length === 0 && (
                            <p className="text-xs text-amber-600 pl-3">
                              {resultado.sinTabla
                                ? "No se pudieron leer los gastos fijos."
                                : "Esta sucursal no tiene gastos fijos registrados."}
                            </p>
                          )}
                          <div className="flex justify-between">
                            <span className="text-gray-500">
                              Nómina del día
                              <span className="block text-xs text-gray-400">
                                {resultado.empleados}{" "}
                                {resultado.empleados === 1
                                  ? "empleado laboró"
                                  : "empleados laboraron"}
                                , {pct(resultado.nomina)}
                              </span>
                            </span>
                            <span>−${resultado.nomina.toFixed(2)}</span>
                          </div>
                        </div>
                        <p className="text-xs text-gray-400 mt-3">
                          Cada gasto mensual se divide entre los{" "}
                          {resultado.diasMes} días del mes. El costo de lo vendido
                          es lo que la sucursal pagó por ese producto más los
                          insumos de servicio.
                        </p>
                      </>
                    );
                  })()
                )}
              </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
