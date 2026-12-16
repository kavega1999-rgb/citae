CREATE OR REPLACE FUNCTION public.get_public_appointment(p_appointment_id uuid, p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_result jsonb;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Credenciales de reserva inválidas.'; END IF;
  SELECT jsonb_build_object(
    'appointment_id', a.id, 'business_id', a.business_id, 'status', a.status, 'start_at', a.start_at, 'end_at', a.end_at,
    'duration_minutes', a.duration_minutes, 'total_amount', a.total_amount, 'payment_deadline_at', a.payment_deadline_at,
    'client_name', (SELECT c.full_name FROM public.clients c WHERE c.id = a.client_id),
    'professional_name', (SELECT p.full_name FROM public.professionals p WHERE p.id = a.professional_id),
    'services', (SELECT COALESCE(jsonb_agg(jsonb_build_object('name', aps.service_name, 'price', aps.unit_price, 'duration_minutes', aps.duration_minutes) ORDER BY aps.display_order), '[]'::jsonb)
                 FROM public.appointment_services aps WHERE aps.appointment_id = a.id),
    'payment', (SELECT jsonb_build_object('amount', p.amount, 'method', p.payment_method, 'status', p.status, 'payment_type', p.payment_type)
                FROM public.payments p WHERE p.appointment_id = a.id AND p.payment_type = 'deposit' ORDER BY p.created_at DESC LIMIT 1))
  INTO v_result FROM public.appointments a
  WHERE a.id = p_appointment_id AND a.access_token_hash = extensions.digest(p_token, 'sha256');
  IF v_result IS NULL THEN RAISE EXCEPTION 'Reserva no encontrada o token inválido.'; END IF;
  RETURN v_result;
END;
$function$;