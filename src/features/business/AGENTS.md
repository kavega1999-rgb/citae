# Business presentation
- New-business creation enters URL-driven guided setup using existing editors: information, branding, hours, professionals, services, with service assignments last; why: one focused section at a time without duplicating save logic.
- Independent businesses use one automatically initialized professional, automatic service links and business hours as authoritative; why: no duplicate profile or schedule setup.
- Keep list positions internal and preserve them on edits; why: owners should not need technical ordering fields.
- The public page reads address, map link and paused state through get_public_business_info; the map is a Google Maps Embed iframe with the connector's browser key, with a plain "Cómo llegar" link when there is no key; why: no geocoding or paid calls.
- Public pages get logo and photo URLs only from signPublicMedia (current logo, active professionals); storage read on business-media is owner-only; why: no storage rule grants reads without an owner check.
