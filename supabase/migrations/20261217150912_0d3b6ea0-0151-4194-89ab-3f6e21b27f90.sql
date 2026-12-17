ALTER TABLE public.profiles ADD COLUMN phone text CHECK (phone IS NULL OR length(phone) BETWEEN 7 AND 20);

CREATE TABLE public.signup_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  caller_hash bytea NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.signup_attempts TO service_role;
ALTER TABLE public.signup_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signup_attempts_no_client_access" ON public.signup_attempts AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE INDEX signup_attempts_caller_idx ON public.signup_attempts (caller_hash, attempted_at);

-- Counts one sign-up attempt for the caller's origin; false once it passed 5 in the last hour.
CREATE FUNCTION public.allow_signup(p_caller text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  v_caller bytea := extensions.digest(COALESCE(NULLIF(p_caller, ''), 'unknown'), 'sha256');
  v_recent integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('signup:' || encode(v_caller, 'hex'), 0));
  DELETE FROM public.signup_attempts WHERE attempted_at < now() - interval '1 day';
  SELECT count(*) INTO v_recent FROM public.signup_attempts WHERE caller_hash = v_caller AND attempted_at > now() - interval '1 hour';
  IF v_recent >= 5 THEN RETURN false; END IF;
  INSERT INTO public.signup_attempts (caller_hash) VALUES (v_caller);
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.allow_signup(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.allow_signup(text) TO service_role;

DROP FUNCTION public.platform_list_accounts();
CREATE FUNCTION public.platform_list_accounts() RETURNS TABLE(user_id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, businesses bigint, full_name text, phone text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Acceso reservado.'; END IF;
  RETURN QUERY SELECT u.id, u.email::text, u.created_at, u.last_sign_in_at, (SELECT count(*) FROM public.user_roles r WHERE r.user_id = u.id), p.full_name, p.phone
  FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id ORDER BY u.created_at DESC;
END $$;
REVOKE EXECUTE ON FUNCTION public.platform_list_accounts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_list_accounts() TO authenticated, service_role;