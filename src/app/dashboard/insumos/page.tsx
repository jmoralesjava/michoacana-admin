"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, AlertTriangle, FlaskConical } from "lucide-react";
import RecetaInsumo from "@/components/dashboard/RecetaInsumo";
import Guia from "@/components/dashboard/Guia";
import Paginador from "@/components/dashboard/Paginador";

const UNIDADES = [
  "pieza",
  "kg",
  "g",
  "litro",
  "ml",
  "caja",
  "paquete",
  "contenedor",
  "rollo",
];

export default function InsumosPage() {
  const [insumos, setInsumos] = useState<any[]>([]);
  const [inventario, setInventario] = useState<any[]>([]);
  const [sucursales, setSucursales] = useState<any[]>([]);
  const [dialogInsumo, setDialogInsumo] = useState(false);
  const [insumoReceta, setInsumoReceta] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [buscar, setBuscar] = useState("");
  const [familia, setFamilia] = useState("todas");
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(25);
  const [buscarInv, setBuscarInv] = useState("");
  const [unidadInv, setUnidadInv] = useState("todas");
  const [soloBajos, setSoloBajos] = useState(false);
  const [paginaInv, setPaginaInv] = useState(1);
  const [porPaginaInv, setPorPaginaInv] = useState(25);
  const [form, setForm] = useState({
    codigo: "",
    familia: "",
    nombre: "",
    unidad_medida: "pieza",
    unidad_compra: "pieza",
    factor_conversion: "1",
    precio_venta: "",
    se_vende: false,
    stock_minimo: "0",
  });

  useEffect(() => {
    cargarTodo();
  }, []);

  async function cargarTodo() {
    const [ins, sucs] = await Promise.all([
      supabase.from("insumos").select("*").order("nombre"),
      supabase.from("sucursales").select("id, nombre").eq("activa", true),
    ]);
    if (ins.data) setInsumos(ins.data);
    if (sucs.data) setSucursales(sucs.data);

    const filas: any[] = [];
    for (let desde = 0; ; desde += 1000) {
      const { data } = await supabase
        .from("inventario_insumos")
        .select(
          "*, insumos(codigo, nombre, unidad_medida, stock_minimo), sucursales(nombre)",
        )
        .order("id")
        .range(desde, desde + 999);
      if (!data || data.length === 0) break;
      filas.push(...data);
      if (data.length < 1000) break;
    }
    filas.sort(
      (a, b) =>
        String(a.insumos?.nombre || "").localeCompare(
          String(b.insumos?.nombre || ""),
        ) ||
        String(a.sucursales?.nombre || "").localeCompare(
          String(b.sucursales?.nombre || ""),
        ),
    );
    setInventario(filas);
  }

  async function crearInsumo() {
    if (!form.nombre) return;
    setLoading(true);
    const { data: insumo } = await supabase
      .from("insumos")
      .insert({
        codigo: form.codigo.trim() || null,
        familia: form.familia.trim() || null,
        nombre: form.nombre,
        unidad_medida: form.unidad_medida,
        unidad_compra: form.unidad_compra,
        factor_conversion: parseFloat(form.factor_conversion) || 1,
        precio_venta: form.precio_venta ? parseFloat(form.precio_venta) : null,
        se_vende: form.se_vende,
        stock_minimo: parseFloat(form.stock_minimo) || 0,
      })
      .select()
      .single();

    if (insumo) {
      for (const sucursal of sucursales) {
        await supabase
          .from("inventario_insumos")
          .insert({
            sucursal_id: sucursal.id,
            insumo_id: insumo.id,
            cantidad_actual: 0,
          });
      }
    }
    setLoading(false);
    setDialogInsumo(false);
    setForm({
      codigo: "",
      familia: "",
      nombre: "",
      unidad_medida: "pieza",
      unidad_compra: "pieza",
      factor_conversion: "1",
    precio_venta: "",
    se_vende: false,
      stock_minimo: "0",
    });
    cargarTodo();
  }

  async function actualizarInsumo(id: string, campos: any) {
    const { data, error } = await supabase
      .from("insumos")
      .update(campos)
      .eq("id", id)
      .select("id");
    if (error || !data || data.length === 0) {
      alert(
        `No se pudo guardar: ${error?.message || "la base no aplicó el cambio (permisos)"}`,
      );
    }
    cargarTodo();
  }

  async function eliminarInsumo(id: string) {
    if (
      !confirm("¿Eliminar este insumo? Se eliminará de todas las sucursales.")
    )
      return;
    await supabase.from("insumos").delete().eq("id", id);
    cargarTodo();
  }

  async function actualizarStock(inventarioId: string, cantidad: string) {
    await supabase
      .from("inventario_insumos")
      .update({
        cantidad_actual: parseFloat(cantidad) || 0,
        updated_at: new Date().toISOString(),
      })
      .eq("id", inventarioId);
  }

  const esBajo = (i: any) =>
    Number(i.insumos?.stock_minimo) > 0 &&
    Number(i.cantidad_actual) <= Number(i.insumos?.stock_minimo);
  const insumosConAlerta = inventario.filter(esBajo);

  const familias = [
    ...new Set(insumos.map((i) => i.familia).filter(Boolean)),
  ].sort() as string[];
  const texto = buscar.trim().toLowerCase();
  const visibles = insumos.filter(
    (i) =>
      (familia === "todas" || i.familia === familia) &&
      (!texto ||
        i.nombre.toLowerCase().includes(texto) ||
        String(i.codigo || "").toLowerCase().includes(texto)),
  );
  const paginaVisibles = visibles.slice(
    (Math.min(pagina, Math.max(1, Math.ceil(visibles.length / porPagina))) - 1) *
      porPagina,
    Math.min(pagina, Math.max(1, Math.ceil(visibles.length / porPagina))) *
      porPagina,
  );

  const textoInv = buscarInv.trim().toLowerCase();
  const inventarioVisible = inventario.filter(
    (i) =>
      (unidadInv === "todas" || i.sucursal_id === unidadInv) &&
      (!soloBajos || esBajo(i)) &&
      (!textoInv ||
        String(i.insumos?.nombre || "").toLowerCase().includes(textoInv) ||
        String(i.insumos?.codigo || "").toLowerCase().includes(textoInv)),
  );
  const paginasInv = Math.max(
    1,
    Math.ceil(inventarioVisible.length / porPaginaInv),
  );
  const paginaInventario = inventarioVisible.slice(
    (Math.min(paginaInv, paginasInv) - 1) * porPaginaInv,
    Math.min(paginaInv, paginasInv) * porPaginaInv,
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Insumos</h1>
          <p className="text-sm text-gray-400 mt-1">
            {insumos.length} insumos registrados
            {insumosConAlerta.length > 0 && (
              <span className="ml-2 text-red-500 font-medium">
                · {insumosConAlerta.length} con stock bajo
              </span>
            )}
          </p>
          <div className="mt-2">
            <Guia tema="granel" />
          </div>
        </div>
        <Dialog open={dialogInsumo} onOpenChange={setDialogInsumo}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus size={16} />
              Nuevo insumo
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Nuevo insumo</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Código</Label>
                  <Input
                    value={form.codigo}
                    onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                    placeholder="201006"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Familia</Label>
                  <Input
                    list="familias-insumo"
                    value={form.familia}
                    onChange={(e) => setForm({ ...form, familia: e.target.value })}
                    placeholder="Chocolates y polvos"
                  />
                  <datalist id="familias-insumo">
                    {familias.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Nombre *</Label>
                <Input
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  placeholder="Paleta de mango (producción)"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Unidad de consumo *</Label>
                  <Select
                    value={form.unidad_medida}
                    onValueChange={(v) =>
                      setForm({ ...form, unidad_medida: v })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {UNIDADES.map((u) => (
                        <SelectItem key={u} value={u}>
                          {u}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Unidad de compra</Label>
                  <Select
                    value={form.unidad_compra}
                    onValueChange={(v) =>
                      setForm({ ...form, unidad_compra: v })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {UNIDADES.map((u) => (
                        <SelectItem key={u} value={u}>
                          {u}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Precio de venta</Label>
                  <Input
                    type="number"
                    value={form.precio_venta}
                    onChange={(e) =>
                      setForm({ ...form, precio_venta: e.target.value })
                    }
                    placeholder="Por unidad de consumo"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>¿Se vende?</Label>
                  <div className="flex items-center gap-2 h-10">
                    <input
                      type="checkbox"
                      id="se_vende"
                      checked={form.se_vende}
                      onChange={(e) =>
                        setForm({ ...form, se_vende: e.target.checked })
                      }
                      className="w-4 h-4"
                    />
                    <label htmlFor="se_vende" className="text-sm text-gray-600">
                      Fábrica y almacenes pueden venderlo
                    </label>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Factor de conversión</Label>
                  <Input
                    type="number"
                    value={form.factor_conversion}
                    onChange={(e) =>
                      setForm({ ...form, factor_conversion: e.target.value })
                    }
                    placeholder="24"
                  />
                  <p className="text-xs text-gray-400">
                    Unidades por unidad de compra
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>Stock mínimo</Label>
                  <Input
                    type="number"
                    value={form.stock_minimo}
                    onChange={(e) =>
                      setForm({ ...form, stock_minimo: e.target.value })
                    }
                    placeholder="50"
                  />
                </div>
              </div>
              <Button
                className="w-full"
                onClick={crearInsumo}
                disabled={loading}
              >
                {loading ? "Guardando..." : "Crear insumo"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="catalogo">
        <TabsList className="mb-6">
          <TabsTrigger value="catalogo">Catálogo de insumos</TabsTrigger>
          <TabsTrigger value="inventario">
            Inventario por sucursal
            {insumosConAlerta.length > 0 && (
              <span className="ml-2 bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5">
                {insumosConAlerta.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* CATÁLOGO */}
        <TabsContent value="catalogo">
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <Input
              className="sm:flex-1"
              placeholder="Buscar por nombre o código"
              value={buscar}
              onChange={(e) => {
                setBuscar(e.target.value);
                setPagina(1);
              }}
            />
            <select
              className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 sm:w-72"
              value={familia}
              onChange={(e) => {
                setFamilia(e.target.value);
                setPagina(1);
              }}
            >
              <option value="todas">Todas las familias</option>
              {familias.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <p className="text-sm text-gray-400 self-center whitespace-nowrap">
              {visibles.length} de {insumos.length}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="hidden md:block [&_[data-slot=table-container]]:max-h-[62vh] [&_[data-slot=table-container]]:overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-white shadow-[0_1px_0_#f3f4f6]">
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Unidad consumo</TableHead>
                    <TableHead>Unidad compra</TableHead>
                    <TableHead>Factor</TableHead>
                    <TableHead>Stock mínimo</TableHead>
                    <TableHead>Precio venta</TableHead>
                    <TableHead>Se vende</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginaVisibles.map((i) => (
                    <TableRow key={i.id}>
                      <TableCell className="font-medium text-gray-900">
                        {i.nombre}
                        {(i.codigo || i.familia) && (
                          <span className="block text-xs font-normal text-gray-400">
                            {[i.codigo, i.familia].filter(Boolean).join(" · ")}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {i.unidad_medida}
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {i.unidad_compra || "—"}
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {i.factor_conversion || 1}
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {i.stock_minimo} {i.unidad_medida}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          className="h-8 w-24"
                          defaultValue={i.precio_venta ?? ""}
                          placeholder="—"
                          onBlur={(e) => {
                            const valor = e.target.value
                              ? parseFloat(e.target.value)
                              : null;
                            if (valor !== (i.precio_venta ?? null)) {
                              actualizarInsumo(i.id, { precio_venta: valor });
                            }
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <input
                          type="checkbox"
                          className="w-4 h-4"
                          checked={!!i.se_vende}
                          onChange={(e) =>
                            actualizarInsumo(i.id, { se_vende: e.target.checked })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => setInsumoReceta(i)}
                            title="Receta de producción a granel"
                            className={
                              Number(i.lote_rinde) > 0
                                ? "text-pink-600 hover:text-pink-800"
                                : "text-gray-300 hover:text-gray-600"
                            }
                          >
                            <FlaskConical size={15} />
                          </button>
                          <button
                            onClick={() => eliminarInsumo(i.id)}
                            className="text-gray-300 hover:text-red-500"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="md:hidden divide-y divide-gray-50 max-h-[62vh] overflow-y-auto">
              {paginaVisibles.map((i) => (
                <div
                  key={i.id}
                  className="p-4 flex items-start justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {i.nombre}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Consumo: {i.unidad_medida} · Compra:{" "}
                      {i.unidad_compra || "—"}
                    </p>
                    <p className="text-xs text-gray-400">
                      Factor: {i.factor_conversion || 1} · Mín: {i.stock_minimo}{" "}
                      {i.unidad_medida}
                    </p>
                  </div>
                  <button
                    onClick={() => eliminarInsumo(i.id)}
                    className="text-gray-300 hover:text-red-500 mt-1"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            {visibles.length === 0 && (
              <p className="p-8 text-center text-sm text-gray-400">
                Ningún insumo coincide con la búsqueda.
              </p>
            )}
            <Paginador
              total={visibles.length}
              pagina={pagina}
              porPagina={porPagina}
              onPagina={setPagina}
              onPorPagina={(n) => {
                setPorPagina(n);
                setPagina(1);
              }}
            />
          </div>
        </TabsContent>

        {/* INVENTARIO POR SUCURSAL */}
        <TabsContent value="inventario">
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <Input
              className="sm:flex-1"
              placeholder="Buscar por nombre o código"
              value={buscarInv}
              onChange={(e) => {
                setBuscarInv(e.target.value);
                setPaginaInv(1);
              }}
            />
            <select
              className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 sm:w-64"
              value={unidadInv}
              onChange={(e) => {
                setUnidadInv(e.target.value);
                setPaginaInv(1);
              }}
            >
              <option value="todas">Todas las unidades</option>
              {sucursales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-sm text-gray-600 whitespace-nowrap">
              <input
                type="checkbox"
                checked={soloBajos}
                onChange={(e) => {
                  setSoloBajos(e.target.checked);
                  setPaginaInv(1);
                }}
              />
              Solo stock bajo
            </label>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="hidden md:block [&_[data-slot=table-container]]:max-h-[62vh] [&_[data-slot=table-container]]:overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-white shadow-[0_1px_0_#f3f4f6]">
                  <TableRow>
                    <TableHead>Insumo</TableHead>
                    <TableHead>Sucursal</TableHead>
                    <TableHead>Stock mínimo</TableHead>
                    <TableHead>Cantidad actual</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginaInventario.map((inv) => {
                    const insumo = inv.insumos as any;
                    const sucursal = inv.sucursales as any;
                    const bajo = esBajo(inv);
                    return (
                      <TableRow
                        key={inv.id}
                        className={bajo ? "bg-red-50/30" : ""}
                      >
                        <TableCell className="font-medium text-gray-900">
                          <div className="flex items-center gap-2">
                            {bajo && (
                              <AlertTriangle
                                size={14}
                                className="text-red-500 flex-shrink-0"
                              />
                            )}
                            {insumo?.nombre}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-gray-500">
                          {sucursal?.nombre}
                        </TableCell>
                        <TableCell className="text-sm text-gray-500">
                          {insumo?.stock_minimo} {insumo?.unidad_medida}
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            defaultValue={inv.cantidad_actual}
                            className="w-28 h-8 text-sm"
                            onBlur={(e) =>
                              actualizarStock(inv.id, e.target.value)
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full font-medium ${bajo ? "bg-red-50 text-red-600" : "bg-green-50 text-green-700"}`}
                          >
                            {bajo ? "Stock bajo" : "OK"}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <div className="md:hidden divide-y divide-gray-50 max-h-[62vh] overflow-y-auto">
              {paginaInventario.map((inv) => {
                const insumo = inv.insumos as any;
                const sucursal = inv.sucursales as any;
                const bajo = esBajo(inv);
                return (
                  <div
                    key={inv.id}
                    className={`p-4 ${bajo ? "bg-red-50/30" : ""}`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          {bajo && (
                            <AlertTriangle size={13} className="text-red-500" />
                          )}
                          <p className="text-sm font-medium text-gray-900">
                            {insumo?.nombre}
                          </p>
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {sucursal?.nombre} · Mín: {insumo?.stock_minimo}{" "}
                          {insumo?.unidad_medida}
                        </p>
                      </div>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${bajo ? "bg-red-50 text-red-600" : "bg-green-50 text-green-700"}`}
                      >
                        {bajo ? "Bajo" : "OK"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">
                        Cantidad actual:
                      </span>
                      <Input
                        type="number"
                        defaultValue={inv.cantidad_actual}
                        className="w-24 h-7 text-sm"
                        onBlur={(e) => actualizarStock(inv.id, e.target.value)}
                      />
                      <span className="text-xs text-gray-400">
                        {insumo?.unidad_medida}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            {inventarioVisible.length === 0 && (
              <p className="p-8 text-center text-sm text-gray-400">
                Sin existencias que coincidan.
              </p>
            )}
            <Paginador
              total={inventarioVisible.length}
              pagina={paginaInv}
              porPagina={porPaginaInv}
              onPagina={setPaginaInv}
              onPorPagina={(n) => {
                setPorPaginaInv(n);
                setPaginaInv(1);
              }}
            />
          </div>
        </TabsContent>
      </Tabs>

      {insumoReceta && (
        <RecetaInsumo
          insumo={insumoReceta}
          insumos={insumos}
          onCerrar={() => setInsumoReceta(null)}
          onGuardado={cargarTodo}
        />
      )}
    </div>
  );
}
