# Owner accounts
- Owner sign-up goes through the public registerAccount server function, which creates the account already confirmed with the service role and writes the profile name and phone, behind the allow_signup per-origin limit; why: the owner asked for no email verification, and the Supabase project still has confirmation on.
- /recuperar both requests the reset link and sets the new password when opened from it; why: one public page is the only redirect address to allow.
