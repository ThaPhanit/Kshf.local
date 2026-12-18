/* KSFH Media Planner: connection to the Supabase project that stores staff logins and added events.
   Both values come from Supabase: Project Settings > API (Project URL, and the publishable / anon key).
   They are meant to be public: what staff can change is decided by the database rules in supabase\setup.sql.
   Leave them empty to run the planner without logins. */
window.KSFH_CONFIG = {
  supabaseUrl: 'https://tiiauvryqcxwijwvjnrx.supabase.co',
  supabaseKey: 'sb_publishable_gQH0BLAfPA01aC-mcSmjTA_B0XFfGg7'
};
