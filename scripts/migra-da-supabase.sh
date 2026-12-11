#!/usr/bin/env bash
# Copia prodotti, ordini e foto da Supabase al Postgres della VPS.
# Si può rieseguire: i prodotti vengono aggiornati, gli ordini già presenti restano come sono.
#
# Uso:  scripts/migra-da-supabase.sh root@IP_VPS
# Serve: .env con NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY,
#        foto già scaricate in ../Petti-backup-supabase/storage (vedi README-deploy).
set -euo pipefail

VPS="${1:?Uso: $0 root@IP_VPS}"
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a

BACKUP="../Petti-backup-supabase"
STAMP=$(date +%Y%m%d-%H%M%S)
OUT="$BACKUP/export-$STAMP"
mkdir -p "$OUT"

echo "1/4 Esporto le tabelle da Supabase in $OUT"
for t in prodotti orders; do
  curl -sf "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/$t?select=*" \
    -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
    -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
    -o "$OUT/$t.json"
  echo "   $t: $(python3 -c "import json,sys;print(len(json.load(open(sys.argv[1]))))" "$OUT/$t.json") righe"
done

echo "2/4 Copio schema ed export sulla VPS"
ssh "$VPS" "mkdir -p /root/migrazione"
scp -q db/schema.sql "$OUT/prodotti.json" "$OUT/orders.json" "$VPS:/root/migrazione/"

echo "3/4 Copio le foto in /var/www/petti/uploads"
rsync -a --no-owner --no-group "$BACKUP/storage/" "$VPS:/var/www/petti/uploads/"
ssh "$VPS" "chown -R petti:petti /var/www/petti/uploads && restorecon -R /var/www/petti"

echo "4/4 Importo nel database"
ssh "$VPS" 'bash -s' <<'REMOTE'
set -euo pipefail
cd /root/migrazione
export PGPASSWORD=$(cat /etc/petti/db.pass)
PSQL="psql -h 127.0.0.1 -U petti -d petti -v ON_ERROR_STOP=1 -q"
$PSQL -f schema.sql
$PSQL <<SQL
\set prodotti \`cat prodotti.json\`
\set ordini \`cat orders.json\`

begin;

insert into prodotti (id, creato_il, nome, slug, descrizione, prezzo, categoria, formato,
                      stock, immagine_url, attivo, prezzo_offerta, offerta_ordine)
select id, creato_il, nome, slug, descrizione, prezzo, categoria, formato, stock,
       -- le foto ora stanno sulla VPS: .../storage/v1/object/public/bottiglie/x.webp -> /uploads/bottiglie/x.webp
       regexp_replace(immagine_url, '^https://[^/]+/storage/v1/object/public/', '/uploads/'),
       attivo, prezzo_offerta, offerta_ordine
from json_populate_recordset(null::prodotti, :'prodotti')
on conflict (id) do update set
  nome = excluded.nome, slug = excluded.slug, descrizione = excluded.descrizione,
  prezzo = excluded.prezzo, categoria = excluded.categoria, formato = excluded.formato,
  stock = excluded.stock, immagine_url = excluded.immagine_url, attivo = excluded.attivo,
  prezzo_offerta = excluded.prezzo_offerta, offerta_ordine = excluded.offerta_ordine;

insert into orders
select * from json_populate_recordset(null::orders, :'ordini')
on conflict do nothing;

commit;

select (select count(*) from prodotti) as prodotti,
       (select count(*) from orders)   as ordini,
       (select count(*) from prodotti where immagine_url like 'http%') as foto_ancora_remote;
SQL
REMOTE

echo "Fatto. Export salvato in $OUT"
