import { getAdminStats } from "@/lib/dal/admin-stats";
import { getCategorie, getOrdini } from "@/lib/dal/admin";
import { Sidebar } from "@/components/admin/Sidebar";
import DashboardHeader from "@/components/admin/DashboardHeader";
import { StatCard } from "@/components/admin/StatsCard";
import OrdersList from "@/components/admin/OrderList";

export const revalidate = 0;
export const dynamic = "force-dynamic"; // Forza Next.js a non usare cache statica

export default async function AdminDashboard() {
  const [stats, categorie, recentOrders] = await Promise.all([
    getAdminStats(),
    getCategorie(),
    getOrdini(20),
  ]);

  return (
    <div className="min-h-screen bg-black flex text-white font-sans">
      {/* Sidebar fissa a sinistra */}
      <Sidebar />

      <main className="flex-1 p-4 md:p-10 overflow-y-auto mt-10 md:mt-0">
        {/* Intestazione */}
        <DashboardHeader categorie={categorie} />

        {/* Griglia Statistiche */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {stats.map((stat, i) => (
            <StatCard key={i} {...stat} />
          ))}
        </div>

        {/* Sezione Gestione Ordini */}
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-3xl text-gold italic">
                Gestione Ordini
              </h2>
              <p className="text-gray-500 text-[10px] uppercase tracking-widest mt-1">
                Monitora e aggiorna lo stato delle spedizioni in tempo reale
              </p>
            </div>
          </div>

          {/* Lista degli ordini (Client Component per l'interattività) */}
          <OrdersList initialOrders={recentOrders} />
        </div>
      </main>
    </div>
  );
}
