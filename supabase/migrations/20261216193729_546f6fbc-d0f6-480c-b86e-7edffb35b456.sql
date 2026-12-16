CREATE OR REPLACE FUNCTION public.cancel_public_appointment(p_appointment_id uuid, p_token text, p_min_notice_minutes integer DEFAULT 0)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_status text; v_start timestamptz;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Token inválido.'; END IF;
  SELECT a.status, a.start_at INTO v_status, v_start
  FROM public.appointments a
  WHERE a.id = p_appointment_id AND a.access_token_hash = extensions.digest(p_token, 'sha256')
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reserva o token no válido.'; END IF;
  IF v_status NOT IN ('pending_payment', 'pending_verification', 'confirmed') THEN RAISE EXCEPTION 'Esta reserva ya no se puede cancelar.'; END IF;
  IF v_start <= now() + make_interval(mins => GREATEST(COALESCE(p_min_notice_minutes, 0), 0)) THEN
    RAISE EXCEPTION 'Ya pasó el plazo para cancelar esta cita. Escribe al negocio.';
  END IF;
  UPDATE public.appointments
  SET status = 'cancelled', cancellation_reason = 'Cancelada por el cliente', payment_deadline_at = NULL
  WHERE id = p_appointment_id;
  RETURN TRUE;
END;
$function$;

REVOKE ALL ON FUNCTION public.cancel_public_appointment(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_public_appointment(uuid, text, integer) TO service_role;