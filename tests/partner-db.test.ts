import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
const users = ['admin', 'a', 'b', 'c']
const asUser = async (id: string) => {
  await db.exec('reset role; set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id])
}
const invite = async (from: string, to: string) => {
  await asUser(from)
  const result = await db.query<{ id: string }>('select public.partner_invite($1) as id', [`${to}@example.invalid`])
  return result.rows[0].id
}
const accept = async (recipient: string, id: string) => {
  await asUser(recipient)
  await db.query('select public.partner_accept($1)', [id])
}
const partnerRows = async (table: 'docs' | 'files', owner: string) =>
  (await db.query(`select * from public.${table} where owner_id = $1`, [owner])).rows

before(async () => {
  await db.exec(`
    create role authenticated noinherit;
    create role anonymous noinherit;
    create schema auth;
    grant usage on schema auth to authenticated;
    create table auth."user" (id text primary key, email text unique not null, name text);
    create function auth.uid() returns text language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '') $$;
  `)
  for (const file of [
    '20261215180000_create_profiles.sql',
    '20261215180100_create_user_data.sql',
    '20261230113000_partner_connections.sql',
  ]) await db.exec(await readFile(`migrations/${file}`, 'utf8'))
  for (const id of users) {
    await db.query('insert into auth."user" (id, email, name) values ($1, $2, $3)', [id, `${id}@example.invalid`, `User ${id}`])
    await db.query('insert into public.profiles (id, email, username) values ($1, $2, $3)', [id, `${id}@example.invalid`, `User ${id}`])
    await db.query('insert into public.docs (owner_id, key, body) values ($1, $2, $3)', [id, 'data-main', `private-${id}`])
    await db.query('insert into public.files (owner_id, id, data) values ($1, $2, $3)', [id, 'same-file-id', `private-file-${id}`])
  }
})
beforeEach(async () => {
  await db.exec('reset role; delete from public.partner_connections; update public.profiles set enabled = true')
})
after(async () => { await db.close() })

test('pending invitations do not grant data access and only the recipient can accept', async () => {
  const id = await invite('a', 'b')
  assert.equal((await partnerRows('docs', 'b')).length, 0)
  assert.equal((await partnerRows('files', 'b')).length, 0)
  await assert.rejects(db.query('select public.partner_accept($1)', [id]), /cannot be accepted/)
  await asUser('c')
  await assert.rejects(db.query('select public.partner_accept($1)', [id]), /cannot be accepted/)
  assert.equal((await db.query('select * from public.get_partner_connection()')).rows.length, 0)
  await asUser('b')
  assert.equal((await partnerRows('docs', 'a')).length, 0)
  await accept('b', id)
  assert.equal((await partnerRows('docs', 'a')).length, 1)
})

test('accepted connections grant reciprocal reads, including files, but not access to unrelated accounts', async () => {
  const id = await invite('a', 'b')
  await accept('b', id)
  assert.equal((await partnerRows('docs', 'a')).length, 1)
  assert.equal((await partnerRows('files', 'a')).length, 1)
  await asUser('a')
  assert.equal((await partnerRows('docs', 'b')).length, 1)
  assert.equal((await partnerRows('files', 'b')).length, 1)
  assert.equal((await partnerRows('docs', 'c')).length, 0)
  const own = await db.query<{ body: string }>("select body from public.docs where owner_id = 'a' and key = 'data-main'")
  assert.equal(own.rows[0].body, 'private-a')
  const ownFile = await db.query<{ data: string }>("select data from public.files where owner_id = 'a' and id = 'same-file-id'")
  assert.equal(ownFile.rows[0].data, 'private-file-a')
  await asUser('admin')
  assert.equal((await partnerRows('docs', 'a')).length, 0)
  assert.equal((await partnerRows('files', 'b')).length, 0)
})

test('partner writes, deletes and upserts are denied by the database', async () => {
  const id = await invite('a', 'b')
  await accept('b', id)
  assert.equal((await db.query("update public.docs set body = 'changed' where owner_id = 'a' returning key")).rows.length, 0)
  assert.equal((await db.query("delete from public.docs where owner_id = 'a' returning key")).rows.length, 0)
  assert.equal((await db.query("update public.files set data = 'changed' where owner_id = 'a' returning id")).rows.length, 0)
  assert.equal((await db.query("delete from public.files where owner_id = 'a' returning id")).rows.length, 0)
  await assert.rejects(db.query("insert into public.docs (owner_id, key, body) values ('a', 'new', 'changed')"), /row-level security/)
  await assert.rejects(db.query("insert into public.files (owner_id, id, data) values ('a', 'new', 'changed')"), /row-level security/)
  await assert.rejects(db.query("insert into public.docs (owner_id, key, body) values ('a', 'data-main', 'changed') on conflict (owner_id, key) do update set body = excluded.body"), /row-level security/)
  await assert.rejects(db.query("insert into public.files (owner_id, id, data) values ('a', 'same-file-id', 'changed') on conflict (owner_id, id) do update set data = excluded.data"), /row-level security/)
  const rows = await db.query<{ body: string }>("select body from public.docs where owner_id = 'a'")
  assert.equal(rows.rows[0].body, 'private-a')
})

test('linking preserves owner writes to both data and files', async () => {
  const id = await invite('a', 'b')
  await accept('b', id)
  await db.query("insert into public.docs (owner_id, key, body) values ('b', 'own-write', 'original') on conflict (owner_id, key) do update set body = excluded.body")
  await db.query("insert into public.files (owner_id, id, data) values ('b', 'own-write', 'original') on conflict (owner_id, id) do update set data = excluded.data")
  assert.equal((await db.query("update public.docs set body = 'updated' where owner_id = 'b' and key = 'own-write' returning body")).rows.length, 1)
  assert.equal((await db.query("update public.files set data = 'updated' where owner_id = 'b' and id = 'own-write' returning data")).rows.length, 1)
  assert.equal((await db.query("delete from public.docs where owner_id = 'b' and key = 'own-write' returning key")).rows.length, 1)
  assert.equal((await db.query("delete from public.files where owner_id = 'b' and id = 'own-write' returning id")).rows.length, 1)
})

test('only participants can cancel or decline pending invitations', async () => {
  const id = await invite('a', 'b')
  await asUser('c')
  await assert.rejects(db.query('select public.partner_unlink($1)', [id]), /cannot be removed/)
  await asUser('b')
  await db.query('select public.partner_unlink($1)', [id])
  assert.equal((await db.query('select * from public.get_partner_connection()')).rows.length, 0)
  const next = await invite('a', 'b')
  await asUser('a')
  await db.query('select public.partner_unlink($1)', [next])
  assert.equal((await partnerRows('docs', 'b')).length, 0)
})

test('clients cannot bypass invitation RPCs with direct relationship writes', async () => {
  await asUser('a')
  await assert.rejects(db.query("insert into public.partner_connections (sender_id, recipient_id, status) values ('a', 'b', 'accepted')"), /permission denied/)
  const id = await invite('a', 'b')
  await assert.rejects(db.query("update public.partner_connections set status = 'accepted' where id = $1", [id]), /permission denied/)
  await assert.rejects(db.query('delete from public.partner_connections where id = $1', [id]), /permission denied/)
  await db.exec('reset role; set role anonymous')
  await assert.rejects(db.query("select public.partner_invite('b@example.invalid')"), /permission denied/)
})

for (const participant of ['a', 'b']) {
  test(`${participant} can unlink and revoke reciprocal reads immediately`, async () => {
    const id = await invite('a', 'b')
    await accept('b', id)
    await asUser(participant)
    await db.query('select public.partner_unlink($1)', [id])
    await asUser('a')
    assert.equal((await partnerRows('docs', 'b')).length, 0)
    assert.equal((await partnerRows('files', 'b')).length, 0)
    await asUser('b')
    assert.equal((await partnerRows('docs', 'a')).length, 0)
    assert.equal((await db.query('select * from public.get_partner_connection()')).rows.length, 0)
  })
}

test('disabled participants lose shared reads without preventing the other person from unlinking', async () => {
  const id = await invite('a', 'b')
  await accept('b', id)
  await db.exec("reset role; update public.profiles set enabled = false where id = 'b'")
  await asUser('a')
  assert.equal((await partnerRows('docs', 'b')).length, 0)
  const row = await db.query<{ partner_enabled: boolean }>('select * from public.get_partner_connection()')
  assert.equal(row.rows[0].partner_enabled, false)
  await asUser('b')
  assert.equal((await partnerRows('docs', 'a')).length, 0)
  assert.equal((await partnerRows('docs', 'b')).length, 0)
  await assert.rejects(db.query('select public.partner_unlink($1)', [id]), /enabled account/)
  await asUser('a')
  await db.query('select public.partner_unlink($1)', [id])
})

test('each account has only one pending or accepted connection, with self-invites rejected', async () => {
  await asUser('a')
  await assert.rejects(db.query("select public.partner_invite('a@example.invalid')"), /own account/)
  await assert.rejects(db.query("select public.partner_invite('missing@example.invalid')"), /existing enabled account/)
  const id = await invite('a', 'b')
  await assert.rejects(invite('b', 'a'), /already has/)
  await assert.rejects(invite('c', 'a'), /already has/)
  await asUser('a')
  await db.query('select public.partner_unlink($1)', [id])
  assert.ok(await invite('a', 'c'))
})

test('auth name and confirmed email updates synchronize account rows without changing admin flags', async () => {
  await db.exec('reset role')
  await db.query('update auth."user" set name = $1, email = $2 where id = $3', ['Updated name', 'updated@example.invalid', 'c'])
  await asUser('c')
  await db.query('select public.sync_account_profile()')
  const row = await db.query<{ username: string; email: string; is_admin: boolean }>("select username, email, is_admin from public.profiles where id = 'c'")
  assert.equal(row.rows[0].username, 'Updated name')
  assert.equal(row.rows[0].email, 'updated@example.invalid')
  assert.equal(row.rows[0].is_admin, false)
})
