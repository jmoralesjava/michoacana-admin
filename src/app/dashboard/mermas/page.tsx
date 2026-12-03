"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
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
const numero = (n: number) => Number(Number(n || 0).toFixed(3)).toString();

const SEL =
  "h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900";

function fechaLocal(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function MermasPage() {
  const [unidades, setUnidades] = useState<any[]>([]);
  const [unidad, setUnidad] = useState("todas");
  const [desde, setDesde] = useState(fechaLocal(new Date(new Date().setDate(1))));
  const [hasta, setHasta] = useState(fechaLocal(new Date()));
  const [mermas, setMermas] = useState<any[]>([]);
  const [devoluciones, setDevoluciones] = useState<any[]>([]);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState(true);
  const [fallo, setFallo] = useState("");

  useEffect(() => {
    supabase
      .from("sucursales")
      .select("id, nombre")
      .order("nombre")
      .then(({ data }) => setUnidades(data || []));
  }, []);

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unidad, desde, hasta]);

  async function cargar() {
    setCargando(true);
    const inicio = new Date(`${desde}T00:00:00`).toISOString();
    const fin = new Date(`${hasta}T23:59:59.999`).toISOString();

    let qm = supabase
      .from("movimientos_inventario")
      .select("*")
      .eq("tipo", "merma")
      .gte("created_at", inicio)
      .lte("created_at", fin)
      .order("created_at", { ascending: false })
      .limit(500);
    let qd = supabase
      .from("devoluciones")
      .select("*, devolucion_items(*)")
      .gte("created_at", inicio)
      .lte("created_at", fin)
      .order("created_at", { ascending: false })
      .limit(300);
    if (unidad !== "todas") {
      qm = qm.eq("unidad_id", unidad);
      qd = qd.or(`unidad_id.eq.${unidad},proveedor_id.eq.${unidad}`);
    }

    const [m, d] = await Promise.all([qm, qd]);
    setFallo(m.error?.message || d.error?.message || "");
    const filas = m.data || [];

    const idsP = [...new Set(filas.map((x) => x.producto_id).filter(Boolean))];
    const idsV = [...new Set(filas.map((x) => x.variante_id).filter(Boolean))];
    const idsI = [...new Set(filas.map((x) => x.insumo_id).filter(Boolean))];
    const [p, v, i] = await Promise.all([
      idsP.length
        ? supabase.from("productos").select("id, nombre").in("id", idsP)
        : Promise.resolve({ data: [] as any[] }),
      idsV.length
        ? supabase.from("producto_variantes").select("id, nombre").in("id", idsV)
        : Promise.resolve({ data: [] as any[] }),
      idsI.length
        ? supabase.from("insumos").select("id, nombre").in("id", idsI)
        : Promise.resolve({ data: [] as any[] }),
    ]);
    const mapa: Record<string, string> = {};
    for (const x of [...(p.data || []), ...(v.data || []), ...(i.data || [])]) {
      mapa[x.id] = x.nombre;
    }

    setNombres(mapa);
    setMermas(filas);
    setDevoluciones(d.data || []);
    setCargando(false);
  }

  const nombreUnidad = (id: string) =>
    unidades.find((u) => u.id === id)?.nombre || "—";
  const articulo = (m: any) =>
    m.insumo_id
      ? nombres[m.insumo_id] || "Insumo"
      : `${nombres[m.producto_id] || "Producto"}${m.variante_id && nombres[m.variante_id] ? ` (${nombres[m.variante_id]})` : ""}`;
  const costo = (m: any) => Math.abs(Number(m.cantidad)) * Number(m.costo_unitario || 0);
  const totalMerma = mermas.reduce((s, m) => s + costo(m), 0);

  const porUnidad = unidades
    .map((u) => ({
      id: u.id,
      nombre: u.nombre,
      total: mermas.filter((m) => m.unidad_id === u.id).reduce((s, m) => s + costo(m), 0),
    }))
    .filter((r) => r.total > 0.009)
    .sort((a, b) => b.total - a.total);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">
          Mermas y devoluciones
        </h1>
        <p className="text-sm text-gray-400 mt-1">
          Producto que se dio de baja y lo que las unidades regresaron a su
          proveedor
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3 mb-5">
        <select
          className={`${SEL} w-full sm:w-64`}
          value={unidad}
          onChange={(e) => setUnidad(e.target.value)}
        >
          <option value="todas">Todas las unidades</option>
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <p className="text-xs text-gray-400">Merma en el período</p>
          <p className="text-2xl font-semibold text-gray-900 mt-1">
            {pesos(totalMerma)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5 sm:col-span-2">
          <p className="text-xs text-gray-400 mb-2">Quién la absorbió</p>
          {porUnidad.length === 0 ? (
            <p className="text-sm text-gray-400">Sin mermas en el período.</p>
          ) : (
            <div className="space-y-1">
              {porUnidad.map((r) => (
                <div key={r.id} className="flex justify-between text-sm">
                  <span className="text-gray-700">{r.nombre}</span>
                  <span className="font-medium text-gray-900">{pesos(r.total)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <h2 className="text-base font-semibold text-gray-900 mb-3">Mermas</h2>
      <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto mb-8">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Unidad</TableHead>
              <TableHead>Artículo</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead className="text-right">Cantidad</TableHead>
              <TableHead className="text-right">Costo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mermas.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="text-sm text-gray-500">
                  {new Date(m.created_at).toLocaleDateString("es-MX")}
                </TableCell>
                <TableCell className="text-gray-900">
                  {nombreUnidad(m.unidad_id)}
                </TableCell>
                <TableCell className="text-gray-900">{articulo(m)}</TableCell>
                <TableCell className="text-sm text-gray-500">
                  {m.nota || "—"}
                  {m.referencia_tipo === "devolucion" ? " · de una devolución" : ""}
                </TableCell>
                <TableCell className="text-right text-gray-700">
                  {numero(Math.abs(Number(m.cantidad)))}
                </TableCell>
                <TableCell className="text-right font-medium text-gray-900">
                  {pesos(costo(m))}
                </TableCell>
              </TableRow>
            ))}
            {mermas.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-gray-400 py-8">
                  {cargando ? "Cargando..." : "No hay mermas en este período."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <h2 className="text-base font-semibold text-gray-900 mb-3">Devoluciones</h2>
      <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Folio</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead>Regresa</TableHead>
              <TableHead>Recibe</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead className="text-right">Al inventario</TableHead>
              <TableHead className="text-right">Merma</TableHead>
              <TableHead className="text-right">Crédito</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {devoluciones.map((d) => {
              const items = d.devolucion_items || [];
              const suma = (campo: string) =>
                items.reduce((s: number, x: any) => s + Number(x[campo] || 0), 0);
              return (
                <TableRow key={d.id}>
                  <TableCell className="text-sm text-gray-500">D-{d.folio}</TableCell>
                  <TableCell className="text-sm text-gray-500">
                    {new Date(d.created_at).toLocaleDateString("es-MX")}
                  </TableCell>
                  <TableCell className="text-gray-900">
                    {nombreUnidad(d.unidad_id)}
                  </TableCell>
                  <TableCell className="text-gray-900">
                    {nombreUnidad(d.proveedor_id)}
                  </TableCell>
                  <TableCell className="text-sm text-gray-500">
                    {d.origen === "diferencia_entrega"
                      ? "Faltante en entrega"
                      : d.motivo || "—"}
                  </TableCell>
                  <TableCell className="text-right text-gray-700">
                    {d.estado === "resuelta" ? numero(suma("cantidad_reintegro")) : "—"}
                  </TableCell>
                  <TableCell className="text-right text-gray-700">
                    {d.estado === "resuelta" ? numero(suma("cantidad_merma")) : "—"}
                  </TableCell>
                  <TableCell className="text-right font-medium text-gray-900">
                    {d.estado === "resuelta"
                      ? pesos(Number(d.total_credito))
                      : pesos(
                          items.reduce(
                            (s: number, x: any) =>
                              s + Number(x.cantidad) * Number(x.precio_unitario || 0),
                            0,
                          ),
                        )}
                  </TableCell>
                  <TableCell>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        d.estado === "resuelta"
                          ? "bg-green-50 text-green-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {d.estado === "resuelta" ? "Recibida" : "Por recibir"}
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
            {devoluciones.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-gray-400 py-8">
                  {cargando ? "Cargando..." : "No hay devoluciones en este período."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
