import { headers } from "next/headers";

/** Vero se l'header Authorization contiene le credenziali Basic dell'admin. */
export function credenzialiAdminValide(authHeader: string | null) {
  const user = process.env.ADMIN_USER;
  const pass = process.env.ADMIN_PASS;
  if (!authHeader || !user || !pass) return false;
  const [schema, valore] = authHeader.split(" ");
  if (schema !== "Basic" || !valore) return false;
  const decodificato = Buffer.from(valore, "base64").toString();
  const sep = decodificato.indexOf(":");
  if (sep < 0) return false;
  return decodificato.slice(0, sep) === user && decodificato.slice(sep + 1) === pass;
}

/**
 * Le Server Action si possono chiamare con una POST anche fuori da /admin,
 * dove il middleware non controlla: ognuna verifica da sé le credenziali.
 */
export async function richiediAdmin() {
  const h = await headers();
  if (!credenzialiAdminValide(h.get("authorization"))) {
    throw new Error("Non autorizzato");
  }
}
