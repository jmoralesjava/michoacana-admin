"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Cake, Gift, PartyPopper } from "lucide-react";

type Persona = {
  id: string;
  nombre: string;
  foto: string | null;
  sucursal: string;
  rol: string;
  faltan: number;
  edad: number;
  fecha: Date;
};

const CONFETI = [
  ["8%", "18%", "#fde047", 10],
  ["22%", "70%", "#ffffff", 7],
  ["38%", "12%", "#f9a8d4", 8],
  ["55%", "78%", "#fde047", 6],
  ["68%", "20%", "#ffffff", 9],
  ["82%", "62%", "#f9a8d4", 11],
  ["93%", "25%", "#fde047", 7],
] as const;

function Foto({ p, grande }: { p: Persona; grande?: boolean }) {
  return (
    <img
      src={p.foto || "/logo_michoacana.jpg"}
      alt=""
      className={`rounded-full object-cover bg-white ${
        grande ? "w-14 h-14 ring-4 ring-white/40" : "w-10 h-10 ring-2 ring-white"
      }`}
    />
  );
}

export default function Cumpleanos() {
  const [personas, setPersonas] = useState<Persona[]>([]);

  useEffect(() => {
    async function cargar() {
      const { data } = await supabase
        .from("perfiles")
        .select("id, nombre_completo, apellido, rol, foto_url, fecha_nacimiento, sucursales(nombre)")
        .eq("activo", true)
        .not("fecha_nacimiento", "is", null);

      const hoy = new Date();
      const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
      const lista: Persona[] = [];
      for (const e of (data || []) as any[]) {
        const [a, m, d] = String(e.fecha_nacimiento).slice(0, 10).split("-").map(Number);
        if (!a || !m || !d) continue;
        let proximo = new Date(base.getFullYear(), m - 1, d);
        if (proximo < base) proximo = new Date(base.getFullYear() + 1, m - 1, d);
        const faltan = Math.round((proximo.getTime() - base.getTime()) / 86400000);
        if (faltan > 7) continue;
        const s = Array.isArray(e.sucursales) ? e.sucursales[0] : e.sucursales;
        lista.push({
          id: e.id,
          nombre: `${e.nombre_completo || ""} ${e.apellido || ""}`.trim(),
          foto: e.foto_url || null,
          sucursal: s?.nombre || "",
          rol: e.rol || "",
          faltan,
          edad: proximo.getFullYear() - a,
          fecha: proximo,
        });
      }
      lista.sort((x, y) => x.faltan - y.faltan);
      setPersonas(lista);
    }
    cargar();
  }, []);

  const hoy = personas.filter((p) => p.faltan === 0);
  const manana = personas.filter((p) => p.faltan === 1);
  const semana = personas.filter((p) => p.faltan > 1);

  if (personas.length === 0) return null;

  return (
    <div className="space-y-3">
      {hoy.length > 0 && (
        <div
          className="relative overflow-hidden rounded-3xl p-6 text-white"
          style={{
            background: "linear-gradient(120deg, #c4127a 0%, #e84393 45%, #f59e0b 120%)",
          }}
        >
          {CONFETI.map(([left, top, color, size], i) => (
            <span
              key={i}
              className="absolute rounded-sm opacity-70"
              style={{
                left,
                top,
                width: size,
                height: size,
                background: color,
                transform: `rotate(${i * 37}deg)`,
              }}
            />
          ))}
          <div className="relative flex flex-wrap items-center gap-5">
            <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center">
              <PartyPopper size={28} />
            </div>
            <div className="flex-1 min-w-48">
              <p className="text-sm text-white/80">Hoy es cumpleaños de</p>
              <p className="text-2xl font-semibold leading-tight">
                {hoy.map((p) => p.nombre).join(" y ")}
              </p>
              <p className="text-sm text-white/80 mt-1">
                No olvides felicitar{hoy.length > 1 ? "los" : ""} en persona.
              </p>
            </div>
            <div className="flex flex-wrap gap-4">
              {hoy.map((p) => (
                <div key={p.id} className="flex items-center gap-3">
                  <Foto p={p} grande />
                  <div>
                    <p className="text-sm font-semibold">Cumple {p.edad}</p>
                    <p className="text-xs text-white/80 capitalize">
                      {p.rol}
                      {p.sucursal ? ` · ${p.sucursal}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {manana.length > 0 && (
        <div className="rounded-2xl border border-pink-100 bg-pink-50 p-4 flex flex-wrap items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-white flex items-center justify-center text-pink-600">
            <Gift size={22} />
          </div>
          <div className="flex-1 min-w-48">
            <p className="text-sm font-semibold text-gray-900">
              Mañana cumple{manana.length > 1 ? "n" : ""} años{" "}
              {manana.map((p) => p.nombre).join(" y ")}
            </p>
            <p className="text-xs text-gray-500">
              Todavía hay tiempo de preparar algo.
            </p>
          </div>
          <div className="flex -space-x-2">
            {manana.map((p) => (
              <Foto key={p.id} p={p} />
            ))}
          </div>
        </div>
      )}

      {semana.length > 0 && (
        <div className="rounded-2xl border border-gray-100 bg-white p-4">
          <p className="text-xs text-gray-400 flex items-center gap-1.5 mb-3">
            <Cake size={14} /> Próximos cumpleaños
          </p>
          <div className="flex flex-wrap gap-3">
            {semana.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2.5 rounded-full bg-gray-50 pl-1 pr-4 py-1"
              >
                <img
                  src={p.foto || "/logo_michoacana.jpg"}
                  alt=""
                  className="w-8 h-8 rounded-full object-cover bg-white"
                />
                <div>
                  <p className="text-xs font-medium text-gray-900 leading-tight">{p.nombre}</p>
                  <p className="text-[11px] text-gray-400 leading-tight">
                    {p.fecha.toLocaleDateString("es-MX", { weekday: "long", day: "numeric" })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
