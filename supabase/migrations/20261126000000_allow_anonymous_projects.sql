-- Allow anonymous/unauthenticated users to read and write projects for development
-- Drop existing RLS policies
DROP POLICY IF EXISTS "Users can read own projects" ON public.projects;
DROP POLICY IF EXISTS "Users can create projects" ON public.projects;
DROP POLICY IF EXISTS "Users can update own projects" ON public.projects;
DROP POLICY IF EXISTS "Users can delete own projects" ON public.projects;
DROP POLICY IF EXISTS "Published projects are publicly readable" ON public.projects;

-- Disable RLS temporarily for development (this allows all operations)
-- If you want to keep RLS but allow anonymous, uncomment the policies below instead
ALTER TABLE public.projects DISABLE ROW LEVEL SECURITY;

-- Alternative: Keep RLS but allow anonymous access
-- Uncomment this section if you want to keep RLS enabled
-- CREATE POLICY "Anyone can read projects" ON public.projects FOR SELECT USING (true);
-- CREATE POLICY "Anyone can create projects" ON public.projects FOR INSERT WITH CHECK (true);
-- CREATE POLICY "Anyone can update projects" ON public.projects FOR UPDATE USING (true) WITH CHECK (true);
-- CREATE POLICY "Anyone can delete projects" ON public.projects FOR DELETE USING (true);
