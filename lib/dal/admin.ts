import "server-only";
import { sql } from "@/lib/db";

/** Categorie per il form "Aggiungi bottiglia": quelle già usate dai prodotti. */
export async function getCategorie() {
  const rows = await sql<{ nome: string }[]>`
    select distinct categoria as nome from prodotti
    where categoria is not null and categoria <> ''
    order by nome
  `;
  return [...rows];
}

export async function getOrdini(limit?: number) {
  const rows = await sql`
    select * from orders
    order by created_at desc
    ${limit ? sql`limit ${limit}` : sql``}
  `;
  return [...rows];
}

export async function getProdottiAdmin() {
  const rows = await sql`select * from prodotti order by creato_il desc`;
  return [...rows];
}
