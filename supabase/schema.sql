-- Supabase 대시보드 > SQL Editor 에 붙여넣고 실행하세요.
create table if not exists ask_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  ip_hash text not null,
  scenario_id text,
  step_index int,
  question text not null,
  answer text
);
create index if not exists ask_logs_ip_time on ask_logs (ip_hash, created_at);
-- 브라우저(anon 키)에서는 접근 불가. 서버 함수는 service_role 키로 접근.
alter table ask_logs enable row level security;

-- 많이 막히는 단계 보기
-- select scenario_id, step_index, count(*) from ask_logs group by 1,2 order by 3 desc;
