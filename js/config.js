/* ==========================================================
   Public Supabase settings, safe to expose in the browser:
   data is protected by Row Level Security (see supabase/schema.sql).
   NEVER put the service_role key in any front-end file.
   Supabase Dashboard -> Project Settings -> API
   ========================================================== */

const SUPABASE_URL = "https://dbdmrmqvkkvqnybbbcli.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_tsLsAeVneU8-V11QOAl7ZQ_rPcPJTnj";
