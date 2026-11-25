const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dytpplstqtpzmsrmzprj.supabase.co';
const supabaseAnonKey = 'sb_publishable_kDieuTzpgpngvb8Q9gPa1w_9XqIoNJ7';

// Create a Supabase client with admin privileges
// Note: This requires the service role key, which is not in .env
// Instead, we'll guide the user to verify via the Supabase dashboard

console.log(`
To verify the email address, please:

1. Go to Supabase Dashboard: https://supabase.com/dashboard/project/dytpplstqtpzmsrmzprj/auth/users
2. Find the user with email: fidel.test.2026@gmail.com
3. Click on the user and check their email_confirmed_at field
4. If it's null, you need to either:
   a) Verify the email link sent to your inbox
   b) Have an admin update the field directly

The issue is that the app now requires email_confirmed_at to be set.
`);
