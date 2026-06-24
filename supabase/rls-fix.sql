-- Deprecated helper.
-- The project now runs in private couple-space mode.
-- Use supabase/setup.sql instead; it creates couple_members, private Storage,
-- signed URL compatible policies, and member-only photos RLS.

select 'Run supabase/setup.sql for the private couple-space RLS setup.' as message;
