ALTER TABLE public.business_settings ADD COLUMN IF NOT EXISTS contact_whatsapp text CHECK (contact_whatsapp IS NULL OR char_length(contact_whatsapp) BETWEEN 7 AND 30);

DROP FUNCTION IF EXISTS public.get_public_booking_settings(text);
CREATE FUNCTION public.get_public_booking_settings(p_business_slug text DEFAULT NULL::text)
 RETURNS TABLE(business_name text, timezone text, currency text, deposit_percentage numeric, buffer_minutes integer, hold_minutes integer, payment_instructions text, nequi_number text, daviplata_number text, bank_name text, account_type text, account_number text, account_holder text, requires_deposit boolean, cancellation_policy text, contact_whatsapp text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT bs.business_name, bs.timezone, bs.currency, bs.deposit_percentage, bs.buffer_minutes, bs.hold_minutes, bs.payment_instructions,
         bs.nequi_number, bs.daviplata_number, bs.bank_name, bs.account_type, bs.account_number, bs.account_holder, bs.requires_deposit, bs.cancellation_policy, bs.contact_whatsapp
  FROM public.business_settings bs WHERE bs.business_id = public.resolve_booking_business(p_business_slug) LIMIT 1
$function$;
GRANT EXECUTE ON FUNCTION public.get_public_booking_settings(text) TO anon, authenticated, service_role;

-- Public availability when the client has no preferred professional: each free time is
-- offered once, assigned to the eligible professional with the fewest appointments that day.
-- Returns only free times and public professional ids; creation still revalidates.
CREATE OR REPLACE FUNCTION public.get_any_professional_slots(p_date date, p_service_ids uuid[], p_business_slug text DEFAULT NULL::text)
 RETURNS TABLE(slot_start timestamp with time zone, slot_end timestamp with time zone, total_duration_minutes integer, total_amount bigint, professional_id uuid)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  WITH biz AS (
    SELECT bs.business_id, bs.timezone FROM public.business_settings bs
    WHERE bs.business_id = public.resolve_booking_business(p_business_slug) LIMIT 1
  ), pros AS (
    SELECT p.id, p.display_order, p.full_name,
      (SELECT count(*) FROM public.appointments a, biz
        WHERE a.business_id = biz.business_id AND a.professional_id = p.id
          AND a.status IN ('pending_payment','pending_verification','confirmed')
          AND a.start_at >= timezone(biz.timezone, p_date::timestamp)
          AND a.start_at < timezone(biz.timezone, (p_date + 1)::timestamp)) AS load
    FROM public.get_public_professionals(p_business_slug, p_service_ids) p
    WHERE cardinality(p_service_ids) > 0
  )
  SELECT DISTINCT ON (s.slot_start) s.slot_start, s.slot_end, s.total_duration_minutes, s.total_amount, pros.id
  FROM pros CROSS JOIN LATERAL public.booking_slots_internal(p_date, p_service_ids, p_business_slug, pros.id) s
  ORDER BY s.slot_start, pros.load, pros.display_order, pros.full_name
$function$;
REVOKE ALL ON FUNCTION public.get_any_professional_slots(date, uuid[], text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_any_professional_slots(date, uuid[], text) TO anon, authenticated, service_role;