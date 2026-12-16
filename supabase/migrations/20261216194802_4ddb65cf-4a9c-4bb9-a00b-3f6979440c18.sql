ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_user_id_key;
CREATE INDEX IF NOT EXISTS user_roles_user_id_idx ON public.user_roles (user_id);

CREATE OR REPLACE FUNCTION public.list_my_businesses()
 RETURNS TABLE(id uuid, name text, slug text, is_active boolean)
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT b.id, b.name, b.slug, b.id = public.current_business_id()
  FROM public.user_roles ur JOIN public.businesses b ON b.id = ur.business_id
  WHERE ur.user_id = (SELECT auth.uid()) AND ur.role = 'owner'
  ORDER BY ur.created_at
$function$;
REVOKE ALL ON FUNCTION public.list_my_businesses() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_my_businesses() TO authenticated, service_role;