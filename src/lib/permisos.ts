export const MODULOS = [
  { clave: "usuarios", label: "Usuarios" },
  { clave: "sucursales", label: "Sucursales" },
  { clave: "catalogo", label: "Catálogo" },
  { clave: "insumos", label: "Insumos" },
  { clave: "compras", label: "Compras" },
  { clave: "inventario", label: "Inventario" },
  { clave: "cuentas", label: "Cuentas" },
  { clave: "mermas", label: "Mermas y devoluciones" },
  { clave: "fabrica", label: "Fábrica" },
  { clave: "reportes", label: "Reportes" },
  { clave: "utilidades", label: "Utilidades" },
  { clave: "asistencia", label: "Asistencia" },
  { clave: "configuracion", label: "Configuración" },
  { clave: "nomina", label: "Nómina" },
  { clave: "clientes", label: "Clientes" },
  { clave: "cortes", label: "Cortes de caja" },
  { clave: "gastos", label: "Gastos fijos" },
  { clave: "efectivo", label: "Efectivo" },
  { clave: "repartidores", label: "Repartidores" },
  { clave: "lealtad", label: "Puntos" },
];

export function claveDeRuta(ruta: string): string | null {
  const partes = ruta.split("/").filter(Boolean);
  return partes[0] === "dashboard" && partes[1] ? partes[1] : null;
}

export function puedeVer(perfil: any, clave: string | null): boolean {
  if (!perfil) return false;
  if (!clave) return true;
  if (perfil.es_dueno) return true;
  if (perfil.rol !== "administrador") return true;
  if (!Array.isArray(perfil.permisos)) return true;
  return perfil.permisos.includes(clave);
}
