-- ============================================================================
-- Archiv — optional starter content (SQL alternative)
-- ============================================================================
-- Run this in the Supabase SQL editor ONLY if you want the same starter
-- content the in-app button ("Load my starter folders & proofs") inserts.
-- It is the same real facts about Subash — nothing invented. The JLPT N4 68%
-- progress is a starting point Subash picked, not an exam score.
--
-- Before running: change 'subash' below to the profile's username if it is
-- different. The profile must already exist (sign in once first). The block
-- does nothing if the profile already has folders or proofs, so re-running
-- it is safe.
-- ============================================================================

do $$
declare
  owner_id uuid;
  f_hacking uuid;
  f_japanese uuid;
  f_ai uuid;
  f_cyber uuid;
  f_python uuid;
  f_linux uuid;
  f_web uuid;
  f_cloud uuid;
  s_skills uuid;
  s_projects uuid;
  s_achievements uuid;
  s_learnings uuid;
begin
  select id into owner_id from public.profiles where username = 'subash';
  if owner_id is null then
    raise notice 'No profile with username subash — sign in once first, then re-run.';
    return;
  end if;

  if exists (select 1 from public.folders where owner_id = owner_id)
     or exists (select 1 from public.proofs where owner_id = owner_id) then
    raise notice 'Profile already has folders or proofs — starter content not added.';
    return;
  end if;

  -- Profile: bio, location and the current goal Subash picked.
  -- Links are his verified public ones only; LinkedIn and CV are not here
  -- because their URLs are unknown — he adds them in Edit profile.
  -- NOTE: run migration 002_profile_links.sql (or the full schema.sql)
  -- before this file on a database created before profile links existed.
  update public.profiles
     set name = 'Subash',
         bio = 'B.Tech AI & Data Science student at VSB College of Engineering Technical Campus, Coimbatore. Founder of Nientra — Work Less. Win More. I learn by building, and I post a little proof of what I learned every day: hacking, Japanese, and building things with AI.',
         location = 'Coimbatore, India',
         goal_title = 'JLPT N4',
         goal_progress = 68,
         links = '[{"id":"seed-website","label":"Portfolio","url":"https://subashmk.xyz","kind":"website"},{"id":"seed-nientra","label":"Nientra","url":"https://nientra.xyz","kind":"website"},{"id":"seed-github","label":"GitHub","url":"https://github.com/subasmk","kind":"github"}]'::jsonb
   where id = owner_id;

  -- Folders (top-level skills row).
  insert into public.folders (id, owner_id, name, color, "order", section_id, parent_id)
    values (gen_random_uuid(), owner_id, 'Hacking', '#e07a3f', 1, null, null) returning id into f_hacking;
  insert into public.folders (id, owner_id, name, color, "order", section_id, parent_id)
    values (gen_random_uuid(), owner_id, 'Japanese', '#5d9151', 2, null, null) returning id into f_japanese;
  insert into public.folders (id, owner_id, name, color, "order", section_id, parent_id)
    values (gen_random_uuid(), owner_id, 'AI & Data Science', '#5b7fb8', 3, null, null) returning id into f_ai;
  insert into public.folders (id, owner_id, name, color, "order", section_id, parent_id)
    values (gen_random_uuid(), owner_id, 'Cybersecurity', '#d99a35', 4, null, null) returning id into f_cyber;
  insert into public.folders (id, owner_id, name, color, "order", section_id, parent_id)
    values (gen_random_uuid(), owner_id, 'Python', '#4a7fb5', 5, null, null) returning id into f_python;
  insert into public.folders (id, owner_id, name, color, "order", section_id, parent_id)
    values (gen_random_uuid(), owner_id, 'Linux', '#7a5fa8', 6, null, null) returning id into f_linux;
  insert into public.folders (id, owner_id, name, color, "order", section_id, parent_id)
    values (gen_random_uuid(), owner_id, 'Web Development', '#3f9d8a', 7, null, null) returning id into f_web;
  insert into public.folders (id, owner_id, name, color, "order", section_id, parent_id)
    values (gen_random_uuid(), owner_id, 'Cloud Computing', '#6b8fc7', 8, null, null) returning id into f_cloud;

  -- Sections (public, so the public preview shows them).
  insert into public.sections (id, owner_id, title, accent, "order", visibility)
    values (gen_random_uuid(), owner_id, 'Skills', 'sage', 1, 'public') returning id into s_skills;
  insert into public.sections (id, owner_id, title, accent, "order", visibility)
    values (gen_random_uuid(), owner_id, 'Projects', 'blue', 2, 'public') returning id into s_projects;
  insert into public.sections (id, owner_id, title, accent, "order", visibility)
    values (gen_random_uuid(), owner_id, 'Achievements', 'gold', 3, 'public') returning id into s_achievements;
  insert into public.sections (id, owner_id, title, accent, "order", visibility)
    values (gen_random_uuid(), owner_id, 'Learnings', 'teal', 4, 'public') returning id into s_learnings;

  -- Section cards: Skills (9).
  insert into public.section_cards (section_id, title, description, link_label, link_url, date_label, "order", verification) values
    (s_skills, 'Cybersecurity', 'Breaking and securing systems in a safe home lab — web, network and app security.', 'Nientra — Flow', 'https://nientra.xyz', 'Ongoing', 1, '{"status":"self"}'),
    (s_skills, 'App development', 'Building real Android apps people can install and use, like TrackMe.', 'TrackMe on GitHub', 'https://github.com/Nientra/Trackme', 'Ongoing', 2, '{"status":"self"}'),
    (s_skills, 'Game development', 'Building playable games — most recently Chaos Protocol, an asymmetric co-op 3D puzzle game.', 'Chaos Protocol', 'https://github.com/SujanS-B-Tech/chaos_protocol_game', 'Ongoing', 3, '{"status":"self"}'),
    (s_skills, 'Blockchain / Web3', 'Learning how decentralised apps and on-chain systems work.', '', '', 'Learning', 4, '{"status":"self"}'),
    (s_skills, 'DevOps', 'Shipping and keeping apps running — deploys, keep-alives and automation.', '', '', 'Learning', 5, '{"status":"self"}'),
    (s_skills, 'Full stack development', 'React front-ends, APIs and MySQL back-ends — end to end.', 'Nientra', 'https://nientra.xyz', 'Ongoing', 6, '{"status":"self"}'),
    (s_skills, 'Cloud computing', 'Deploying on Vercel and Render, and learning cloud fundamentals.', '', '', 'Learning', 7, '{"status":"self"}'),
    (s_skills, 'AI engineering & agents', 'Building AI tools and agents — mock-interview coaching, offline tooling, and Nientra''s Nova products.', 'Nientra — Nova', 'https://nientra.xyz', 'Ongoing', 8, '{"status":"self"}'),
    (s_skills, 'Reverse engineering', 'Static analysis of Android apps and understanding how software really works.', '', '', 'Learning', 9, '{"status":"self"}');

  -- Section cards: Projects (5).
  insert into public.section_cards (section_id, title, description, link_label, link_url, date_label, "order", verification) values
    (s_projects, 'TrackMe', 'Live free Android app — track what matters, on your phone.', 'TrackMe releases', 'https://github.com/Nientra/Trackme/releases', 'Live now', 1, '{"status":"self"}'),
    (s_projects, 'MockMentor', 'AI mock-interview coach — practise interviews with an AI interviewer.', 'Nientra', 'https://nientra.xyz', '2026', 2, '{"status":"self"}'),
    (s_projects, 'DSA Quest', 'Duolingo-style DSA learning app — practise data structures and algorithms a little every day.', 'Nientra', 'https://nientra.xyz', '2026', 3, '{"status":"self"}'),
    (s_projects, 'ReconTriage', 'Offline bug-bounty toolkit (Python stdlib only, Termux-ready) — ranks URLs by bug class, audits headers, and drafts reports with a computed CVSS score. Sends zero requests to any target.', 'Nientra Lab (training target)', 'https://nientra-lab.vercel.app', 'Dec 2026', 4, '{"status":"self"}'),
    (s_projects, 'Nientra', 'His startup — Work Less. Win More. Nova (own products), Flow (technology services) and Studio (creative services).', 'nientra.xyz', 'https://nientra.xyz', 'Founded Oct 2026', 5, '{"status":"self"}');

  -- Section cards: Achievements (1) and Learnings (3).
  insert into public.section_cards (section_id, title, description, link_label, link_url, date_label, "order", verification) values
    (s_achievements, 'Nientra accepted into the NVIDIA Inception Program', 'Nientra was accepted into NVIDIA Inception, the program for AI startups.', 'NVIDIA Inception', 'https://www.nvidia.com/en-us/startups/', 'Dec 2026', 1, '{"status":"self"}'),
    (s_learnings, 'Japanese, every day', 'Daily Japanese practice — working towards JLPT N4.', '', '', 'Daily', 1, '{"status":"self"}'),
    (s_learnings, 'Hacking, every day', 'Daily hands-on hacking practice in a safe home lab.', 'Nientra Lab', 'https://nientra-lab.vercel.app', 'Daily', 2, '{"status":"self"}'),
    (s_learnings, 'AI & Data Science degree', 'B.Tech AI & Data Science at VSB College of Engineering Technical Campus, Coimbatore.', '', '', 'Ongoing', 3, '{"status":"self"}');

  -- Proofs. Only the 3 pinned best proofs are public; the rest stay private.
  -- Verification is "self" throughout: nothing is marked verified without a
  -- server-side fetch. Nientra Lab links are plain links, not repo sources.
  insert into public.proofs (owner_id, folder_id, section_id, title, description, photo_url, photos, links, date, pinned, visibility, verification) values
    (owner_id, f_ai, null, 'Nientra accepted into NVIDIA Inception', 'Nientra was accepted into the NVIDIA Inception Program. A real milestone for the startup — access to NVIDIA''s startup resources, training and community for AI builders.', null, '{}', '[{"label":"NVIDIA Inception","url":"https://www.nvidia.com/en-us/startups/"}]', '2026-12-19', true, 'public', '{"status":"self"}'),
    (owner_id, f_japanese, null, 'Practised Japanese verb patterns', 'Worked through the te-form and nai-form in my notebook and made example sentences. Finally feels less confusing — will review tomorrow with audio.', null, '{}', '[{"label":"My Japanese notes (sample)","url":"https://nientra.xyz"}]', '2026-12-20', true, 'public', '{"status":"self"}'),
    (owner_id, f_hacking, null, 'ReconTriage demo ready — paste the URL, the tool does the work', 'Verified ReconTriage v1.2 on my phone in Termux: pasted two Nientra Lab URLs and it ranked the IDOR first, then the SQLi page. One-step demo, ready for the college review.', null, '{}', '[{"label":"Nientra Recon Lab","url":"https://nientra-lab.vercel.app"},{"label":"Nientra","url":"https://nientra.xyz"}]', '2026-12-18', true, 'public', '{"status":"self"}'),
    (owner_id, f_hacking, null, 'Wi-Fi handshake capture on my own test AP', 'Captured a WPA2 handshake from my own test AP in the home lab and verified the recovery workflow offline. Practised with a weak lab password to confirm the pipeline, then cleaned up and archived the capture with notes.', null, '{}', '[{"label":"Lab notes (sample)","url":"https://nientra-lab.vercel.app"}]', '2026-12-18', false, 'private', '{"status":"self"}'),
    (owner_id, f_hacking, null, 'Home lab network map & segmentation', 'Drew out the home lab network — router, switch and isolated ranges — so every test stays inside my own equipment.', null, '{}', '[]', '2026-12-19', false, 'private', '{"status":"self"}'),
    (owner_id, f_cyber, null, 'Nmap scan of my isolated lab range', 'Ran an Nmap scan against my own isolated lab range and learned to read common open ports safely. No external targets — lab only.', null, '{}', '[{"label":"Nientra Lab","url":"https://nientra-lab.vercel.app"}]', '2026-12-08', false, 'private', '{"status":"self"}'),
    (owner_id, f_cyber, null, 'Reflected XSS — lab shop test page', 'Found the reflected XSS on the Nientra Lab search page (?q) and wrote up how the input flows into the page. Deliberately vulnerable training target, fake data only.', null, '{}', '[{"label":"Nientra Lab","url":"https://nientra-lab.vercel.app"}]', '2026-12-14', false, 'private', '{"status":"self"}'),
    (owner_id, f_python, null, 'Automated a small daily task with Python', 'Wrote a small Python script (stdlib only) to automate a repetitive daily task — no new dependencies, runs anywhere including Termux.', null, '{}', '[]', '2026-12-11', false, 'private', '{"status":"self"}'),
    (owner_id, f_linux, null, 'Linux privilege escalation chain — lab notes', 'Worked through a privilege escalation chain in the lab: checking SUID binaries and reading the output carefully before trying anything.', null, '{}', '[]', '2026-12-16', false, 'private', '{"status":"self"}'),
    (owner_id, f_ai, null, 'Trained my first ML model', 'Cleaned a dataset, trained a regression model and plotted the results. First end-to-end machine learning run, from raw data to a chart.', null, '{}', '[]', '2026-12-08', false, 'private', '{"status":"self"}'),
    (owner_id, f_web, null, 'Shipped a site update to nientra.xyz', 'Pushed an update to the Nientra site and watched Vercel auto-deploy it. Small change, live in minutes.', null, '{}', '[{"label":"nientra.xyz","url":"https://nientra.xyz"}]', '2026-12-17', false, 'private', '{"status":"self"}'),
    (owner_id, f_cloud, null, 'Set up a keep-alive so the demo stops sleeping', 'Added a small scheduled ping so the Render demo stays awake instead of sleeping between visits.', null, '{}', '[]', '2026-12-06', false, 'private', '{"status":"self"}');

  raise notice 'Starter content added: 8 folders, 4 sections, 18 cards, 12 proofs (3 public).';
end $$;
