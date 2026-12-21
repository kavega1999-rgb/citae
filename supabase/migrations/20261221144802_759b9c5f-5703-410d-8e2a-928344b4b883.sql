-- Owners move appointments through get_reschedule_slots -> booking_slots_internal, which runs as the signed-in owner
-- and resolves the business by its link. The helper stays SECURITY INVOKER, so RLS on businesses limits it to the owner's own business.
GRANT EXECUTE ON FUNCTION public.resolve_booking_business(text) TO authenticated;