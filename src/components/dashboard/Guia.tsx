"use client";

import { useState } from "react";
import {
  X,
  HelpCircle,
  ArrowRight,
  ArrowDown,
  ShoppingBasket,
  Factory,
  Truck,
  Store,
  ClipboardCheck,
  Monitor,
  Smartphone,
} from "lucide-react";

const ROSA = "#c4127a";

type Campo = [string, string];
type Paso = {
  donde: string;
  enApp?: boolean;
  titulo: string;
  texto: string;
  campos?: Campo[];
  tabla?: { titulo: string; filas: Campo[] };
  ojo?: string;
};
type Tema = {
  boton: string;
  titulo: string;
  resumen: string;
  ejemplo: string;
  diagrama?: boolean;
  pasos: Paso[];
  cierre: string;
};

const TEMAS: Record<string, Tema> = {
  granel: {
    boton: "¿Cómo doy de alta un agua o un helado?",
    titulo: "Cómo dar de alta un agua o un helado a granel",
    resumen:
      "La fábrica lo prepara por lote, lo manda en botes y la sucursal lo vende por vaso o por bola. El inventario se lleva en litros en todo el camino.",
    ejemplo: "Ejemplo: agua de horchata en botes de 20 litros",
    diagrama: true,
    pasos: [
      {
        donde: "Insumos → Nuevo insumo",
        titulo: "Da de alta los ingredientes",
        texto:
          "Cada cosa que lleva la receta es un insumo: arroz, azúcar, leche, canela. También los desechables con que se sirve: vaso, tapa y popote.",
        campos: [
          ["Nombre", "Arroz"],
          ["Unidad de consumo", "kg"],
          ["Unidad de compra", "bulto"],
          ["Factor", "25"],
          ["Se vende", "No"],
        ],
        ojo: "El factor es cuántas unidades de consumo trae la unidad de compra: un bulto trae 25 kg.",
      },
      {
        donde: "Insumos → Nuevo insumo",
        titulo: "Da de alta el agua como insumo",
        texto:
          "El agua preparada también es un insumo, porque es lo que se guarda en el inventario. Se mide en litros y se surte por bote.",
        campos: [
          ["Nombre", "Agua de horchata"],
          ["Unidad de consumo", "litro"],
          ["Unidad de compra", "bote"],
          ["Factor", "20"],
          ["Precio de venta", "$12.00 por litro"],
          ["Se vende", "Sí"],
        ],
        ojo: "El precio es por litro. Con $12 por litro, el bote de 20 litros le cuesta $240 a la sucursal. Cada sabor es un insumo distinto.",
      },
      {
        donde: "Insumos → ícono de matraz del agua",
        titulo: "Captura la receta del lote",
        texto:
          "Indica cuánto rinde una preparación y qué ingredientes lleva. Con esto la fábrica descuenta ingredientes y el agua sale con su costo real.",
        campos: [["Un lote rinde", "20 litros"]],
        tabla: {
          titulo: "Ingredientes de un lote",
          filas: [
            ["Arroz", "1 kg"],
            ["Azúcar", "2 kg"],
            ["Leche", "4 litros"],
            ["Canela", "0.05 kg"],
          ],
        },
        ojo: "Las cantidades son de ejemplo; captura las de su receta.",
      },
      {
        donde: "Compras → Nueva compra",
        titulo: "Compra los ingredientes",
        texto:
          "Registra la compra para que el almacén general tenga existencia y costo. Después la fábrica se los pide al almacén desde la app, en Pedir.",
        campos: [
          ["Proveedor", "Abarrotes del Centro"],
          ["Arroz", "2 bultos a $450"],
          ["Azúcar", "1 bulto a $900"],
        ],
      },
      {
        donde: "App · Fábrica → Producción → A granel",
        enApp: true,
        titulo: "La fábrica prepara el lote",
        texto:
          "Elige el agua, escribe cuántos lotes preparó y toca Producir. Se descuentan los ingredientes y entran 20 litros al inventario de la fábrica.",
        campos: [
          ["Agua de horchata", "alcanza para 5 lotes"],
          ["Lotes", "1"],
          ["Entran", "20 litros"],
        ],
      },
      {
        donde: "App · Sucursal → Almacén → Insumos",
        enApp: true,
        titulo: "La sucursal pide y recibe el bote",
        texto:
          "El supervisor pide 1 bote, la fábrica lo despacha y la sucursal confirma lo que recibió. En ese momento le entran 20 litros.",
        campos: [
          ["Pide", "1 bote"],
          ["Recibe", "20 litros"],
          ["Le cuesta", "$240.00"],
        ],
      },
      {
        donde: "Catálogo → Nuevo producto → Receta",
        titulo: "Crea el producto que se vende",
        texto:
          "Es lo que ve el vendedor en la caja. Lleva un tamaño por variante y cada una dice cuántos litros descuenta.",
        campos: [
          ["Nombre", "Agua de horchata"],
          ["Tiene variantes", "Sí"],
          ["Se prepara en la sucursal", "Sí"],
        ],
        tabla: {
          titulo: "Receta de la variante Mediano, $25",
          filas: [
            ["Agua de horchata", "0.5 litro"],
            ["Vaso", "1 pieza"],
            ["Tapa", "1 pieza"],
            ["Popote", "1 pieza"],
          ],
        },
        ojo: "Activa el producto para la sucursal en Sucursales → Catálogo, o no aparecerá en su caja.",
      },
      {
        donde: "App · Sucursal → Conteo",
        enApp: true,
        titulo: "Vende y cuenta",
        texto:
          "Cada vaso vendido descuenta su medio litro. Al cierre, el supervisor cuenta lo que queda y el sistema registra la diferencia como merma.",
        campos: [
          ["Vendió", "30 vasos medianos"],
          ["El sistema espera", "5 litros"],
          ["Contó", "4 litros"],
          ["Merma", "1 litro"],
        ],
      },
    ],
    cierre:
      "Para el helado es igual: la base de helado es el insumo, el bote es de 12 litros y la receta de cada bola dice cuántos litros descuenta.",
  },
  compras: {
    boton: "¿Cómo registro una compra?",
    titulo: "Cómo registrar una compra a un proveedor",
    resumen:
      "Cada compra entra al inventario del almacén general y fija el costo de los insumos. Si no se paga completa, el sistema lleva lo que se debe.",
    ejemplo: "Ejemplo: 2 bultos de azúcar a crédito",
    pasos: [
      {
        donde: "Compras → Proveedores → Nuevo proveedor",
        titulo: "Da de alta al proveedor",
        texto:
          "Se hace una sola vez. La valoración y las observaciones aparecen cada vez que alguien le compre.",
        campos: [
          ["Nombre", "Abarrotes del Centro"],
          ["Qué surte", "Azúcar, arroz, leche"],
          ["Días de crédito", "15"],
          ["Servicio", "Regular"],
          ["Observaciones", "Entrega tarde los lunes"],
        ],
      },
      {
        donde: "Compras → Nueva compra",
        titulo: "Captura lo que llegó",
        texto:
          "Busca cada insumo y escribe cantidad y precio. Puedes capturar por bulto o por kilo; el sistema convierte.",
        campos: [
          ["Azúcar", "2 bultos a $900.00"],
          ["Entran", "100 kg"],
          ["Aviso", "subió 6% contra la última compra"],
        ],
        ojo: "Si el insumo no aparece, primero dalo de alta en Insumos.",
      },
      {
        donde: "Compras → Nueva compra → Pago",
        titulo: "Indica cómo se pagó",
        texto:
          "Elige si se pagó completa, con un abono o si queda a crédito. La fecha límite se llena sola con los días de crédito.",
        campos: [
          ["Total", "$1,800.00"],
          ["Pago", "Queda a crédito"],
          ["Fecha límite", "19 de diciembre"],
        ],
      },
      {
        donde: "Compras → Por pagar",
        titulo: "Registra los abonos",
        texto:
          "Abre la compra y captura cada pago. Cuando el saldo llega a cero pasa a Pagada; si se pasa la fecha, aparece en rojo.",
        campos: [
          ["Abono", "$800.00"],
          ["Saldo", "$1,000.00"],
        ],
      },
    ],
    cierre: "Solo el administrador captura compras y pagos; el supervisor puede consultarlos.",
  },
  efectivo: {
    boton: "¿Cómo se controla el efectivo?",
    titulo: "Cómo se controla el efectivo de una unidad",
    resumen:
      "El dinero está en dos lugares: la caja del turno abierto y lo guardado de cortes anteriores. Toda salida se captura en la app.",
    ejemplo: "Ejemplo: el supervisor recoge $3,000",
    pasos: [
      {
        donde: "App · Supervisor → Efectivo",
        enApp: true,
        titulo: "Revisa cuánto hay",
        texto: "La pantalla muestra lo que hay en la caja del turno y lo guardado.",
        campos: [
          ["En caja del turno", "$1,200.00"],
          ["Guardado de cortes", "$4,500.00"],
        ],
      },
      {
        donde: "App · Supervisor → Efectivo → Recoger efectivo",
        enApp: true,
        titulo: "Captura la salida",
        texto:
          "Sale primero de la caja del turno y, si no alcanza, del guardado. Se imprimen dos comprobantes para firma.",
        campos: [
          ["Monto", "$3,000.00"],
          ["De la caja", "$1,200.00"],
          ["Del guardado", "$1,800.00"],
        ],
        ojo: "Los gastos y la nómina funcionan igual: también salen del efectivo de la unidad.",
      },
      {
        donde: "App · Cajero → Corte de caja",
        enApp: true,
        titulo: "El corte ya lo considera",
        texto:
          "Lo que salió de la caja se resta del efectivo esperado, así el cajero no aparece con faltante.",
        campos: [
          ["Fondo más ventas", "$2,400.00"],
          ["Salidas", "−$1,200.00"],
          ["Esperado en caja", "$1,200.00"],
        ],
      },
      {
        donde: "Efectivo (esta página)",
        titulo: "Consulta y corrige",
        texto:
          "Aquí ves el saldo de cada unidad y cada salida. El administrador puede cancelar una salida o ajustar el saldo guardado al efectivo real.",
        campos: [
          ["Guardado", "$2,700.00"],
          ["Ajustar al efectivo real", "solo administrador"],
        ],
      },
    ],
    cierre: "Si el saldo guardado sale en rojo, salió más efectivo del que registran los cortes.",
  },
};

