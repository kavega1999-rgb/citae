CREATE OR REPLACE FUNCTION public.guard_solo_professional() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(NEW.business_id::text, 91));
 IF EXISTS (SELECT 1 FROM public.businesses b WHERE b.id=NEW.business_id AND b.agenda_mode='solo') AND EXISTS (SELECT 1 FROM public.professionals p WHERE p.business_id=NEW.business_id AND p.id<>NEW.id) THEN
  RAISE EXCEPTION 'Un profesional independiente solo puede tener un perfil profesional.';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_solo_professional() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_solo_professional BEFORE INSERT OR UPDATE OF business_id ON public.professionals FOR EACH ROW EXECUTE FUNCTION public.guard_solo_professional();

CREATE OR REPLACE FUNCTION public.initialize_solo_professional() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF NEW.agenda_mode='solo' THEN
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(NEW.id::text,91));
  IF (SELECT count(*) FROM public.professionals WHERE business_id=NEW.id)>1 THEN RAISE EXCEPTION 'Esta modalidad admite un solo profesional.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.professionals WHERE business_id=NEW.id) THEN
   INSERT INTO public.professionals(business_id,full_name,is_active) VALUES(NEW.id,left(NEW.name,120),true);
  END IF;
  INSERT INTO public.professional_services(business_id,professional_id,service_id)
  SELECT NEW.id,p.id,s.id FROM public.professionals p JOIN public.services s ON s.business_id=p.business_id WHERE p.business_id=NEW.id
  ON CONFLICT(professional_id,service_id) DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.initialize_solo_professional() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER initialize_solo_professional AFTER INSERT OR UPDATE OF agenda_mode ON public.businesses FOR EACH ROW EXECUTE FUNCTION public.initialize_solo_professional();

CREATE OR REPLACE FUNCTION public.link_solo_service() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 INSERT INTO public.professional_services(business_id,professional_id,service_id)
 SELECT NEW.business_id,p.id,NEW.id FROM public.professionals p JOIN public.businesses b ON b.id=p.business_id WHERE b.id=NEW.business_id AND b.agenda_mode='solo'
 ON CONFLICT(professional_id,service_id) DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.link_solo_service() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER link_solo_service AFTER INSERT OR UPDATE ON public.services FOR EACH ROW EXECUTE FUNCTION public.link_solo_service();

CREATE OR REPLACE FUNCTION public.link_solo_professional() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 INSERT INTO public.professional_services(business_id,professional_id,service_id)
 SELECT NEW.business_id,NEW.id,s.id FROM public.services s JOIN public.businesses b ON b.id=s.business_id WHERE b.id=NEW.business_id AND b.agenda_mode='solo'
 ON CONFLICT(professional_id,service_id) DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.link_solo_professional() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER link_solo_professional AFTER INSERT ON public.professionals FOR EACH ROW EXECUTE FUNCTION public.link_solo_professional();

