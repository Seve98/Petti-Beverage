-- Schema Petti Beverage su PostgreSQL (VPS IONOS).
-- Ricavato dallo schema Supabase del 11/12/2026. Idempotente: si può rieseguire.

create extension if not exists pgcrypto;

create table if not exists prodotti (
  id              uuid primary key default gen_random_uuid(),
  creato_il       timestamptz not null default now(),
  nome            text not null,
  slug            text not null unique,
  descrizione     text,
  prezzo          numeric(10,2) not null default 0,
  categoria       text not null,
  formato         text default '70cl',
  stock           integer default 0,
  immagine_url    text,
  attivo          boolean default true,
  prezzo_offerta  numeric(10,2),
  offerta_ordine  smallint,
  constraint prodotti_prezzo_offerta_positivo
    check (prezzo_offerta is null or prezzo_offerta > 0)
);

create index if not exists prodotti_attivo_creato_idx on prodotti (attivo, creato_il desc);
create index if not exists prodotti_offerta_idx on prodotti (offerta_ordine) where offerta_ordine is not null;

create table if not exists orders (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  -- unique: Stripe può reinviare lo stesso webhook, l'ordine si salva una volta sola
  stripe_session_id  text not null unique,
  customer_name      text,
  customer_email     text,
  shipping_address   jsonb,
  items              jsonb not null default '[]'::jsonb,
  total_amount       numeric(10,2) not null,
  currency           text default 'EUR',
  status             text default 'PAID',
  admin_notes        text
);

create index if not exists orders_created_idx on orders (created_at desc);

-- Tabella presente su Supabase ma mai usata dal codice (0 righe): tenuta per compatibilità.
create table if not exists dettagli_ordine (
  id               uuid primary key default gen_random_uuid(),
  ordine_id        uuid,
  prodotto_id      uuid references prodotti(id),
  quantita         integer not null,
  prezzo_unitario  numeric not null
);
