DO $do$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['appointment_services','appointments','blocked_slots','business_hour_slots','business_hours','business_settings','clients','payments','professional_hours','professional_services','professionals','services'] LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()))', t || '_active_access', t);
  END LOOP;
END $do$;
CREATE POLICY businesses_active_access_update ON public.businesses AS RESTRICTIVE FOR UPDATE TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));