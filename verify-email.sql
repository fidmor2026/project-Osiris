-- Update the admin@osiris.ai user to mark email as confirmed
-- This bypasses the email verification requirement for testing

UPDATE auth.users
SET email_confirmed_at = NOW()
WHERE email = 'admin@osiris.ai' AND email_confirmed_at IS NULL;

-- Verify the update
SELECT id, email, email_confirmed_at FROM auth.users WHERE email = 'admin@osiris.ai';
