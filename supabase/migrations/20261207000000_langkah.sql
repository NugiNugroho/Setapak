-- Langkah: habit (rutin) dan track (diukur) tampil sebagai satu kesatuan.
-- Habit kini bisa langsung ditautkan ke Tujuan (goal). Aman dijalankan ulang.
alter table public.habits add column if not exists goal_id uuid references public.goals on delete set null;
create index if not exists habits_goal_id on public.habits (goal_id);
