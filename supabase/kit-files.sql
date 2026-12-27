-- =============================================================
-- Kit files: link every Pro Toolkit kit to its ZIP in the private R2 bucket "kits".
-- Run this in Supabase > SQL Editor ONLY AFTER all ZIPs are uploaded to R2,
-- otherwise a buyer could use up their single download on a missing file.
-- =============================================================

-- Kits that were "price on request" before and are not in the original seed
insert into public.products (id, title, type, price_inr, validity_days, max_downloads) values
  ('pmc-proposal',     'Project Management Consultancy Fee Proposal',   'kit', 500, 90, 1),
  ('sketchup-2000',    'SketchUp Interior Residential Models (2000+)',  'kit', 500, 90, 1),
  ('construction-kit', 'Construction Complete Kit',                     'kit', 500, 90, 1)
on conflict (id) do nothing;

-- One ZIP per kit, stored in the bucket root as <kit-id>.zip
update public.products
   set file_path = id || '.zip'
 where type = 'kit'
   and id in (
     'excel-sheets-38', 'bbs-excel', 'fee-guide', 'architect-proposals', 'construction-agreement',
     'interior-contract', 'false-ceiling-contract', 'material-labour-agreement', 'turnkey-interior',
     'pmc-proposal', 'civil-checklist', 'mivan-guide', 'billing-engineer', 'qa-qc', 'site-documents',
     'interior-checklist', 'dimensions-handbook', 'marble-polish', 'carpenter-rates', 'plumbing-pricing',
     'demolition-quotation', 'interior-drawings', 'sketchup-1000', 'construction-kit'
   );

-- Not uploaded yet: run these one at a time after each ZIP is in R2
-- update public.products set file_path = 'autocad-blocks.zip' where id = 'autocad-blocks';
-- update public.products set file_path = 'laminates.zip'      where id = 'laminates';
-- update public.products set file_path = 'sketchup-2000.zip'  where id = 'sketchup-2000';

-- Check: every kit should show a file_path
select id, title, price_inr, file_path from public.products where type = 'kit' order by id;
