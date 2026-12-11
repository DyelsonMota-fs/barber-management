// Testes de permissões e isolamento no banco, com PGlite e as migrations reais.
// Simula os grants padrão do Supabase (anon/authenticated recebem EXECUTE em funções do schema public)
// e NÃO reaplica os revokes das migrations: o teste valida o que as migrations deixam em vigor.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../supabase/migrations");

let db;

async function asRole(role, userId, fn) {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${userId ?? ""}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);");
  }
}

async function errorOf(fn) {
  try {
    await fn();
    return null;
  } catch (error) {
    return error;
  }
}

async function canExecute(role, signature) {
  const { rows } = await db.query("select has_function_privilege($1, $2::regprocedure, 'EXECUTE') as ok", [role, signature]);
  return rows[0].ok;
}

before(async () => {
  db = await PGlite.create({ extensions: { btree_gist } });

  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (
      id uuid primary key default gen_random_uuid(),
      email text,
      raw_user_meta_data jsonb default '{}'::jsonb,
      created_at timestamptz default now()
    );
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid, metadata jsonb);
    alter table storage.objects enable row level security;

    grant usage on schema public, auth, storage to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `);

  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    // PGlite não inclui pgcrypto; a migration só cria a extensão, sem usar suas funções.
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8")
      .replace(/create extension if not exists pgcrypto;?/gi, "");
    await db.exec(sql);
  }
});

after(async () => {
  await db?.close();
});

test("funções internas de comissão e histórico não são executáveis por anon nem authenticated", async () => {
  const internal = [
    "public.sync_appointment_commission(uuid)",
    "public.resolve_commission_percentage(uuid, uuid)",
    "public.trigger_commission_from_appointment()",
    "public.trigger_commission_from_payment()",
    "public.record_appointment_history()",
  ];
  for (const signature of internal) {
    assert.equal(await canExecute("anon", signature), false, `anon executa ${signature}`);
    assert.equal(await canExecute("authenticated", signature), false, `authenticated executa ${signature}`);
  }
});

test("funções administrativas de comissão são negadas a anon e liberadas a authenticated", async () => {
  const admin = [
    "public.save_commission_rule(uuid, uuid, numeric)",
    "public.set_barber_commission(uuid, numeric)",
    "public.set_default_commission(numeric)",
    "public.register_commission_payout(uuid, uuid[], public.payment_method, text)",
  ];
  for (const signature of admin) {
    assert.equal(await canExecute("anon", signature), false, `anon executa ${signature}`);
    assert.equal(await canExecute("authenticated", signature), true, `authenticated sem EXECUTE em ${signature}`);
  }
});

test("cadastro de cliente vincula o cliente existente com o mesmo e-mail em vez de falhar", async () => {
  await db.query(
    "insert into public.clients (name, phone, email) values ('Cliente Antigo', '11999990000', 'antigo@t.test')",
  );
  const error = await errorOf(() =>
    db.query(
      `insert into auth.users (email, raw_user_meta_data) values ('antigo@t.test',
       '{"account_type":"client","full_name":"Cliente Antigo","phone":"11999990000"}')`,
    ),
  );
  assert.equal(error, null);
  const { rows } = await db.query(
    `select c.profile_id = u.id as linked, (select count(*) from public.clients where lower(email) = 'antigo@t.test')::int as total
     from public.clients c join auth.users u on u.email = 'antigo@t.test' where c.email = 'antigo@t.test'`,
  );
  assert.deepEqual(rows[0], { linked: true, total: 1 });
});

test("barbeiro lê somente os próprios agendamentos e não altera os de outro", async () => {
  const barberA = (await db.query("insert into auth.users (email) values ('a@t.test') returning id")).rows[0].id;
  await db.query("update public.profiles set role = 'barber', active = true where id = $1", [barberA]);
  const barberB = (await db.query("insert into auth.users (email) values ('b@t.test') returning id")).rows[0].id;
  await db.query("update public.profiles set role = 'barber', active = true where id = $1", [barberB]);

  const barber1 = (await db.query(
    "insert into public.barbers (display_name, profile_id, active) values ('Barbeiro A', $1, true) returning id", [barberA]
  )).rows[0].id;
  const barber2 = (await db.query(
    "insert into public.barbers (display_name, profile_id, active) values ('Barbeiro B', $1, true) returning id", [barberB]
  )).rows[0].id;
  const service = (await db.query(
    "insert into public.services (name, price, duration_minutes, active) values ('Corte', 50, 30, true) returning id"
  )).rows[0].id;
  const client = (await db.query("insert into public.clients (name, phone) values ('Cliente', '81977770001') returning id")).rows[0].id;

  for (const [barber, hour] of [[barber1, 9], [barber2, 10]]) {
    await db.query(
      `insert into public.appointments (client_id, barber_id, service_id, start_at, end_at,
         service_name_snapshot, price_snapshot, duration_snapshot_minutes)
       values ($1, $2, $3, now() + make_interval(days => 1, hours => $4),
               now() + make_interval(days => 1, hours => $4) + interval '30 minutes', 'Corte', 50, 30)`,
      [client, barber, service, hour]
    );
  }

  const visible = await asRole("authenticated", barberA, () =>
    db.query("select barber_id from public.appointments")
  );
  assert.ok(visible.rows.length >= 1, "barbeiro A não vê o próprio agendamento");
  assert.ok(visible.rows.every((r) => r.barber_id === barber1), "barbeiro A viu agendamento de outro barbeiro");

  const otherUpdate = await asRole("authenticated", barberA, () =>
    db.query("update public.appointments set status = 'completed' where barber_id = $1 returning id", [barber2])
  );
  assert.equal(otherUpdate.rows.length, 0, "barbeiro A alterou agendamento de outro barbeiro");

  const payout = await asRole("authenticated", barberA, () =>
    errorOf(() => db.query("select public.register_commission_payout($1, '{}'::uuid[], 'pix', null)", [barber1]))
  );
  assert.equal(payout?.code, "42501", "barbeiro A registrou repasse");
});

test("produto vinculado baixa estoque, compõe o total e gera comissão ao quitar o atendimento", async () => {
  const barber = (await db.query(
    "insert into public.barbers (display_name, active) values ('Barbeiro Produto', true) returning id"
  )).rows[0].id;
  const service = (await db.query(
    "insert into public.services (name, price, duration_minutes, active) values ('Barba', 50, 30, true) returning id"
  )).rows[0].id;
  const client = (await db.query("insert into public.clients (name, phone) values ('Cliente Prod', '81977770002') returning id")).rows[0].id;
  const product = (await db.query(
    "insert into public.products (name, price, stock_quantity) values ('Pomada', 20, 5) returning id"
  )).rows[0].id;
  await db.query("update public.business_settings set default_product_commission_percentage = 10");
  const appointment = (await db.query(
    `insert into public.appointments (client_id, barber_id, service_id, start_at, end_at,
       service_name_snapshot, price_snapshot, duration_snapshot_minutes)
     values ($1, $2, $3, now() + interval '5 days', now() + interval '5 days 30 minutes', 'Barba', 50, 30)
     returning id`,
    [client, barber, service]
  )).rows[0].id;

  const stock = async () => (await db.query("select stock_quantity from public.products where id = $1", [product])).rows[0].stock_quantity;
  const total = async () => (await db.query("select products_total from public.appointments where id = $1", [appointment])).rows[0].products_total;

  const line = (await db.query(
    `insert into public.appointment_products (appointment_id, product_id, product_name_snapshot, unit_price_snapshot, quantity)
     values ($1, $2, 'Pomada', 20, 2) returning id`,
    [appointment, product]
  )).rows[0].id;
  assert.equal(await stock(), 3, "estoque não foi baixado ao vincular");
  assert.equal(Number(await total()), 40, "total do atendimento não incluiu o produto");

  const tooMany = await errorOf(() => db.query(
    `insert into public.appointment_products (appointment_id, product_id, product_name_snapshot, unit_price_snapshot, quantity)
     values ($1, $2, 'Pomada', 20, 4)`,
    [appointment, product]
  ));
  assert.match(tooMany?.message ?? "", /Estoque insuficiente/, "vinculou além do estoque disponível");

  await db.query("delete from public.appointment_products where id = $1", [line]);
  assert.equal(await stock(), 5, "estoque não foi devolvido ao remover o produto");
  assert.equal(Number(await total()), 0, "total não voltou a zero ao remover o produto");

  await db.query(
    `insert into public.appointment_products (appointment_id, product_id, product_name_snapshot, unit_price_snapshot, quantity)
     values ($1, $2, 'Pomada', 20, 2)`,
    [appointment, product]
  );
  await db.query("update public.appointments set status = 'cancelled' where id = $1", [appointment]);
  assert.equal(await stock(), 5, "cancelar o atendimento não devolveu o estoque");

  const reopened = await errorOf(() => db.query("update public.appointments set status = 'confirmed' where id = $1", [appointment]));
  assert.equal(reopened, null, "reabrir o atendimento falhou");
  assert.equal(await stock(), 3, "reabrir o atendimento não baixou o estoque novamente");

  await db.query(
    "insert into public.payments (appointment_id, method, status, amount, paid_at) values ($1, 'pix', 'paid', 90, now())",
    [appointment]
  );
  await db.query("update public.appointments set status = 'completed' where id = $1", [appointment]);
  const { rows } = await db.query(
    "select commission_amount from public.commissions where appointment_id = $1 and status = 'pending'",
    [appointment]
  );
  const pct = (await db.query("select public.resolve_commission_percentage($1, $2) as pct", [barber, service])).rows[0].pct;
  const expected = Number((Math.round(50 * Number(pct)) / 100 + 4).toFixed(2));
  assert.equal(rows.length, 1, "comissão não foi gerada ao quitar o atendimento");
  assert.equal(Number(rows[0].commission_amount), expected, "comissão ignorou o percentual do produto");
});

test("usuário não promove o próprio perfil a administrador", async () => {
  const user = (await db.query("insert into auth.users (email) values ('x@t.test') returning id")).rows[0].id;
  await db.query("update public.profiles set role = 'barber', active = true where id = $1", [user]);
  await asRole("authenticated", user, () =>
    errorOf(() => db.query("update public.profiles set role = 'admin' where id = $1", [user]))
  );
  const { rows } = await db.query("select role from public.profiles where id = $1", [user]);
  assert.equal(rows[0].role, "barber");
});
