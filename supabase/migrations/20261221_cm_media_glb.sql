-- Let the CMS upload GLB 3D models (custom mascots / hero models) to the public media bucket.
-- The client also checks the file starts with the glTF magic bytes; uploads still need an admin session (existing storage policies).
update storage.buckets
set allowed_mime_types = (
  select array_agg(distinct m) from unnest(coalesce(allowed_mime_types, '{}') || array['model/gltf-binary']) m
)
where id = 'media';