function Diagrama() {
  const etapas = [
    { icono: ShoppingBasket, titulo: "Almacén", dato: "Compra arroz, azúcar, leche" },
    { icono: Factory, titulo: "Fábrica", dato: "Prepara 1 lote = 20 litros" },
    { icono: Truck, titulo: "Surtido", dato: "Manda 1 bote" },
    { icono: Store, titulo: "Sucursal", dato: "Vende 40 vasos de ½ litro" },
    { icono: ClipboardCheck, titulo: "Conteo", dato: "Cuenta lo que queda" },
  ];
  return (
    <div className="rounded-2xl bg-gray-50 p-4 sm:p-5">
      <div className="flex flex-col md:flex-row md:items-stretch gap-2">
        {etapas.map((e, i) => (
          <div key={e.titulo} className="flex flex-col md:flex-row md:items-center gap-2 md:flex-1">
            <div className="flex-1 bg-white rounded-xl border border-gray-100 p-3 flex md:flex-col items-center md:text-center gap-3 md:gap-2">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: "#fbe6f1", color: ROSA }}
              >
                <e.icono size={20} />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">{e.titulo}</p>
                <p className="text-xs text-gray-500 leading-snug">{e.dato}</p>
              </div>
            </div>
            {i < etapas.length - 1 && (
              <>
                <ArrowRight size={18} className="hidden md:block text-gray-300 shrink-0" />
                <ArrowDown size={18} className="md:hidden text-gray-300 mx-auto" />
              </>
            )}
          </div>
        ))}
      </div>
      <p className="text-xs text-gray-500 mt-3 text-center">
        1 bote de 20 litros ÷ ½ litro por vaso = 40 vasos medianos
      </p>
    </div>
  );
}

