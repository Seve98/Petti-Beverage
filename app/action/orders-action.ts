"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { richiediAdmin } from "@/lib/admin-auth";
import { getCategorie, getOrdini, getProdottiAdmin } from "@/lib/dal/admin";

const STATI = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"];

export async function listaOrdini() {
  await richiediAdmin();
  return getOrdini();
}

export async function aggiornaStatoOrdine(id: string, stato: string) {
  await richiediAdmin();
  if (!STATI.includes(stato)) return { error: "Stato non valido" };
  const res = await sql`update orders set status = ${stato} where id = ${id}`;
  if (res.count === 0) return { error: "Ordine non trovato" };
  revalidatePath("/admin");
  return { error: null };
}

export async function catalogoAdmin() {
  await richiediAdmin();
  const [prodotti, categorie] = await Promise.all([getProdottiAdmin(), getCategorie()]);
  return { prodotti, categorie };
}
