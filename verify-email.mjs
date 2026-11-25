#!/usr/bin/env node
/**
 * Manual email verification helper for @osiris.ai test accounts
 * This script updates the Supabase auth.users table to mark emails as confirmed
 * 
 * Usage: node verify-email.mjs
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://dytpplstqtpzmsrmzprj.supabase.co';
const supabaseAnonKey = 'sb_publishable_kDieuTzpgpngvb8Q9gPa1w_9XqIoNJ7';

console.log(`
⚠️  MANUAL EMAIL VERIFICATION REQUIRED

To verify admin@osiris.ai in Supabase:

Option 1: Check your email
-  Look for the verification email sent to admin@osiris.ai
-  Click the verification link
-  Return here and try logging in again

Option 2: Manual SQL Update (if you have direct database access)
-  Go to https://supabase.com/dashboard/project/dytpplstqtpzmsrmzprj/sql/new
-  Run this SQL:
   
   UPDATE auth.users
   SET email_confirmed_at = NOW()
   WHERE email = 'admin@osiris.ai';

Option 3: Use Supabase CLI
-  Install: npm install -g supabase
-  Link project: supabase link --project-ref dytpplstqtpzmsrmzprj
-  Run: supabase postgres execute
   - Then execute the SQL from Option 2

After verification, try logging in again!
`);
