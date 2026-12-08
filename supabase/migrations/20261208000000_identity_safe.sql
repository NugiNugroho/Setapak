-- Pengaman: menghapus identitas tidak boleh ikut menghapus langkah (habit) & riwayatnya.
-- Sebelumnya relasi memakai ON DELETE CASCADE. Aman dijalankan ulang.
alter table public.habits drop constraint if exists habits_identity_id_fkey;
alter table public.habits
  add constraint habits_identity_id_fkey foreign key (identity_id) references public.identities (id) on delete restrict;
