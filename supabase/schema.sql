-- Supabase 대시보드 > SQL Editor 에 붙여넣고 실행하세요.
create table if not exists ask_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  ip_hash text not null,
  device_hash text,  -- 브라우저·확장의 무작위 기기 번호 해시 (공용 와이파이에서 사람마다 따로 세기)
  user_hash text,    -- GitHub 로그인했으면 GitHub 번호 해시 (아이디 원본은 저장 안 함)
  scenario_id text,
  step_index int,
  question text not null,
  answer text
);
create index if not exists ask_logs_ip_time on ask_logs (ip_hash, created_at);
-- 이미 표를 만든 프로젝트는 아래 네 줄만 실행하면 돼요. (여러 번 실행해도 괜찮아요)
alter table ask_logs add column if not exists device_hash text;
create index if not exists ask_logs_device_time on ask_logs (device_hash, created_at);
alter table ask_logs add column if not exists user_hash text;
create index if not exists ask_logs_user_time on ask_logs (user_hash, created_at);
-- 브라우저(anon 키)에서는 접근 불가. 서버 함수는 service_role 키로 접근.
alter table ask_logs enable row level security;

-- 2026년 5월 30일 이후 만든 Supabase 프로젝트는 표를 자동으로 열어 주지 않아요.
-- 서버 함수(service_role)에만 읽기·쓰기를 열어요. anon(브라우저)에는 열지 않아요.
grant usage on schema public to service_role;
grant select, insert on public.ask_logs to service_role;

-- 많이 막히는 단계 보기
-- select scenario_id, step_index, count(*) from ask_logs group by 1,2 order by 3 desc;