INSERT INTO public.professionals(business_id,full_name,is_active)
SELECT b.id,left(b.name,120),true FROM public.businesses b WHERE b.agenda_mode='solo' AND NOT EXISTS(SELECT 1 FROM public.professionals p WHERE p.business_id=b.id);
INSERT INTO public.professional_services(business_id,professional_id,service_id)
SELECT b.id,p.id,s.id FROM public.businesses b JOIN public.professionals p ON p.business_id=b.id JOIN public.services s ON s.business_id=b.id WHERE b.agenda_mode='solo'
ON CONFLICT(professional_id,service_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.booking_slots_internal(p_date date, p_service_ids uuid[], p_business_slug text, p_professional_id uuid, p_exclude uuid DEFAULT NULL::uuid, p_duration integer DEFAULT NULL::integer)
 RETURNS TABLE(slot_start timestamp with time zone, slot_end timestamp with time zone, total_duration_minutes integer, total_amount bigint)
 LANGUAGE plpgsql STABLE SET search_path TO '' AS $function$
DECLARE b uuid := public.resolve_booking_business(p_business_slug); dur integer; total bigint; buf integer; tz text; cnt integer; own_hours boolean := false;
BEGIN
 PERFORM public.validate_schedule_owner(p_exclude);
 IF p_date IS NULL OR cardinality(p_service_ids) IS NULL OR cardinality(p_service_ids)=0 THEN RAISE EXCEPTION 'Selecciona una fecha y servicios.'; END IF;
 IF cardinality(p_service_ids)<>(SELECT count(DISTINCT x) FROM unnest(p_service_ids) x) THEN RAISE EXCEPTION 'Servicios duplicados.'; END IF;
 SELECT s.timezone,s.buffer_minutes INTO tz,buf FROM public.business_settings s WHERE s.business_id=b;
 IF NOT FOUND THEN RAISE EXCEPTION 'Primero debes configurar el negocio.'; END IF;
 SELECT sum(s.duration_minutes)::integer,sum(s.price)::bigint,count(*)::integer INTO dur,total,cnt FROM public.services s WHERE s.business_id=b AND s.id=ANY(p_service_ids) AND (s.is_active OR p_exclude IS NOT NULL);
 IF cnt<>cardinality(p_service_ids) THEN RAISE EXCEPTION 'Uno o más servicios no están disponibles.'; END IF;
 dur:=COALESCE(p_duration,dur);
 IF p_professional_id IS NULL THEN
  IF EXISTS(SELECT 1 FROM public.professionals p WHERE p.business_id=b AND p.is_active) THEN RAISE EXCEPTION 'Elige un profesional.'; END IF;
 ELSE
  IF NOT EXISTS(SELECT 1 FROM public.professionals p WHERE p.id=p_professional_id AND p.business_id=b AND p.is_active) OR (SELECT count(DISTINCT ps.service_id) FROM public.professional_services ps WHERE ps.business_id=b AND ps.professional_id=p_professional_id AND ps.service_id=ANY(p_service_ids))<>cardinality(p_service_ids) THEN RAISE EXCEPTION 'El profesional no realiza todos los servicios o está inactivo.'; END IF;
  own_hours:=EXISTS(SELECT 1 FROM public.businesses bx WHERE bx.id=b AND bx.agenda_mode<>'solo') AND EXISTS(SELECT 1 FROM public.professional_hours ph WHERE ph.business_id=b AND ph.professional_id=p_professional_id);
 END IF;
 RETURN QUERY WITH candidates AS (
  SELECT gs.t AS local_start FROM public.professional_hours ph CROSS JOIN LATERAL generate_series(p_date+ph.opens_at,p_date+ph.closes_at-make_interval(mins=>dur),make_interval(mins=>COALESCE((SELECT min(bh.interval_minutes) FROM public.business_hours bh WHERE bh.business_id=b AND bh.is_active AND bh.weekday=ph.weekday),30))) gs(t)
  WHERE own_hours AND ph.business_id=b AND ph.professional_id=p_professional_id AND ph.weekday=EXTRACT(DOW FROM p_date)::smallint
  UNION
  SELECT gs.t FROM public.business_hours bh CROSS JOIN LATERAL generate_series(p_date+bh.opens_at,p_date+bh.closes_at-make_interval(mins=>dur),make_interval(mins=>bh.interval_minutes)) gs(t)
  WHERE NOT own_hours AND bh.business_id=b AND bh.weekday=EXTRACT(DOW FROM p_date)::smallint AND bh.is_active AND bh.slot_mode='interval'
  UNION
  SELECT p_date+hs.slot_time FROM public.business_hours bh JOIN public.business_hour_slots hs ON hs.business_hours_id=bh.id AND hs.business_id=b
  WHERE NOT own_hours AND bh.business_id=b AND bh.weekday=EXTRACT(DOW FROM p_date)::smallint AND bh.is_active AND bh.slot_mode='specific' AND hs.slot_time>=bh.opens_at AND hs.slot_time+make_interval(mins=>dur)<=bh.closes_at
 ), slots AS(SELECT DISTINCT timezone(tz,c.local_start) AS st,timezone(tz,c.local_start)+make_interval(mins=>dur) AS en FROM candidates c)
 SELECT s.st,s.en,dur,total FROM slots s WHERE s.st>now()
 AND NOT EXISTS(SELECT 1 FROM public.appointments a WHERE a.business_id=b AND (p_exclude IS NULL OR a.id<>p_exclude) AND a.status IN ('pending_payment','pending_verification','confirmed') AND (p_professional_id IS NULL OR a.professional_id IS NULL OR a.professional_id=p_professional_id) AND tstzrange(a.start_at,a.end_at+make_interval(mins=>a.buffer_minutes),'[)') && tstzrange(s.st,s.en+make_interval(mins=>buf),'[)'))
 AND NOT EXISTS(SELECT 1 FROM public.blocked_slots c WHERE c.business_id=b AND (c.professional_id IS NULL OR p_professional_id IS NULL OR c.professional_id=p_professional_id) AND tstzrange(c.start_at,c.end_at,'[)') && tstzrange(s.st,s.en+make_interval(mins=>buf),'[)')) ORDER BY s.st;
END; $function$;