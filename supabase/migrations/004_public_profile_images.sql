-- ============================================================================
-- 004_public_profile_images.sql — a profile photo is public
-- ============================================================================
-- Until now only a public proof's photo could be read by anyone, so a visitor
-- opening a profile got no signed URL for the avatar, banner or background and
-- the photo rendered blank. These three files are shown on the profile itself,
-- so they are readable by anyone; proof photos keep their own rules.
-- Safe to re-run.
-- ============================================================================

drop policy if exists proof_photos_read_public_profile_image on storage.objects;
create policy proof_photos_read_public_profile_image on storage.objects
  for select using (
    bucket_id = 'proof-photos'
    and (
      name like '%/avatar-%'
      or name like '%/banner-%'
      or name like '%/background-%'
    )
  );
