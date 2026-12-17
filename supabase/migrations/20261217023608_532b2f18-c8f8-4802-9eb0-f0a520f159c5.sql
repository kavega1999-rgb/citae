-- 1. Turn interval per professional schedule (NULL keeps the previous behaviour).
ALTER TABLE public.professional_hours ADD COLUMN interval_minutes integer CHECK (interval_minutes IS NULL OR interval_minutes BETWEEN 5 AND 480);

DO $do$
DECLARE d text;
BEGIN
  SELECT pg_get_functiondef('public.booking_slots_internal(date,uuid[],text,uuid,uuid,integer)'::regprocedure) INTO d;
  d := replace(d, 'make_interval(mins=>COALESCE((SELECT min(bh.interval_minutes)', 'make_interval(mins=>COALESCE(ph.interval_minutes,(SELECT min(bh.interval_minutes)');
  IF position('COALESCE(ph.interval_minutes' IN d) = 0 THEN RAISE EXCEPTION 'booking_slots_internal: interval expression not found'; END IF;
  EXECUTE d;
END $do$;

-- 2. Business location.
ALTER TABLE public.business_settings
  ADD COLUMN address text CHECK (address IS NULL OR char_length(address) BETWEEN 3 AND 200),
  ADD COLUMN maps_url text CHECK (maps_url IS NULL OR (char_length(maps_url) <= 500 AND maps_url ~ '^https://(maps\.app\.goo\.gl|goo\.gl|www\.google\.com|google\.com|maps\.google\.com)/'));

