DROP FUNCTION public.platform_delete_account_data(uuid, uuid);

-- Server-only. Returns {"businesses": [...], "proofs": [...]} so the server can remove the stored files of what was deleted.
CREATE FUNCTION public.platform_delete_account_data(p_actor uuid, p_user_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b uuid; removed uuid[] := '{}'; proofs text[] := '{}';
BEGIN
  IF p_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.platform_admins a WHERE a.user_id = p_actor) THEN RAISE EXCEPTION 'Acceso reservado.'; END IF;
  IF p_user_id = p_actor THEN RAISE EXCEPTION 'No puedes eliminar tu propia cuenta.'; END IF;
  IF EXISTS(SELECT 1 FROM public.platform_admins a WHERE a.user_id = p_user_id) THEN RAISE EXCEPTION 'No se puede eliminar una cuenta administradora.'; END IF;
  IF NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id = p_user_id) THEN RAISE EXCEPTION 'Cuenta no encontrada.'; END IF;
  FOR b IN SELECT r.business_id FROM public.user_roles r WHERE r.user_id = p_user_id AND r.role = 'owner'
    AND NOT EXISTS(SELECT 1 FROM public.user_roles o WHERE o.business_id = r.business_id AND o.user_id <> p_user_id AND o.role = 'owner')
  LOOP
    proofs := proofs || COALESCE((SELECT array_agg(p.proof_path) FROM public.payments p WHERE p.business_id = b AND p.proof_path IS NOT NULL), '{}');
    DELETE FROM public.payments WHERE business_id = b;
    DELETE FROM public.appointment_services WHERE business_id = b;
    DELETE FROM public.appointments WHERE business_id = b;
    DELETE FROM public.clients WHERE business_id = b;
    DELETE FROM public.professional_services WHERE business_id = b;
    DELETE FROM public.professional_hours WHERE business_id = b;
    DELETE FROM public.professionals WHERE business_id = b;
    DELETE FROM public.services WHERE business_id = b;
    DELETE FROM public.business_hour_slots WHERE business_id = b;
    DELETE FROM public.business_hours WHERE business_id = b;
    DELETE FROM public.blocked_slots WHERE business_id = b;
    DELETE FROM public.business_settings WHERE business_id = b;
    UPDATE public.profiles SET active_business_id = NULL WHERE active_business_id = b;
    DELETE FROM public.user_roles WHERE business_id = b;
    DELETE FROM public.businesses WHERE id = b;
    removed := removed || b;
  END LOOP;
  DELETE FROM public.user_roles WHERE user_id = p_user_id;
  DELETE FROM public.account_trials WHERE user_id = p_user_id;
  RETURN jsonb_build_object('businesses', to_jsonb(removed), 'proofs', to_jsonb(proofs));
END $$;
REVOKE EXECUTE ON FUNCTION public.platform_delete_account_data(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.platform_delete_account_data(uuid, uuid) TO service_role;