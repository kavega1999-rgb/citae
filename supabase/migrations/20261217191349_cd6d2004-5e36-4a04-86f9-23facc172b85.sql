CREATE OR REPLACE FUNCTION public.delete_owner_appointment(p_appointment_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path TO '' AS $$
DECLARE v_business uuid;
BEGIN
  v_business := public.current_business_id();
  IF v_business IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acceso reservado al propietario del negocio.';
  END IF;
  PERFORM 1 FROM public.appointments WHERE id = p_appointment_id AND business_id = v_business FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'La cita no existe o no pertenece a tu negocio.'; END IF;
  DELETE FROM public.payments WHERE appointment_id = p_appointment_id AND business_id = v_business;
  DELETE FROM public.appointment_services WHERE appointment_id = p_appointment_id AND business_id = v_business;
  DELETE FROM public.appointments WHERE id = p_appointment_id AND business_id = v_business;
  IF NOT FOUND THEN RAISE EXCEPTION 'No se pudo eliminar la cita.'; END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_owner_appointment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_owner_appointment(uuid) TO authenticated;