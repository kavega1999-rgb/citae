# Platform control
- Platform-owner rights come only from the service-only platform_admins table through is_platform_admin(); every platform_* RPC checks it itself, and no email or client flag grants it; why: roles never live in editable data.
- Business access (trial/paid, expiry, block) lives in business_access, written only by platform RPCs; is_admin() is false and an appointments insert trigger refuses new bookings while a business is paused, so owner server functions keep checking is_admin; why: one database rule pauses panel and booking link together.
