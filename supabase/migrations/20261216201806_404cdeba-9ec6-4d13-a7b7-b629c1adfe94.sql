CREATE TABLE public.booking_search_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  caller_hash bytea NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.booking_search_attempts TO service_role;
ALTER TABLE public.booking_search_attempts ENABLE ROW LEVEL SECURITY;
CREATE INDEX booking_search_attempts_caller_idx ON public.booking_search_attempts (caller_hash, attempted_at);
CREATE INDEX booking_search_attempts_business_idx ON public.booking_search_attempts (business_id);

CREATE OR REPLACE FUNCTION public.search_public_appointments(p_business_id uuid, p_phone text, p_caller text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_digits text := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
  v_caller bytea := extensions.digest(COALESCE(NULLIF(p_caller, ''), 'unknown'), 'sha256');
  v_recent integer;
  v_items jsonb;
BEGIN
  IF length(v_digits) < 10 OR length(v_digits) > 15 THEN RAISE EXCEPTION 'Escribe tu número de WhatsApp completo.'; END IF;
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
      AND right(regexp_replace(c.phone, '\D', '', 'g'), 10) = right(v_digits, 10)
    ORDER BY a.start_at DESC LIMIT 20
  ) x;
  RETURN jsonb_build_object('status', 'ok', 'items', v_items);
END;
$function$;
REVOKE ALL ON FUNCTION public.search_public_appointments(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_public_appointments(uuid, text, text) TO service_role;