export default function Guia({ tema, claro }: { tema: string; claro?: boolean }) {
  const [abierta, setAbierta] = useState(false);
  const t = TEMAS[tema];
  if (!t) return null;

  return (
    <>
      <button
        onClick={() => setAbierta(true)}
        className={`inline-flex items-center gap-1.5 text-sm font-medium hover:underline ${
          claro ? "text-white/90" : ""
        }`}
        style={claro ? undefined : { color: ROSA }}
      >
        <HelpCircle size={16} />
        {t.boton}
      </button>

      {abierta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          <div className="absolute inset-0 bg-black/50" onClick={() => setAbierta(false)} />
          <div className="relative w-full max-w-5xl max-h-full bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div
              className="px-6 sm:px-8 py-6 text-white relative"
              style={{ background: `linear-gradient(120deg, ${ROSA} 0%, #7a0b4c 100%)` }}
            >
              <button
                onClick={() => setAbierta(false)}
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
              >
                <X size={18} />
              </button>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/70">
                Guía paso a paso
              </p>
              <h2 className="text-xl sm:text-2xl font-semibold mt-1 pr-10">{t.titulo}</h2>
              <p className="text-sm text-white/85 mt-2 max-w-2xl">{t.resumen}</p>
              <span className="inline-block mt-3 text-xs font-medium bg-white/15 rounded-full px-3 py-1">
                {t.ejemplo}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 space-y-6">
              {t.diagrama && <Diagrama />}

              <div className="space-y-4">
                {t.pasos.map((p, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-1 md:grid-cols-5 gap-4 rounded-2xl border border-gray-100 p-4 sm:p-5"
                  >
                    <div className="md:col-span-3 flex gap-4">
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-semibold shrink-0"
                        style={{ background: ROSA }}
                      >
                        {i + 1}
                      </div>
                      <div className="min-w-0">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold rounded-full px-2.5 py-1 ${
                            p.enApp ? "bg-blue-50 text-blue-700" : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {p.enApp ? <Smartphone size={12} /> : <Monitor size={12} />}
                          {p.enApp ? p.donde : `Panel web · ${p.donde}`}
                        </span>
                        <p className="text-base font-semibold text-gray-900 mt-2">{p.titulo}</p>
                        <p className="text-sm text-gray-600 mt-1">{p.texto}</p>
                        {p.ojo && (
                          <p className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-2 mt-3">
                            {p.ojo}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="md:col-span-2 rounded-xl bg-gray-50 p-3 self-start">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
                        Así se captura
                      </p>
                      <div className="space-y-1.5">
                        {(p.campos || []).map(([k, v]) => (
                          <div
                            key={k}
                            className="flex items-center justify-between gap-3 bg-white rounded-lg border border-gray-100 px-3 py-2"
                          >
                            <span className="text-xs text-gray-400">{k}</span>
                            <span className="text-sm font-medium text-gray-900 text-right">
                              {v}
                            </span>
                          </div>
                        ))}
                      </div>
                      {p.tabla && (
                        <div className="mt-2 bg-white rounded-lg border border-gray-100 px-3 py-2">
                          <p className="text-xs font-medium text-gray-500 mb-1">
                            {p.tabla.titulo}
                          </p>
                          {p.tabla.filas.map(([k, v]) => (
                            <div
                              key={k}
                              className="flex justify-between gap-3 py-1 border-t border-gray-50 text-sm"
                            >
                              <span className="text-gray-700">{k}</span>
                              <span className="font-medium text-gray-900">{v}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-sm text-gray-600 bg-gray-50 rounded-2xl p-4">{t.cierre}</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
