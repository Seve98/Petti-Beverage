import "server-only";
import { ShoppingCart, Euro, Package, Users } from "lucide-react";
import { sql } from "@/lib/db";

export async function getAdminStats() {
  const [[ordini], [prodotti]] = await Promise.all([
    sql<{ totale: number; fatturato: number; clienti: number }[]>`
      select count(*)::int                          as totale,
             coalesce(sum(total_amount), 0)::float8  as fatturato,
             count(distinct customer_email)::int     as clienti
      from orders
    `,
    sql<{ attivi: number }[]>`select count(*)::int as attivi from prodotti where attivo = true`,
  ]);

  return [
    {
      label: "Ordini Totali",
      value: String(ordini.totale),
      icon: ShoppingCart,
      color: "text-blue-400",
    },
    {
      label: "Entrate Totali",
      value: `€${ordini.fatturato.toLocaleString("it-IT", { minimumFractionDigits: 2 })}`,
      icon: Euro,
      color: "text-gold",
    },
    {
      label: "Prodotti Attivi",
      value: String(prodotti.attivi),
      icon: Package,
      color: "text-purple-400",
    },
    {
      label: "Clienti Unici",
      value: String(ordini.clienti),
      icon: Users,
      color: "text-orange-400",
    },
  ];
}
