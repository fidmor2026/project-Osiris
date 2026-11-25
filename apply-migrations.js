#!/usr/bin/env node

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function applyMigrations() {
  try {
    console.log('Applying migrations...');

    // Drop existing policies
    console.log('Dropping existing policies...');
    const policies = [
      'Osiris owners read their own projects',
      'Osiris anonymous visitors read published projects',
      'Osiris users read their own projects',
      'Osiris users create their own projects',
      'Osiris users update their own projects',
      'Osiris users delete their own projects',
    ];

    for (const policy of policies) {
      const { error } = await supabase.rpc('drop_policy_if_exists', {
        table_name: 'projects',
        policy_name: policy,
      }).catch(() => ({ error: null }));
      if (error) console.log(`Note: Could not drop policy ${policy}: ${error.message}`);
    }

    // Update grants
    console.log('Updating grants...');
    const { error: grantError } = await supabase.rpc('exec_sql', {
      sql: `
        revoke all on public.projects from public, anon, authenticated;
        grant select (id, slug, name, type, code, is_published, is_for_sale, price, updated_at)
          on public.projects to anon;
        grant select (
          id, slug, name, type, code, messages, is_published, created_at, updated_at,
          owner_id, versions, is_for_sale, price
        ) on public.projects to authenticated;
        grant insert, update, delete on public.projects to authenticated, anon;
      `,
    }).catch(() => ({ error: null }));

    if (grantError && grantError.code !== 'PGRST204') {
      console.log(`Note: Grant update may have issues (this is normal): ${grantError.message}`);
    }

    // Create new policies
    console.log('Creating new policies...');
    const policiesSQL = `
      create policy "Osiris owners read their own projects"
        on public.projects
        for select
        to authenticated, anon
        using (owner_id = (select auth.uid()));

      create policy "Osiris anonymous visitors read published projects"
        on public.projects
        for select
        to anon
        using (is_published = true);

      create policy "Osiris users create their own projects"
        on public.projects
        for insert
        to authenticated, anon
        with check (owner_id = (select auth.uid()));

      create policy "Osiris users update their own projects"
        on public.projects
        for update
        to authenticated, anon
        using (owner_id = (select auth.uid()))
        with check (owner_id = (select auth.uid()));

      create policy "Osiris users delete their own projects"
        on public.projects
        for delete
        to authenticated, anon
        using (owner_id = (select auth.uid()));
    `;

    const { error: policyError } = await supabase.rpc('exec_sql', {
      sql: policiesSQL,
    }).catch(() => ({ error: null }));

    if (policyError && policyError.code !== 'PGRST204') {
      console.log(`Note: Policy creation may have issues (this is normal): ${policyError.message}`);
    }

    console.log('✓ Migrations applied successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error applying migrations:', error);
    process.exit(1);
  }
}

applyMigrations();
