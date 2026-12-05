-- =========================================================
-- FENJIN · 雲端同步資料表
-- ---------------------------------------------------------
-- 用途：讓「奮進 FENJIN」App 的三種模式（刺青 / 素描 / 運動）
--       資料可跨裝置同步。
--
-- 設計：
--   * 以 user_id 隔離，每位使用者一筆狀態列（key = 'fenjin_state'）
--   * payload 為 jsonb，存放 App 完整狀態（分類、項目、工具清單）
--   * RLS 開啟：使用者只能讀寫自己的資料
--   * 可重複執行（idempotent）
-- =========================================================

-- ---------- 資料表 ----------
create table if not exists public.fenjin_app_data (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  key        text not null default 'fenjin_state',
  payload    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 每位使用者每個 key 只允許一筆（upsert 依賴此唯一鍵）
create unique index if not exists fenjin_app_data_user_key_uniq
  on public.fenjin_app_data (user_id, key);

create index if not exists fenjin_app_data_user_idx
  on public.fenjin_app_data (user_id, updated_at desc);

-- ---------- RLS ----------
alter table public.fenjin_app_data enable row level security;

drop policy if exists "fenjin_app_data_select_own" on public.fenjin_app_data;
create policy "fenjin_app_data_select_own"
  on public.fenjin_app_data
  for select
  using (auth.uid() = user_id);

drop policy if exists "fenjin_app_data_insert_own" on public.fenjin_app_data;
create policy "fenjin_app_data_insert_own"
  on public.fenjin_app_data
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "fenjin_app_data_update_own" on public.fenjin_app_data;
create policy "fenjin_app_data_update_own"
  on public.fenjin_app_data
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "fenjin_app_data_delete_own" on public.fenjin_app_data;
create policy "fenjin_app_data_delete_own"
  on public.fenjin_app_data
  for delete
  using (auth.uid() = user_id);

-- ---------- updated_at 自動更新 ----------
create or replace function public.fenjin_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists fenjin_app_data_touch on public.fenjin_app_data;
create trigger fenjin_app_data_touch
  before update on public.fenjin_app_data
  for each row execute function public.fenjin_touch_updated_at();

-- ---------- grants ----------
grant select, insert, update, delete on public.fenjin_app_data to authenticated;
