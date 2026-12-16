ALTER TABLE public.business_settings
  ADD COLUMN allow_client_cancellation boolean NOT NULL DEFAULT true,
  ADD COLUMN cancellation_notice_hours integer NOT NULL DEFAULT 0,
  ADD CONSTRAINT business_settings_valid_cancellation_notice CHECK (cancellation_notice_hours >= 0 AND cancellation_notice_hours <= 720);

DROP FUNCTION public.get_public_booking_settings(text);
CREATE FUNCTION public.get_public_booking_settings(p_business_slug text DEFAULT NULL::text)
 RETURNS TABLE(business_name text, timezone text, currency text, deposit_percentage numeric, buffer_minutes integer, hold_minutes integer, payment_instructions text, nequi_number text, daviplata_number text, bank_name text, account_type text, account_number text, account_holder text, requires_deposit boolean, cancellation_policy text, contact_whatsapp text, breb_key text, allow_client_cancellation boolean, cancellation_notice_hours integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT bs.business_name, bs.timezone, bs.currency, bs.deposit_percentage, bs.buffer_minutes, bs.hold_minutes, bs.payment_instructions,
         bs.nequi_number, bs.daviplata_number, bs.bank_name, bs.account_type, bs.account_number, bs.account_holder, bs.requires_deposit, bs.cancellation_policy, bs.contact_whatsapp, bs.breb_key,
         bs.allow_client_cancellation, bs.cancellation_notice_hours
  FROM public.business_settings bs WHERE bs.business_id = public.resolve_booking_business(p_business_slug) LIMIT 1
$function$;
GRANT EXECUTE ON FUNCTION public.get_public_booking_settings(text) TO anon, authenticated, service_role;

DROP FUNCTION public.cancel_public_appointment(uuid, text, integer);
CREATE FUNCTION public.cancel_public_appointment(p_appointment_id uuid, p_token text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_status text; v_start timestamptz; v_business uuid; v_allow boolean; v_hours integer;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Token inválido.'; END IF;
  SELECT a.status, a.start_at, a.business_id INTO v_status, v_start, v_business
  FROM public.appointments a
  WHERE a.id = p_appointment_id AND a.access_token_hash = extensions.digest(p_token, 'sha256')
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reserva o token no válido.'; END IF;
  IF v_status NOT IN ('pending_payment', 'pending_verification', 'confirmed') THEN RAISE EXCEPTION 'Esta reserva ya no se puede cancelar.'; END IF;
  SELECT bs.allow_client_cancellation, bs.cancellation_notice_hours INTO v_allow, v_hours
  FROM public.business_settings bs WHERE bs.business_id = v_business LIMIT 1;
  IF NOT COALESCE(v_allow, true) THEN RAISE EXCEPTION 'Este negocio no permite cancelar desde aquí. Escríbele al negocio.'; END IF;
  IF v_start <= now() + make_interval(hours => COALESCE(v_hours, 0)) THEN
    RAISE EXCEPTION 'Ya pasó el plazo para cancelar esta cita. Escríbele al negocio.';
  END IF;
  UPDATE public.appointments
  SET status = 'cancelled', cancellation_reason = 'Cancelada por el cliente', payment_deadline_at = NULL
  WHERE id = p_appointment_id;
  RETURN TRUE;
END;
$function$;
REVOKE ALL ON FUNCTION public.cancel_public_appointment(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_public_appointment(uuid, text) TO service_role;