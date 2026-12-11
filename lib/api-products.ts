import "server-only";
import { sql } from "@/lib/db";

export interface Product {
  id: string;
  nome: string;
  slug: string;
  prezzo: number;
  immagine_url: string;
  categoria: string;
  descrizione?: string;
  attivo: boolean;
  creato_il: string;
  formato?: string;
  prezzo_offerta?: number | null;
  offerta_ordine?: number | null;
}

/**
 * Recupera i prodotti dal database con filtri opzionali
 */
export async function getProducts(options?: {
  limit?: number;
  category?: string;
  /** Ignorati: l'ordine è sempre dal più recente, come prima della migrazione. */
  orderBy?: string;
  ascending?: boolean;
  onlyActive?: boolean;
}) {
  try {
    const soloAttivi = options?.onlyActive !== false;
    const rows = await sql<Product[]>`
      select * from prodotti
      where true
        ${soloAttivi ? sql`and attivo = true` : sql``}
        ${options?.category ? sql`and categoria = ${options.category}` : sql``}
      order by creato_il desc
      ${options?.limit ? sql`limit ${options.limit}` : sql``}
    `;
    return [...rows];
  } catch (error) {
    console.error("Errore Fetch Prodotti:", (error as Error).message);
    return [];
  }
}

/**
 * Recupera un singolo prodotto tramite slug
 */
export async function getProductBySlug(slug: string) {
  try {
    const [row] = await sql<Product[]>`select * from prodotti where slug = ${slug} limit 1`;
    return row ?? null;
  } catch (error) {
    console.error("Errore Fetch Prodotto:", (error as Error).message);
    return null;
  }
}

/**
 * Prodotti della vetrina offerte, nell'ordine scelto (colonna offerta_ordine).
 * Se la query fallisce restituisce [].
 */
export async function getOfferte() {
  try {
    const rows = await sql<Product[]>`
      select * from prodotti
      where attivo = true and offerta_ordine is not null
      order by offerta_ordine asc
    `;
    return [...rows];
  } catch (error) {
    console.error("Errore Fetch Offerte:", (error as Error).message);
    return [];
  }
}
