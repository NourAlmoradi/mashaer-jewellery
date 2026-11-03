-- Memories are written only through save_memory and admin_reset_memory_pin, which check
-- that the token belongs to the caller's order. These policies checked only order_id.
drop policy if exists "owner upserts memory" on public.memories;
drop policy if exists "owner updates memory" on public.memories;
