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

-- ========================================
-- AI 질문 사용량 제한 및 동시 요청 방지
-- ========================================

-- 질문 처리 상태 관리
alter table public.ask_logs
add column if not exists status text
not null default 'completed';

-- 전체 사용량 조회 성능 개선
create index if not exists ask_logs_created_at
on public.ask_logs (created_at);

-- 답변 및 처리 상태 업데이트 권한
grant update on public.ask_logs to service_role;

-- 질문 횟수 검증 및 예약 함수
create or replace function public.reserve_ask(
  p_ip_hash text,
  p_device_hash text,
  p_user_hash text,
  p_scenario_id text,
  p_step_index int,
  p_question text,
  p_daily_limit int,
  p_login_limit int,
  p_ip_limit int,
  p_global_daily_limit int,
  p_global_monthly_limit int
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_today timestamptz;
  v_month timestamptz;
  v_count bigint;
  v_id bigint;
begin
  -- 동시에 여러 요청이 제한을 우회하지 못하도록 잠금
  perform pg_catalog.pg_advisory_xact_lock(20261214);

  -- 한국 시간 기준 일일·월간 시작 시점
  v_today :=
    date_trunc('day', now() at time zone 'Asia/Seoul')
    at time zone 'Asia/Seoul';

  v_month :=
    date_trunc('month', now() at time zone 'Asia/Seoul')
    at time zone 'Asia/Seoul';

  -- 잘못된 제한값 차단
  if p_daily_limit is null or p_daily_limit <= 0
    or p_login_limit is null or p_login_limit <= 0
    or p_ip_limit is null or p_ip_limit <= 0
    or p_global_daily_limit is null or p_global_daily_limit <= 0
    or p_global_monthly_limit is null or p_global_monthly_limit <= 0
  then
    raise exception 'Invalid usage limits';
  end if;

  -- 전체 일일 질문 제한
  select count(*) into v_count
  from public.ask_logs
  where created_at >= v_today;

  if v_count >= p_global_daily_limit then
    return jsonb_build_object(
      'allowed', false,
      'reason', 'global_daily_limit'
    );
  end if;

  -- 전체 월간 질문 제한
  select count(*) into v_count
  from public.ask_logs
  where created_at >= v_month;

  if v_count >= p_global_monthly_limit then
    return jsonb_build_object(
      'allowed', false,
      'reason', 'global_monthly_limit'
    );
  end if;

  -- 로그인 사용자 제한
  if p_user_hash is not null then
    select count(*) into v_count
    from public.ask_logs
    where user_hash = p_user_hash
      and created_at >= v_today;

    if v_count >= p_login_limit then
      return jsonb_build_object(
        'allowed', false,
        'reason', 'login_limit'
      );
    end if;

  -- 비로그인 사용자 제한
  elsif p_device_hash is not null then
    select count(*) into v_count
    from public.ask_logs
    where device_hash = p_device_hash
      and created_at >= v_today;

    if v_count >= p_daily_limit then
      return jsonb_build_object(
        'allowed', false,
        'reason', 'device_limit'
      );
    end if;

    select count(*) into v_count
    from public.ask_logs
    where ip_hash = p_ip_hash
      and created_at >= v_today;

    if v_count >= p_ip_limit then
      return jsonb_build_object(
        'allowed', false,
        'reason', 'ip_limit'
      );
    end if;

  -- 기기 번호가 없는 사용자 제한
  else
    select count(*) into v_count
    from public.ask_logs
    where ip_hash = p_ip_hash
      and created_at >= v_today;

    if v_count >= p_daily_limit then
      return jsonb_build_object(
        'allowed', false,
        'reason', 'daily_limit'
      );
    end if;
  end if;

  -- OpenAI 호출 전에 질문 횟수 예약
  insert into public.ask_logs (
    ip_hash,
    device_hash,
    user_hash,
    scenario_id,
    step_index,
    question,
    status
  )
  values (
    p_ip_hash,
    p_device_hash,
    p_user_hash,
    p_scenario_id,
    p_step_index,
    p_question,
    'pending'
  )
  returning id into v_id;

  return jsonb_build_object(
    'allowed', true,
    'id', v_id
  );
end;
$$;

-- 외부 사용자의 함수 직접 실행 차단
revoke all on function public.reserve_ask(
  text, text, text, text, int, text,
  int, int, int, int, int
) from public, anon, authenticated;

-- 서버에서만 실행 가능하도록 허용
grant execute on function public.reserve_ask(
  text, text, text, text, int, text,
  int, int, int, int, int
) to service_role;