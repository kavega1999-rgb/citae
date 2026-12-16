CREATE OR REPLACE FUNCTION public.canonical_phone(p_phone text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO ''
AS $function$
  SELECT CASE WHEN length(d) = 10 AND d LIKE '3%' THEN '57' || d ELSE d END
  FROM (SELECT regexp_replace(regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g'), '^00', '') AS d) x;
$function$;
REVOKE ALL ON FUNCTION public.canonical_phone(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.canonical_phone(text) TO service_role;

CREATE OR REPLACE FUNCTION public.search_public_appointments(p_business_id uuid, p_phone text, p_caller text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_phone text := public.canonical_phone(p_phone);
  v_caller bytea := extensions.digest(COALESCE(NULLIF(p_caller, ''), 'unknown'), 'sha256');
  v_recent integer;
  v_items jsonb;
BEGIN
  IF length(v_phone) < 10 OR length(v_phone) > 15 THEN RAISE EXCEPTION 'Escribe tu número de WhatsApp completo.'; END IF;
  -- One search at a time per origin, so parallel requests cannot all pass the same count.
  PERFORM pg_advisory_xact_lock(hashtextextended(encode(v_caller, 'hex'), 0));
  DELETE FROM public.booking_search_attempts WHERE attempted_at < now() - interval '1 day';
  SELECT count(*) INTO v_recent FROM public.booking_search_attempts
  WHERE caller_hash = v_caller AND attempted_at > now() - interval '10 minutes';
  IF v_recent >= 10 THEN RETURN jsonb_build_object('status', 'locked', 'items', '[]'::jsonb); END IF;
  INSERT INTO public.booking_search_attempts (business_id, caller_hash) VALUES (p_business_id, v_caller);
  SELECT COALESCE(jsonb_agg(x.item ORDER BY x.start_at DESC), '[]'::jsonb) INTO v_items FROM (
    SELECT a.start_at, jsonb_build_object(
      'status', a.status, 'start_at', a.start_at, 'total_amount', a.total_amount,
      'professional_name', (SELECT p.full_name FROM public.professionals p WHERE p.id = a.professional_id),
      'services', (SELECT COALESCE(jsonb_agg(aps.service_name ORDER BY aps.display_order), '[]'::jsonb)
                   FROM public.appointment_services aps WHERE aps.appointment_id = a.id)) AS item
    FROM public.appointments a
    JOIN public.clients c ON c.id = a.client_id
    WHERE a.business_id = p_business_id AND c.business_id = p_business_id
      AND public.canonical_phone(c.phone) = v_phone
    ORDER BY a.start_at DESC LIMIT 20
  ) x;
  RETURN jsonb_build_object('status', 'ok', 'items', v_items);
END;
$function$;