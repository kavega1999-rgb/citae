DROP POLICY IF EXISTS business_media_read ON storage.objects;

CREATE POLICY business_media_owner_read ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'business-media'
  AND EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role = 'owner'
      AND ur.business_id::text = (storage.foldername(name))[1]
  )
);