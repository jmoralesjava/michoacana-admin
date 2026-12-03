"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { X } from "lucide-react";

const pesos = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n || 0);

function duracion(desde: string) {
  const min = Math.max(0, Math.floor((Date.now() - new Date(desde).getTime()) / 60000));
  return `${Math.floor(min / 60)}h ${min % 60}m`;
}

type Activo = {
  id: string;
  nombre: string;
  rol: string;
  foto: string | null;
  sucursal: string;
  entrada: string;
  retardo: number;
  enComida: boolean;
  vendido: number;
  ventas: number;
  cobrado: number;
  cobros: number;
};

export default function ActivosAhora({ sucursalId }: { sucursalId: string }) {
  const [activos, setActivos] = useState<Activo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [elegido, setElegido] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;

    async function cargar() {
      const haceUnDia = new Date(Date.now() - 86400000).toISOString();
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);

      let q = supabase
        .from("jornadas")
        .select(
          "perfil_id, sucursal_id, inicio_at, minutos_retardo, comida_inicio_at, comida_fin_at, perfiles(nombre_completo, apellido, rol, foto_url), sucursales(nombre)",
        )
        .is("fin_at", null)
        .gte("inicio_at", haceUnDia)
        .order("inicio_at");
      if (sucursalId !== "todas") q = q.eq("sucursal_id", sucursalId);
      const { data: jornadas } = await q;

      const ids = [...new Set((jornadas || []).map((j: any) => j.perfil_id))];
      const { data: ordenes } = ids.length
        ? await supabase
            .from("ordenes")
            .select("vendedor_id, cobrada_por, total, total_con_descuento")
            .eq("estado", "cerrada")
            .gte("cerrada_at", hoy.toISOString())
            .or(`vendedor_id.in.(${ids.join(",")}),cobrada_por.in.(${ids.join(",")})`)
        : { data: [] as any[] };

      const lista: Activo[] = [];
      for (const j of (jornadas || []) as any[]) {
        if (lista.some((a) => a.id === j.perfil_id)) continue;
        const p = Array.isArray(j.perfiles) ? j.perfiles[0] : j.perfiles;
        const s = Array.isArray(j.sucursales) ? j.sucursales[0] : j.sucursales;
        const monto = (o: any) => Number(o.total_con_descuento ?? o.total) || 0;
        const suyas = (ordenes || []).filter((o: any) => o.vendedor_id === j.perfil_id);
        const cobradas = (ordenes || []).filter((o: any) => o.cobrada_por === j.perfil_id);
        lista.push({
          id: j.perfil_id,
          nombre: `${p?.nombre_completo || "Empleado"} ${p?.apellido || ""}`.trim(),
          rol: p?.rol || "",
          foto: p?.foto_url || null,
          sucursal: s?.nombre || "",
          entrada: j.inicio_at,
          retardo: Number(j.minutos_retardo) || 0,
          enComida: !!j.comida_inicio_at && !j.comida_fin_at,
          vendido: suyas.reduce((t: number, o: any) => t + monto(o), 0),
          ventas: suyas.length,
          cobrado: cobradas.reduce((t: number, o: any) => t + monto(o), 0),
          cobros: cobradas.length,
        });
      }
      if (!vivo) return;
      setActivos(lista);
      setCargando(false);
    }

    cargar();
    const reloj = setInterval(cargar, 60000);
    const canal = supabase
      .channel(`activos-ahora-${sucursalId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "jornadas" }, cargar)
      .on("postgres_changes", { event: "*", schema: "public", table: "ordenes" }, cargar)
      .subscribe();

    return () => {
      vivo = false;
      clearInterval(reloj);
      supabase.removeChannel(canal);
    };
  }, [sucursalId]);

  const detalle = activos.find((a) => a.id === elegido) || null;
  const maximo = Math.max(1, ...activos.map((a) => a.vendido));

  return (
    <div className="relative rounded-xl border border-gray-100 bg-white p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-gray-400">Activos ahora</p>
        <span className="relative flex w-2.5 h-2.5">
          {activos.length > 0 && (
            <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75 animate-ping" />
          )}
          <span
            className={`relative inline-flex rounded-full w-2.5 h-2.5 ${activos.length > 0 ? "bg-green-500" : "bg-gray-300"}`}
          />
        </span>
      </div>

      {cargando ? (
        <p className="text-xl font-semibold text-gray-300">...</p>
      ) : activos.length === 0 ? (
        <>
          <p className="text-xl font-semibold text-gray-900">Nadie</p>
          <p className="text-xs text-gray-400 mt-1">Sin jornadas abiertas</p>
        </>
      ) : (
        <div className="flex items-center gap-3">
          <p className="text-xl font-semibold text-gray-900">{activos.length}</p>
          <div className="flex -space-x-2">
            {activos.slice(0, 6).map((a) => (
              <button
                key={a.id}
                onClick={() => setElegido(elegido === a.id ? null : a.id)}
                title={a.nombre}
                className={`relative w-9 h-9 rounded-full ring-2 transition-transform hover:scale-110 hover:z-10 ${
                  elegido === a.id ? "ring-green-500 z-10" : "ring-white"
                }`}
              >
                <img
                  src={a.foto || "/logo_michoacana.jpg"}
                  alt={a.nombre}
                  className="w-full h-full rounded-full object-cover bg-white"
                />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                    a.enComida ? "bg-amber-400" : "bg-green-500"
                  }`}
                />
              </button>
            ))}
            {activos.length > 6 && (
              <span className="w-9 h-9 rounded-full ring-2 ring-white bg-gray-100 text-xs font-medium text-gray-600 flex items-center justify-center">
                +{activos.length - 6}
              </span>
            )}
          </div>
        </div>
      )}
      {activos.length > 0 && !detalle && (
        <p className="text-[11px] text-gray-400 mt-2">Toca a alguien para ver cómo va</p>
      )}

      {detalle && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setElegido(null)} />
          <div className="absolute z-30 right-0 top-full mt-2 w-72 rounded-2xl bg-white border border-gray-100 shadow-xl p-4">
            <div className="flex items-center gap-3">
              <img
                src={detalle.foto || "/logo_michoacana.jpg"}
                alt=""
                className="w-11 h-11 rounded-full object-cover border border-gray-100"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">{detalle.nombre}</p>
                <p className="text-xs text-gray-400 capitalize truncate">
                  {detalle.rol}
                  {sucursalId === "todas" && detalle.sucursal ? ` · ${detalle.sucursal}` : ""}
                </p>
              </div>
              <button
                onClick={() => setElegido(null)}
                className="text-gray-300 hover:text-gray-600"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 mt-3">
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                  detalle.enComida ? "bg-amber-50 text-amber-700" : "bg-green-50 text-green-700"
                }`}
              >
                {detalle.enComida ? "En comida" : "Trabajando"}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                Entró{" "}
                {new Date(detalle.entrada).toLocaleTimeString("es-MX", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                · lleva {duracion(detalle.entrada)}
              </span>
              {detalle.retardo > 0 && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-50 text-red-600 font-medium">
                  Retardo {detalle.retardo} min
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 mt-3 text-center">
              <div className="bg-gray-50 rounded-xl py-2">
                <p className="text-[10px] text-gray-400">Vendido hoy</p>
                <p className="text-sm font-semibold text-gray-900">{pesos(detalle.vendido)}</p>
              </div>
              <div className="bg-gray-50 rounded-xl py-2">
                <p className="text-[10px] text-gray-400">Ventas</p>
                <p className="text-sm font-semibold text-gray-900">{detalle.ventas}</p>
              </div>
              <div className="bg-gray-50 rounded-xl py-2">
                <p className="text-[10px] text-gray-400">Ticket</p>
                <p className="text-sm font-semibold text-gray-900">
                  {pesos(detalle.ventas ? detalle.vendido / detalle.ventas : 0)}
                </p>
              </div>
            </div>

            {activos.length > 1 && (
              <div className="mt-3">
                <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-green-500"
                    style={{ width: `${(detalle.vendido / maximo) * 100}%` }}
                  />
                </div>
                <p className="text-[11px] text-gray-400 mt-1">
                  {detalle.vendido >= maximo && detalle.vendido > 0
                    ? "Es quien más ha vendido hoy entre los activos"
                    : "Comparado con quien más ha vendido hoy"}
                </p>
              </div>
            )}
            {detalle.cobros > 0 && (
              <p className="text-xs text-gray-500 mt-2">
                Cobró en caja {detalle.cobros} ventas por {pesos(detalle.cobrado)}.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
