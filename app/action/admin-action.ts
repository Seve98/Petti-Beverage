"use server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { richiediAdmin } from "@/lib/admin-auth";

// In produzione UPLOAD_DIR punta alla cartella servita da Nginx su /uploads.
// In sviluppo i file finiscono in public/uploads, servita da `next dev`.
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "public", "uploads");
const ESTENSIONI = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"]);
const MAX_BYTE = 8 * 1024 * 1024;

export async function upsertProduct(formData: FormData) {
  await richiediAdmin();

  const imageFile = formData.get("immagine") as File | null;
  let immagine_url = "";

  // 1. Salvataggio dell'immagine (se l'utente ha caricato un file)
  if (imageFile && imageFile.size > 0) {
    const ext = path.extname(imageFile.name).toLowerCase();
    if (!ESTENSIONI.has(ext) || !imageFile.type.startsWith("image/")) {
      return { success: false, error: "Formato immagine non supportato." };
    }
    if (imageFile.size > MAX_BYTE) {
      return { success: false, error: "Immagine troppo grande (max 8 MB)." };
    }

    // Nome pulito: niente spazi, accenti o caratteri che complicano l'URL
    const base = path
      .basename(imageFile.name, path.extname(imageFile.name))
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^\w-]+/g, "_")
      .slice(0, 80);
    const nomeFile = `${Date.now()}-${base}${ext}`;

    try {
      const cartella = path.join(UPLOAD_DIR, "bottiglie");
      await mkdir(cartella, { recursive: true });
      await writeFile(path.join(cartella, nomeFile), Buffer.from(await imageFile.arrayBuffer()));
    } catch (err) {
      console.error("Errore salvataggio immagine:", err);
      return { success: false, error: "Errore durante l'upload dell'immagine." };
    }

    immagine_url = `/uploads/bottiglie/${nomeFile}`;
  }

  // 2. Preparazione dati Database
  const nome = formData.get("nome") as string;
  const slug = nome
    .toLowerCase()
    .trim()
    .normalize("NFD") // Rimuove accenti (es. à -> a)
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-");

  // 3. Inserimento nel Database
  try {
    await sql`
      insert into prodotti ${sql({
        nome,
        slug,
        prezzo: parseFloat(formData.get("prezzo") as string),
        categoria: formData.get("categoria") as string,
        stock: parseInt(formData.get("stock") as string) || 0,
        descrizione: (formData.get("descrizione") as string) || null,
        immagine_url: immagine_url || (formData.get("immagine_url_backup") as string) || null,
      })}
    `;
  } catch (error) {
    console.error("Errore DB:", error);
    const duplicato = (error as { code?: string }).code === "23505";
    return {
      success: false,
      error: duplicato
        ? "Esiste già un prodotto con questo nome."
        : "Errore durante il salvataggio dei dati.",
    };
  }

  // Aggiorna sia il catalogo che la dashboard
  revalidatePath("/admin/catalogo");
  revalidatePath("/admin");
  // ...e le pagine pubbliche che mostrano i prodotti
  revalidatePath("/");
  revalidatePath("/catalogo");
  revalidatePath("/promozioni");
  revalidatePath(`/products/${slug}`);
  revalidatePath("/sitemap.xml");

  return { success: true };
}