-- 3. Platform administration.
CREATE TABLE public.platform_admins (user_id uuid PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.platform_admins TO service_role;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
INSERT INTO public.platform_admins(user_id) VALUES ('5686e057-bab9-4afe-a7ef-0ba8d54933ef');

CREATE TABLE public.platform_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  support_whatsapp text CHECK (support_whatsapp IS NULL OR (char_length(support_whatsapp) BETWEEN 7 AND 30 AND support_whatsapp ~ '^[+0-9 ().-]+$')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.platform_settings TO service_role;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.platform_settings(support_whatsapp) VALUES ('3045738917');

CREATE TABLE public.account_trials (user_id uuid PRIMARY KEY, started_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.account_trials TO service_role;
ALTER TABLE public.account_trials ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.business_access (
  business_id uuid PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
  plan text NOT NULL DEFAULT 'trial' CHECK (plan IN ('trial','paid')),
  expires_at timestamptz,
  blocked boolean NOT NULL DEFAULT false,
  notes text CHECK (notes IS NULL OR char_length(notes) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.business_access TO service_role;
ALTER TABLE public.business_access ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER business_access_updated_at BEFORE UPDATE ON public.business_access FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE FUNCTION public.is_platform_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT EXISTS(SELECT 1 FROM public.platform_admins a WHERE a.user_id = (SELECT auth.uid()))
$$;
REVOKE EXECUTE ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated, service_role;

-- 'active' | 'expired' | 'blocked'
CREATE FUNCTION public.business_access_state(p_business_id uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT CASE WHEN a.business_id IS NULL THEN 'active' WHEN a.blocked THEN 'blocked' WHEN a.expires_at IS NOT NULL AND a.expires_at <= now() THEN 'expired' ELSE 'active' END
  FROM (SELECT p_business_id AS id) x LEFT JOIN public.business_access a ON a.business_id = x.id
$$;
REVOKE EXECUTE ON FUNCTION public.business_access_state(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.business_access_state(uuid) TO authenticated, service_role;

-- Existing accounts and businesses.
INSERT INTO public.account_trials(user_id) SELECT DISTINCT r.user_id FROM public.user_roles r ON CONFLICT (user_id) DO NOTHING;
INSERT INTO public.business_access(business_id, plan, expires_at)
SELECT b.id,
  CASE WHEN EXISTS(SELECT 1 FROM public.user_roles r JOIN public.platform_admins a ON a.user_id = r.user_id WHERE r.business_id = b.id) THEN 'paid' ELSE 'trial' END,
  CASE WHEN EXISTS(SELECT 1 FROM public.user_roles r JOIN public.platform_admins a ON a.user_id = r.user_id WHERE r.business_id = b.id) THEN NULL ELSE now() + interval '15 days' END
FROM public.businesses b;

-- New businesses: 15-day trial counted once per account; the platform admin's own businesses have no limit.
CREATE FUNCTION public.initialize_business_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE u uuid := (SELECT auth.uid()); started timestamptz;
BEGIN
  IF u IS NOT NULL AND EXISTS(SELECT 1 FROM public.platform_admins a WHERE a.user_id = u) THEN
    INSERT INTO public.business_access(business_id, plan, expires_at) VALUES (NEW.id, 'paid', NULL) ON CONFLICT (business_id) DO NOTHING;
    RETURN NEW;
  END IF;
  IF u IS NOT NULL THEN
    INSERT INTO public.account_trials(user_id) VALUES (u) ON CONFLICT (user_id) DO NOTHING;
    SELECT t.started_at INTO started FROM public.account_trials t WHERE t.user_id = u;
  END IF;
  INSERT INTO public.business_access(business_id, plan, expires_at) VALUES (NEW.id, 'trial', COALESCE(started, now()) + interval '15 days') ON CONFLICT (business_id) DO NOTHING;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.initialize_business_access() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER initialize_business_access AFTER INSERT ON public.businesses FOR EACH ROW EXECUTE FUNCTION public.initialize_business_access();

-- A paused business cannot receive new bookings.
CREATE FUNCTION public.guard_business_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF public.business_access_state(NEW.business_id) <> 'active' THEN RAISE EXCEPTION 'La agenda de este negocio está en pausa. Escríbele al negocio.'; END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_business_access() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_business_access BEFORE INSERT ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.guard_business_access();

-- A paused business cannot be operated from its owner panel.
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE SET search_path TO '' AS $$
  SELECT public.current_business_id() IS NOT NULL AND public.business_access_state(public.current_business_id()) = 'active'
$$;

CREATE FUNCTION public.get_my_access() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT jsonb_build_object(
    'state', public.business_access_state(x.id),
    'plan', a.plan,
    'expires_at', a.expires_at,
    'support_whatsapp', (SELECT s.support_whatsapp FROM public.platform_settings s LIMIT 1),
    'is_platform_admin', public.is_platform_admin())
  FROM (SELECT public.current_business_id() AS id) x LEFT JOIN public.business_access a ON a.business_id = x.id
$$;
REVOKE EXECUTE ON FUNCTION public.get_my_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_access() TO authenticated, service_role;

CREATE FUNCTION public.get_public_business_info(p_business_slug text DEFAULT NULL) RETURNS TABLE(address text, maps_url text, paused boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT bs.address, bs.maps_url, public.business_access_state(b.id) <> 'active'
  FROM public.businesses b LEFT JOIN public.business_settings bs ON bs.business_id = b.id
  WHERE b.id = public.resolve_booking_business(p_business_slug)
$$;
GRANT EXECUTE ON FUNCTION public.get_public_business_info(text) TO anon, authenticated, service_role;

CREATE FUNCTION public.platform_list_businesses() RETURNS TABLE(business_id uuid, name text, slug text, activity text, agenda_mode text, created_at timestamptz, owner_email text, owner_name text, contact_whatsapp text, plan text, expires_at timestamptz, blocked boolean, notes text, state text, appointments_total bigint, appointments_month bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Acceso reservado.'; END IF;
  RETURN QUERY SELECT b.id, b.name, b.slug, b.activity, b.agenda_mode, b.created_at, o.email::text, o.full_name, bs.contact_whatsapp,
    COALESCE(a.plan, 'trial'), a.expires_at, COALESCE(a.blocked, false), a.notes, public.business_access_state(b.id),
    (SELECT count(*) FROM public.appointments ap WHERE ap.business_id = b.id),
    (SELECT count(*) FROM public.appointments ap WHERE ap.business_id = b.id AND ap.created_at >= now() - interval '30 days')
  FROM public.businesses b
  LEFT JOIN public.business_access a ON a.business_id = b.id
  LEFT JOIN public.business_settings bs ON bs.business_id = b.id
  LEFT JOIN LATERAL (SELECT u.email, p.full_name FROM public.user_roles r JOIN auth.users u ON u.id = r.user_id LEFT JOIN public.profiles p ON p.id = r.user_id WHERE r.business_id = b.id AND r.role = 'owner' ORDER BY r.created_at LIMIT 1) o ON true
  ORDER BY b.created_at DESC;
END $$;
REVOKE EXECUTE ON FUNCTION public.platform_list_businesses() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_list_businesses() TO authenticated, service_role;

CREATE FUNCTION public.platform_list_accounts() RETURNS TABLE(user_id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, businesses bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Acceso reservado.'; END IF;
  RETURN QUERY SELECT u.id, u.email::text, u.created_at, u.last_sign_in_at, (SELECT count(*) FROM public.user_roles r WHERE r.user_id = u.id)
  FROM auth.users u ORDER BY u.created_at DESC;
END $$;
REVOKE EXECUTE ON FUNCTION public.platform_list_accounts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_list_accounts() TO authenticated, service_role;

-- trial: N days from today. paid: N days added to the paid time left (or from today). unlimited, block, unblock, notes.
CREATE FUNCTION public.platform_update_access(p_business_id uuid, p_action text, p_days integer DEFAULT NULL, p_notes text DEFAULT NULL) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Acceso reservado.'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.businesses b WHERE b.id = p_business_id) THEN RAISE EXCEPTION 'Negocio no encontrado.'; END IF;
  INSERT INTO public.business_access(business_id, expires_at) VALUES (p_business_id, now()) ON CONFLICT (business_id) DO NOTHING;
  IF p_action IN ('trial', 'paid') THEN
    IF p_days IS NULL OR p_days NOT BETWEEN 1 AND 3650 THEN RAISE EXCEPTION 'Indica los días de acceso.'; END IF;
    UPDATE public.business_access a SET plan = p_action, blocked = false,
      expires_at = (CASE WHEN p_action = 'paid' AND a.plan = 'paid' AND a.expires_at > now() THEN a.expires_at ELSE now() END) + make_interval(days => p_days)
    WHERE a.business_id = p_business_id;
  ELSIF p_action = 'unlimited' THEN
    UPDATE public.business_access a SET plan = 'paid', blocked = false, expires_at = NULL WHERE a.business_id = p_business_id;
  ELSIF p_action = 'block' THEN
    UPDATE public.business_access a SET blocked = true WHERE a.business_id = p_business_id;
  ELSIF p_action = 'unblock' THEN
    UPDATE public.business_access a SET blocked = false WHERE a.business_id = p_business_id;
  ELSIF p_action = 'notes' THEN
    IF char_length(COALESCE(p_notes, '')) > 500 THEN RAISE EXCEPTION 'La nota es demasiado larga.'; END IF;
    UPDATE public.business_access a SET notes = NULLIF(trim(COALESCE(p_notes, '')), '') WHERE a.business_id = p_business_id;
  ELSE
    RAISE EXCEPTION 'Acción no válida.';
  END IF;
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.platform_update_access(uuid, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_update_access(uuid, text, integer, text) TO authenticated, service_role;

CREATE FUNCTION public.platform_set_support(p_whatsapp text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Acceso reservado.'; END IF;
  IF p_whatsapp IS NULL OR char_length(trim(p_whatsapp)) NOT BETWEEN 7 AND 30 OR trim(p_whatsapp) !~ '^[+0-9 ().-]+$' THEN RAISE EXCEPTION 'Escribe un número de WhatsApp válido.'; END IF;
  UPDATE public.platform_settings s SET support_whatsapp = trim(p_whatsapp), updated_at = now() WHERE s.id;
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.platform_set_support(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_set_support(text) TO authenticated, service_role;