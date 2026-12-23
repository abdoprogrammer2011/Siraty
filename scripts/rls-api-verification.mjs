import { createClient } from '@supabase/supabase-js';

const required = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'TEST_USER_A_EMAIL',
  'TEST_USER_A_PASSWORD',
  'TEST_USER_B_EMAIL',
  'TEST_USER_B_PASSWORD',
];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing verification environment variables: ${missing.join(', ')}`);
  process.exit(2);
}

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const a = createClient(url, anonKey);
const b = createClient(url, anonKey);

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

async function signIn(client, emailKey, passwordKey) {
  const { data, error } = await client.auth.signInWithPassword({
    email: process.env[emailKey],
    password: process.env[passwordKey],
  });
  if (error) throw error;
  return data.user;
}

const userA = await signIn(a, 'TEST_USER_A_EMAIL', 'TEST_USER_A_PASSWORD');
const userB = await signIn(b, 'TEST_USER_B_EMAIL', 'TEST_USER_B_PASSWORD');
assert(userA.id !== userB.id, 'Test users must be distinct');

const suffix = Date.now().toString().slice(-8);
const { data: pageA, error: pageCreateError } = await a
  .from('siraty_pages')
  .insert({
    user_id: userA.id,
    username: `rlsa${suffix}`,
    display_name: 'RLS verification A',
    is_published: false,
  })
  .select('id')
  .single();
if (pageCreateError) throw pageCreateError;

const { data: pageB, error: pageBCreateError } = await b
  .from('siraty_pages')
  .insert({
    user_id: userB.id,
    username: `rlsb${suffix}`,
    display_name: 'RLS verification B',
    is_published: false,
  })
  .select('id')
  .single();
if (pageBCreateError) throw pageBCreateError;

const { data: lead, error: leadError } = await b
  .from('leads')
  .insert({
    page_id: pageA.id,
    name: 'Cross-user verification',
    message: 'Negative test',
    consent: true,
    honeypot: '',
    idempotency_key: `rls-${suffix}`,
  })
  .select('id')
  .single();
if (leadError) throw leadError;

const { data: crossLeads } = await b
  .from('leads')
  .select('id')
  .eq('page_id', pageA.id);
assert((crossLeads ?? []).length === 0, 'user_b read cross-user leads');

const { data: upgradeA, error: upgradeError } = await a
  .from('upgrade_requests')
  .insert({
    user_id: userA.id,
    plan_cycle: 'monthly',
    payment_method: 'instapay',
    reference_number: `RLS-${suffix}`,
    amount_egp: 79,
  })
  .select('id')
  .single();
if (upgradeError) throw upgradeError;

const { data: crossUpgrades } = await b
  .from('upgrade_requests')
  .select('id')
  .eq('user_id', userA.id);
assert((crossUpgrades ?? []).length === 0, 'user_b read cross-user upgrade requests');

const { data: crossPages } = await b
  .from('siraty_pages')
  .select('id')
  .eq('id', pageA.id);
assert((crossPages ?? []).length === 0, 'user_b read private user_a page');

const foreignUpdate = await b
  .from('siraty_pages')
  .update({ display_name: 'tampered' })
  .eq('id', pageA.id);
assert(foreignUpdate.error !== null, 'user_b updated user_a page');

const foreignDelete = await b
  .from('siraty_pages')
  .delete()
  .eq('id', pageA.id);
assert(foreignDelete.error !== null, 'user_b deleted user_a page');

const sensitiveUpdate = await a
  .from('accounts')
  .update({ plan: 'pro', is_verified: true })
  .eq('id', userA.id);
assert(sensitiveUpdate.error === null, 'account update request unexpectedly failed');
const { data: accountAfter } = await a
  .from('accounts')
  .select('plan,is_verified')
  .eq('id', userA.id)
  .single();
assert(accountAfter?.plan !== 'pro' || accountAfter?.is_verified !== true, 'client tampered sensitive account fields');

const pageBanUpdate = await a
  .from('siraty_pages')
  .update({ is_banned: true })
  .eq('id', pageA.id);
assert(pageBanUpdate.error === null, 'owner ban update request unexpectedly failed');
const { data: pageAfterBan } = await a
  .from('siraty_pages')
  .select('is_banned')
  .eq('id', pageA.id)
  .single();
assert(pageAfterBan?.is_banned === false, 'owner tampered is_banned');

if (pageA && pageB) {
  const { data: publishedA } = await a
    .from('siraty_pages')
    .update({ is_published: true })
    .eq('id', pageA.id)
    .select('id')
    .single();
  if (publishedA) {
    for (let i = 0; i < 15; i += 1) {
      await a.rpc('record_page_event', {
        p_page_id: pageA.id,
        p_event_type: 'view',
        p_referrer: null,
      });
    }
    const { count } = await a
      .from('page_events')
      .select('id', { count: 'exact', head: true })
      .eq('page_id', pageA.id)
      .gte('created_at', new Date(Date.now() - 10_000).toISOString());
    assert((count ?? 0) <= 10, `page_events throttle accepted ${count} events in 10 seconds`);
  }
}

const receiptName = `${userA.id}/rls-${suffix}.txt`;
const upload = await a.storage.from('receipts').upload(receiptName, 'not-a-valid-receipt', {
  contentType: 'text/plain',
  upsert: false,
});
assert(upload.error !== null, 'text/plain receipt upload was accepted');
const foreignSigned = await b.storage.from('receipts').createSignedUrl(receiptName, 300);
assert(foreignSigned.error !== null, 'user_b created signed URL for user_a receipt');

console.log(JSON.stringify({
  ok: true,
  users: [userA.id, userB.id],
  pageA: pageA.id,
  pageB: pageB.id,
  lead: lead.id,
  upgrade: upgradeA.id,
}, null, 2));
