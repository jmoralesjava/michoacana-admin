"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingBag,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  ChevronRight,
  MapPin,
  Factory,
  UserCheck,
  DollarSign,
  ShoppingCart,
  Receipt, Truck, Star, ClipboardList, ArrowLeftRight, Wallet, Banknote, Undo2, ShoppingBasket, PiggyBank,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { claveDeRuta, puedeVer } from "@/lib/permisos";

const navItems = [
  { href: "/dashboard", label: "Inicio", icon: LayoutDashboard },
  { href: "/dashboard/usuarios", label: "Usuarios", icon: Users },
  { href: "/dashboard/sucursales", label: "Sucursales", icon: MapPin },
  { href: "/dashboard/catalogo", label: "Catálogo", icon: ShoppingBag },
  { href: "/dashboard/insumos", label: "Insumos", icon: Package },
  { href: "/dashboard/compras", label: "Compras", icon: ShoppingBasket },
  { href: "/dashboard/inventario", label: "Inventario", icon: ClipboardList },
  { href: "/dashboard/cuentas", label: "Cuentas", icon: ArrowLeftRight },
  { href: "/dashboard/mermas", label: "Mermas y devoluciones", icon: Undo2 },
  { href: "/dashboard/fabrica", label: "Fábrica", icon: Factory },
  { href: "/dashboard/reportes", label: "Reportes", icon: BarChart3 },
  { href: "/dashboard/utilidades", label: "Utilidades", icon: PiggyBank },
  { href: "/dashboard/asistencia", label: "Asistencia", icon: UserCheck },
  { href: "/dashboard/configuracion", label: "Configuración", icon: Settings },
  { href: "/dashboard/nomina", label: "Nómina", icon: DollarSign },
  { href: "/dashboard/clientes", label: "Clientes", icon: ShoppingCart },
  { href: "/dashboard/cortes", label: "Cortes de caja", icon: Receipt },
  { href: "/dashboard/gastos", label: "Gastos fijos", icon: Wallet },
  { href: "/dashboard/efectivo", label: "Efectivo", icon: Banknote },
  { href: "/dashboard/repartidores", label: "Repartidores", icon: Truck },
  { href: "/dashboard/lealtad", label: "Puntos", icon: Star },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [perfil, setPerfil] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("perfil_admin");
    if (!stored) {
      router.push("/login");
      return;
    }
    const guardado = JSON.parse(stored);
    setPerfil(guardado);
    supabase
      .from("perfiles")
      .select("*")
      .eq("id", guardado.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        if (!data.activo) {
          localStorage.removeItem("perfil_admin");
          router.push("/login");
          return;
        }
        localStorage.setItem("perfil_admin", JSON.stringify(data));
        setPerfil(data);
      });
  }, []);

  const visibles = navItems.filter((item) =>
    puedeVer(perfil, claveDeRuta(item.href)),
  );
  const permitido = puedeVer(perfil, claveDeRuta(pathname));

  async function cerrarSesion() {
    localStorage.removeItem("perfil_admin");
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Overlay móvil */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 h-full w-64 bg-white border-r border-gray-100 z-30 flex flex-col transition-transform duration-300",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gray-900 rounded-lg flex items-center justify-center">
              <span className="text-white text-xs font-bold">AM</span>
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">
                La Auténtica
              </p>
              <p className="text-xs text-gray-400">Michoacana</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {visibles.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  active
                    ? "bg-gray-900 text-white"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900",
                )}
              >
                <Icon size={16} />
                {item.label}
                {active && <ChevronRight size={14} className="ml-auto" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-gray-100">
          <div className="flex items-center gap-3 px-3 py-2 mb-2">
            <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
              <span className="text-xs font-semibold text-gray-600">
                {perfil?.nombre_completo?.charAt(0) || "A"}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {perfil?.nombre_completo || "Administrador"}
              </p>
              <p className="text-xs text-gray-400 capitalize">{perfil?.rol}</p>
            </div>
          </div>
          <button
            onClick={cerrarSesion}
            className="flex items-center gap-3 px-3 py-2 w-full rounded-lg text-sm text-gray-500 hover:bg-gray-50 hover:text-gray-900 transition-colors"
          >
            <LogOut size={16} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Contenido principal */}
      <div className="lg:ml-64 min-h-screen flex flex-col">
        {/* Header móvil */}
        <header className="lg:hidden bg-white border-b border-gray-100 px-4 py-3 flex items-center gap-3 sticky top-0 z-10">
          <button onClick={() => setSidebarOpen(true)}>
            <Menu size={20} className="text-gray-600" />
          </button>
          <span className="text-sm font-semibold text-gray-900">
            La Auténtica Michoacana
          </span>
        </header>

        {/* Página */}
        <main className="flex-1 p-4 lg:p-8">
          {!perfil ? null : permitido ? (
            children
          ) : (
            <div className="max-w-md mx-auto mt-16 bg-white border border-gray-100 rounded-xl p-8 text-center">
              <p className="text-base font-semibold text-gray-900">
                No tienes acceso a este módulo
              </p>
              <p className="text-sm text-gray-500 mt-2">
                Pide a un dueño que te lo active en Usuarios.
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
