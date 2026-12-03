"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Camera, Pencil, ChevronRight } from "lucide-react";

const TIPOS: Record<string, { label: string; clase: string }> = {
  entrada: { label: "Entrada", clase: "bg-green-50 text-green-700" },
  salida: { label: "Salida", clase: "bg-gray-100 text-gray-600" },
  comida_inicio: { label: "Salió a comer", clase: "bg-amber-50 text-amber-700" },
  comida_fin: { label: "Regresó de comer", clase: "bg-blue-50 text-blue-700" },
};

const SISTEMA = {
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif",
};

function Avatar({
  foto,
  activo,
  chico,
}: {
  foto?: string | null;
  activo: boolean;
  chico?: boolean;
}) {
  return (
    <div className={`relative shrink-0 ${chico ? "w-10 h-10" : "w-12 h-12"}`}>
      <img
        src={foto || "/logo_michoacana.jpg"}
        alt=""
        className="w-full h-full rounded-full object-cover border border-gray-100 bg-white"
      />
      <span
        title={activo ? "En su jornada ahora" : "Fuera de jornada"}
        className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-white ${
          activo ? "bg-green-500" : "bg-gray-300"
        }`}
      />
    </div>
  );
}

function hora(fecha: string | null) {
  if (!fecha) return "—";
  return new Date(fecha).toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dia(fecha: string) {
  return new Date(fecha).toLocaleDateString("es-MX", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function aCampo(fecha: string | null) {
  if (!fecha) return "";
  const d = new Date(fecha);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const PERIODOS = [
  { id: "hoy", label: "Hoy" },
  { id: "semana", label: "Esta semana" },
  { id: "mes", label: "Este mes" },
];

function getRango(periodo: string) {
  const ahora = new Date();
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  switch (periodo) {
    case "hoy":
      return { desde: hoy.toISOString(), hasta: ahora.toISOString() };
    case "semana": {
      const lunes = new Date(hoy);
      lunes.setDate(hoy.getDate() - hoy.getDay() + 1);
      return { desde: lunes.toISOString(), hasta: ahora.toISOString() };
    }
    case "mes": {
      const primer = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      return { desde: primer.toISOString(), hasta: ahora.toISOString() };
    }
    default:
      return { desde: hoy.toISOString(), hasta: ahora.toISOString() };
  }
}

export default function AsistenciaPage() {
  const [asistencias, setAsistencias] = useState<any[]>([]);
  const [jornadas, setJornadas] = useState<any[]>([]);
  const [periodo, setPeriodo] = useState("hoy");
  const [loading, setLoading] = useState(false);
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [editando, setEditando] = useState<any>(null);
  const [ajuste, setAjuste] = useState({
    entrada: "",
    salida: "",
    sinRetardo: false,
    nota: "",
  });
  const [guardando, setGuardando] = useState(false);
  const [sucursales, setSucursales] = useState<any[]>([]);
  const [sucursalId, setSucursalId] = useState("");
  const [activos, setActivos] = useState<Set<string>>(new Set());
  const [plantilla, setPlantilla] = useState(0);

  useEffect(() => {
    async function iniciar() {
      const { data } = await supabase
        .from("sucursales")
        .select("id, nombre")
        .order("nombre");
      setSucursales(data || []);
      let guardada = "";
      try {
        guardada = localStorage.getItem("unidad_elegida") || "";
      } catch {}
      setSucursalId(
        data?.find((u) => u.id === guardada)?.id || data?.[0]?.id || "todas",
      );
    }
    iniciar();
  }, []);

  function elegirSucursal(id: string) {
    setSucursalId(id);
    try {
      if (id !== "todas") localStorage.setItem("unidad_elegida", id);
    } catch {}
  }

  function abrirAjuste(j: any) {
    setEditando(j);
    setAjuste({
      entrada: aCampo(j.inicio_at),
      salida: aCampo(j.fin_at),
      sinRetardo: false,
      nota: j.ajuste_nota || "",
    });
  }

  async function guardarAjuste() {
    if (!editando) return;
    if (!ajuste.entrada) {
      alert("La hora de entrada es obligatoria");
      return;
    }
    if (!ajuste.nota.trim()) {
      alert("Escribe el motivo del ajuste");
      return;
    }
    const entrada = new Date(ajuste.entrada);
    const salida = ajuste.salida ? new Date(ajuste.salida) : null;
    if (salida && salida <= entrada) {
      alert("La salida debe ser posterior a la entrada");
      return;
    }

    let retardo = 0;
    if (!ajuste.sinRetardo && editando.hora_entrada_programada) {
      const [h, m] = String(editando.hora_entrada_programada).split(":").map(Number);
      const programada = new Date(entrada);
      programada.setHours(h, m || 0, 0, 0);
      const tarde = Math.floor((entrada.getTime() - programada.getTime()) / 60000);
      retardo = tarde > 5 ? tarde : 0;
    }

    let perfilAdmin: any = null;
    try {
      perfilAdmin = JSON.parse(localStorage.getItem("perfil_admin") || "null");
    } catch {}

    setGuardando(true);
    const { data, error } = await supabase
      .from("jornadas")
      .update({
        inicio_at: entrada.toISOString(),
        fin_at: salida ? salida.toISOString() : null,
        duracion_minutos: salida
          ? Math.round((salida.getTime() - entrada.getTime()) / 60000)
          : null,
        minutos_retardo: retardo,
        ajuste_nota: ajuste.nota.trim(),
        ajustado_por: perfilAdmin?.id || null,
        ajustado_at: new Date().toISOString(),
      })
      .eq("id", editando.id)
      .select("id");
    setGuardando(false);

    if (error || !data || data.length === 0) {
      alert(
        `No se pudo guardar: ${error?.message || "la base no aplicó el cambio (permisos)"}`,
      );
      return;
    }
    setEditando(null);
    cargarDatos();
  }

  useEffect(() => {
    if (!sucursalId) return;
    cargarDatos(true);
    const reloj = setInterval(() => cargarDatos(false), 60000);
    return () => clearInterval(reloj);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodo, sucursalId]);

  async function cargarDatos(conAviso = true) {
    if (conAviso) setLoading(true);
    const rango = getRango(periodo);
    const deSucursal = (q: any) =>
      sucursalId === "todas" ? q : q.eq("sucursal_id", sucursalId);
    const haceUnDia = new Date(Date.now() - 86400000).toISOString();

    const [asist, jorn, abiertas, gente] = await Promise.all([
      deSucursal(
        supabase
          .from("asistencias")
          .select(
            "*, perfiles(nombre_completo, apellido, rol, foto_url), sucursales(nombre)",
          )
          .gte("created_at", rango.desde)
          .lte("created_at", rango.hasta),
      ).order("created_at", { ascending: false }),
      deSucursal(
        supabase
          .from("jornadas")
          .select(
            "*, perfiles(nombre_completo, apellido, rol, foto_url), sucursales(nombre)",
          )
          .gte("inicio_at", rango.desde),
      ).order("inicio_at", { ascending: false }),
      supabase
        .from("jornadas")
        .select("perfil_id")
        .is("fin_at", null)
        .gte("inicio_at", haceUnDia),
      deSucursal(
        supabase
          .from("perfiles")
          .select("id", { count: "exact", head: true })
          .eq("activo", true),
      ),
    ]);

    if (asist.data) setAsistencias(asist.data);
    if (jorn.data) setJornadas(jorn.data);
    setActivos(new Set((abiertas.data || []).map((j: any) => j.perfil_id)));
    setPlantilla(gente.count || 0);
    setLoading(false);
  }

  const multiDia = periodo !== "hoy";
  const todas = sucursalId === "todas";
  const nombreSucursal =
    sucursales.find((s) => s.id === sucursalId)?.nombre || "Todas las unidades";
  const activosAqui = new Set(
    jornadas.filter((j) => !j.fin_at && activos.has(j.perfil_id)).map((j) => j.perfil_id),
  ).size;
  const vacio = (texto: string) => (
    <p className="text-center py-10 text-gray-400 text-sm bg-white rounded-xl border border-gray-100">
      {loading ? "Cargando..." : texto}
    </p>
  );

  function formatHoras(minutos: number) {
    if (!minutos) return "—";
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    return `${h}h ${m}m`;
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gray-900">Asistencia</h1>
        <p className="text-sm text-gray-400 mt-1">
          Registros de entrada y salida con foto
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
        <select
          className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm font-medium text-gray-900 sm:w-64"
          value={sucursalId}
          onChange={(e) => elegirSucursal(e.target.value)}
        >
          {sucursales.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre}
            </option>
          ))}
          <option value="todas">Todas las unidades</option>
        </select>
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
          {activosAqui} en jornada ahora
          {!todas && plantilla > 0 ? ` de ${plantilla}` : ""}
          <span className="w-2.5 h-2.5 rounded-full bg-gray-300 ml-3" />
          Fuera de jornada
        </div>
      </div>

      <div className="flex items-center gap-3 mb-6 overflow-x-auto">
        {PERIODOS.map((p) => (
          <button
            key={p.id}
            onClick={() => setPeriodo(p.id)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              periodo === p.id
                ? "bg-gray-900 text-white"
                : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <Tabs defaultValue="registros">
        <TabsList className="mb-6">
          <TabsTrigger value="registros">
            Registros ({asistencias.length})
          </TabsTrigger>
          <TabsTrigger value="jornadas">
            Jornadas ({jornadas.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="registros">
          {asistencias.length === 0 ? (
            vacio("Sin registros en este período")
          ) : (
            <>
              <div className="hidden md:grid grid-cols-2 xl:grid-cols-3 gap-4">
                {asistencias.map((a) => {
                  const tipo = TIPOS[a.tipo] || TIPOS.salida;
                  return (
                    <div
                      key={a.id}
                      className="bg-white rounded-2xl border border-gray-100 p-4 flex gap-3"
                    >
                      <Avatar
                        foto={a.perfiles?.foto_url}
                        activo={activos.has(a.perfil_id)}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {a.perfiles?.nombre_completo} {a.perfiles?.apellido}
                        </p>
                        <p className="text-xs text-gray-400 capitalize truncate">
                          {a.perfiles?.rol}
                          {todas ? ` · ${a.sucursales?.nombre || ""}` : ""}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-2.5">
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full font-medium ${tipo.clase}`}
                          >
                            {tipo.label}
                          </span>
                          {a.dentro_rango !== null && (
                            <span
                              className={`text-xs ${a.dentro_rango ? "text-green-600" : "text-red-500"}`}
                            >
                              {a.dentro_rango
                                ? "En rango"
                                : `Fuera de rango, ${a.distancia_metros} m`}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end justify-between shrink-0">
                        <div className="text-right">
                          <p className="text-base font-semibold text-gray-900">
                            {hora(a.created_at)}
                          </p>
                          {multiDia && (
                            <p className="text-xs text-gray-400">
                              {dia(a.created_at)}
                            </p>
                          )}
                        </div>
                        {a.foto_url && (
                          <button
                            onClick={() => setFotoUrl(a.foto_url)}
                            title="Ver foto"
                            className="text-blue-500 hover:text-blue-700"
                          >
                            <Camera size={17} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="md:hidden" style={SISTEMA}>
                <p className="text-[13px] uppercase tracking-wide text-gray-500 px-4 mb-1.5">
                  {nombreSucursal}
                </p>
                <div className="bg-white rounded-xl overflow-hidden">
                  {asistencias.map((a, i) => {
                    const tipo = TIPOS[a.tipo] || TIPOS.salida;
                    const Fila: any = a.foto_url ? "button" : "div";
                    return (
                      <Fila
                        key={a.id}
                        onClick={a.foto_url ? () => setFotoUrl(a.foto_url) : undefined}
                        className="w-full flex items-center gap-3 pl-4 text-left active:bg-gray-100"
                      >
                        <Avatar
                          chico
                          foto={a.perfiles?.foto_url}
                          activo={activos.has(a.perfil_id)}
                        />
                        <div
                          className={`flex-1 min-w-0 flex items-center gap-2 py-2.5 pr-3 ${
                            i < asistencias.length - 1 ? "border-b border-gray-200" : ""
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-[16px] leading-5 text-gray-900 truncate">
                              {a.perfiles?.nombre_completo} {a.perfiles?.apellido}
                            </p>
                            <p className="text-[13px] leading-4 text-gray-500 truncate mt-0.5">
                              {tipo.label}
                              {a.dentro_rango === false ? " · fuera de rango" : ""}
                              {todas ? ` · ${a.sucursales?.nombre || ""}` : ""}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-[15px] text-gray-500">
                              {hora(a.created_at)}
                            </p>
                            {multiDia && (
                              <p className="text-[12px] text-gray-400">
                                {dia(a.created_at)}
                              </p>
                            )}
                          </div>
                          {a.foto_url ? (
                            <ChevronRight size={18} className="text-gray-300 shrink-0" />
                          ) : (
                            <span className="w-[18px] shrink-0" />
                          )}
                        </div>
                      </Fila>
                    );
                  })}
                </div>
                <p className="text-[13px] text-gray-500 px-4 mt-2">
                  Toca un registro para ver la foto.
                </p>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="jornadas">
          {jornadas.length === 0 ? (
            vacio("Sin jornadas en este período")
          ) : (
            <>
              <div className="hidden md:grid grid-cols-2 xl:grid-cols-3 gap-4">
                {jornadas.map((j) => {
                  const activo = !j.fin_at && activos.has(j.perfil_id);
                  return (
                    <div
                      key={j.id}
                      className="bg-white rounded-2xl border border-gray-100 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar foto={j.perfiles?.foto_url} activo={activo} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">
                            {j.perfiles?.nombre_completo} {j.perfiles?.apellido}
                          </p>
                          <p className="text-xs text-gray-400 capitalize truncate">
                            {multiDia ? dia(j.inicio_at) : j.perfiles?.rol}
                            {todas ? ` · ${j.sucursales?.nombre || ""}` : ""}
                          </p>
                        </div>
                        <button
                          onClick={() => abrirAjuste(j)}
                          title="Corregir entrada o salida"
                          className="text-gray-400 hover:text-gray-600 p-1"
                        >
                          <Pencil size={15} />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                        <div className="bg-gray-50 rounded-xl py-2">
                          <p className="text-[11px] text-gray-400">Entrada</p>
                          <p className="text-sm font-semibold text-gray-900">
                            {hora(j.inicio_at)}
                          </p>
                        </div>
                        <div className="bg-gray-50 rounded-xl py-2">
                          <p className="text-[11px] text-gray-400">Salida</p>
                          <p className="text-sm font-semibold text-gray-900">
                            {hora(j.fin_at)}
                          </p>
                        </div>
                        <div className="bg-gray-50 rounded-xl py-2">
                          <p className="text-[11px] text-gray-400">Duración</p>
                          <p className="text-sm font-semibold text-gray-900">
                            {j.fin_at ? formatHoras(j.duracion_minutos) : "En curso"}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-3">
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            j.fin_at
                              ? "bg-gray-100 text-gray-600"
                              : "bg-green-50 text-green-700"
                          }`}
                        >
                          {j.fin_at ? "Completada" : "Activa"}
                        </span>
                        {j.minutos_retardo > 0 && (
                          <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-red-50 text-red-600">
                            Retardo {j.minutos_retardo} min
                          </span>
                        )}
                        {j.salida_anticipada && (
                          <span
                            className="text-xs px-2 py-0.5 rounded-full font-medium bg-amber-50 text-amber-700"
                            title={j.motivo_salida || ""}
                          >
                            Salió antes
                          </span>
                        )}
                        {j.ajuste_nota && (
                          <span
                            className="text-xs text-amber-600"
                            title={j.ajuste_nota}
                          >
                            Ajustada
                          </span>
                        )}
                      </div>
                      {j.salida_anticipada && j.motivo_salida && (
                        <p className="text-xs text-amber-700 mt-2">
                          Motivo de la salida: {j.motivo_salida}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="md:hidden" style={SISTEMA}>
                <p className="text-[13px] uppercase tracking-wide text-gray-500 px-4 mb-1.5">
                  {nombreSucursal}
                </p>
                <div className="bg-white rounded-xl overflow-hidden">
                  {jornadas.map((j, i) => {
                    const activo = !j.fin_at && activos.has(j.perfil_id);
                    return (
                      <button
                        key={j.id}
                        onClick={() => abrirAjuste(j)}
                        className="w-full flex items-center gap-3 pl-4 text-left active:bg-gray-100"
                      >
                        <Avatar chico foto={j.perfiles?.foto_url} activo={activo} />
                        <div
                          className={`flex-1 min-w-0 flex items-center gap-2 py-2.5 pr-3 ${
                            i < jornadas.length - 1 ? "border-b border-gray-200" : ""
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-[16px] leading-5 text-gray-900 truncate">
                              {j.perfiles?.nombre_completo} {j.perfiles?.apellido}
                            </p>
                            <p className="text-[13px] leading-4 text-gray-500 truncate mt-0.5">
                              {multiDia ? `${dia(j.inicio_at)} · ` : ""}
                              {hora(j.inicio_at)} a {j.fin_at ? hora(j.fin_at) : "ahora"}
                              {j.minutos_retardo > 0
                                ? ` · retardo ${j.minutos_retardo} min`
                                : ""}
                              {j.salida_anticipada ? " · salió antes" : ""}
                              {todas ? ` · ${j.sucursales?.nombre || ""}` : ""}
                            </p>
                          </div>
                          <p
                            className={`text-[15px] shrink-0 ${
                              j.fin_at ? "text-gray-500" : "text-green-600"
                            }`}
                          >
                            {j.fin_at ? formatHoras(j.duracion_minutos) : "Activa"}
                          </p>
                          <ChevronRight size={18} className="text-gray-300 shrink-0" />
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[13px] text-gray-500 px-4 mt-2">
                  Toca una jornada para corregir su entrada o salida.
                </p>
              </div>
            </>
          )}
        </TabsContent>
      </Tabs>

      {editando && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setEditando(null)}
        >
          <div
            className="bg-white rounded-xl w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2 className="text-base font-semibold text-gray-900">
                Corregir jornada
              </h2>
              <p className="text-sm text-gray-500">
                {editando.perfiles?.nombre_completo} {editando.perfiles?.apellido}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-sm font-medium text-gray-700">Entrada</span>
                <Input
                  type="datetime-local"
                  value={ajuste.entrada}
                  onChange={(e) => setAjuste({ ...ajuste, entrada: e.target.value })}
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-sm font-medium text-gray-700">Salida</span>
                <Input
                  type="datetime-local"
                  value={ajuste.salida}
                  onChange={(e) => setAjuste({ ...ajuste, salida: e.target.value })}
                />
                <span className="text-xs text-gray-400">
                  Déjala vacía si la jornada sigue activa.
                </span>
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  className="w-4 h-4"
                  checked={ajuste.sinRetardo}
                  onChange={(e) =>
                    setAjuste({ ...ajuste, sinRetardo: e.target.checked })
                  }
                />
                No descontar retardo (permiso con goce de sueldo)
              </label>
              <label className="space-y-1.5 block">
                <span className="text-sm font-medium text-gray-700">
                  Motivo del ajuste
                </span>
                <Input
                  value={ajuste.nota}
                  onChange={(e) => setAjuste({ ...ajuste, nota: e.target.value })}
                  placeholder="Ej. olvidó registrar su salida"
                  maxLength={200}
                />
              </label>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setEditando(null)}
              >
                Cancelar
              </Button>
              <Button className="flex-1" onClick={guardarAjuste} disabled={guardando}>
                {guardando ? "Guardando..." : "Guardar"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FOTO */}
      {fotoUrl && (
        <div
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
          onClick={() => setFotoUrl(null)}
        >
          <div className="relative max-w-sm w-full">
            <img
              src={fotoUrl}
              alt="Foto de asistencia"
              className="w-full rounded-xl"
            />
            <button
              className="absolute top-3 right-3 bg-white rounded-full w-8 h-8 flex items-center justify-center text-gray-600 hover:text-gray-900"
              onClick={() => setFotoUrl(null)}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
