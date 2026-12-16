-- Executed as a rolled-back subtransaction: no fixture rows survive.
DO $test$
DECLARE b uuid; p uuid; s uuid; slug text := 'test-solo-' || gen_random_uuid()::text; d date := '2035-01-01'; n integer; first_slot timestamptz; rejected boolean := false;
BEGIN
 BEGIN
  INSERT INTO public.businesses(name,slug,activity,agenda_mode) VALUES('Prueba temporal',slug,'Prueba','solo') RETURNING id INTO b;
  SELECT count(*),min(id::text)::uuid INTO n,p FROM public.professionals WHERE business_id=b;
  IF n<>1 THEN RAISE EXCEPTION 'Expected one automatically created professional'; END IF;
  BEGIN
   INSERT INTO public.professionals(business_id,full_name) VALUES(b,'Segundo perfil de prueba');
  EXCEPTION WHEN raise_exception THEN
   IF SQLERRM NOT LIKE '%solo puede tener un perfil%' THEN RAISE; END IF;
   rejected := true;
  END;
  IF NOT rejected THEN RAISE EXCEPTION 'Expected a second independent professional to be rejected'; END IF;
  INSERT INTO public.business_settings(business_id,business_name,timezone) VALUES(b,'Prueba temporal','America/Bogota');
  INSERT INTO public.services(business_id,name,price,duration_minutes) VALUES(b,'Servicio temporal',20000,30) RETURNING id INTO s;
  IF NOT EXISTS(SELECT 1 FROM public.professional_services WHERE business_id=b AND professional_id=p AND service_id=s) THEN RAISE EXCEPTION 'Expected automatic service assignment'; END IF;
  INSERT INTO public.business_hours(business_id,weekday,opens_at,closes_at) VALUES(b,extract(dow FROM d)::smallint,'09:00','12:00');
  INSERT INTO public.professional_hours(business_id,professional_id,weekday,opens_at,closes_at) VALUES(b,p,extract(dow FROM d)::smallint,'14:00','15:00');
  SELECT min(slot_start) INTO first_slot FROM public.get_available_slots(d,ARRAY[s],slug,p);
  IF first_slot IS DISTINCT FROM (d + time '09:00') AT TIME ZONE 'America/Bogota' THEN RAISE EXCEPTION 'Expected independent availability to use business hours'; END IF;
  UPDATE public.business_hours SET opens_at='10:00',closes_at='11:00' WHERE business_id=b;
  SELECT min(slot_start) INTO first_slot FROM public.get_available_slots(d,ARRAY[s],slug,p);
  IF first_slot IS DISTINCT FROM (d + time '10:00') AT TIME ZONE 'America/Bogota' THEN RAISE EXCEPTION 'Expected business schedule edits to apply immediately'; END IF;
  RAISE EXCEPTION USING ERRCODE='PZ001', MESSAGE='rollback successful test fixtures';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.businesses WHERE id=b) THEN RAISE EXCEPTION 'Test fixtures must not persist'; END IF;
 RAISE NOTICE 'PASS: single automatic profile, second profile rejected, automatic service links, authoritative business hours and updates; fixtures rolled back';
END $test$;