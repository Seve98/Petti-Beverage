import "server-only";
import postgres from "postgres";

// Un solo pool per processo, anche con l'hot reload di `next dev`.
const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof postgres> };

function crea() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL non configurata nel file .env");
  return postgres(url, {
    max: 5,
    idle_timeout: 30,
    connection: { TimeZone: "UTC" },
    types: {
      // numeric -> number: prezzi e totali arrivano come numeri, come con Supabase
      numeric: {
        to: 1700,
        from: [1700],
        serialize: (x: unknown) => String(x),
        parse: (x: string) => Number(x),
      },
      // timestamptz -> stringa ISO: i componenti client ricevono lo stesso formato di prima
      timestamptz: {
        to: 1184,
        from: [1184],
        serialize: (x: unknown) => (x instanceof Date ? x.toISOString() : String(x)),
        parse: (x: string) => new Date(x).toISOString(),
      },
    },
  });
}

export const sql = globalForDb.sql ?? crea();
if (process.env.NODE_ENV !== "production") globalForDb.sql = sql;
