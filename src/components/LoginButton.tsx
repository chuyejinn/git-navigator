import { useState } from 'react';
import { loginFailed, loginUrl } from '../lib/auth';
import { useMe } from './useMe';

// 위쪽 막대 오른쪽: GitHub 로그인 버튼 또는 내 아이디 (로그인은 선택, SPEC 5-4)
export default function LoginButton() {
  const [who, signOut] = useMe();
  const [open, setOpen] = useState(false);
  if (!who?.enabled) return null; // 서버에 로그인 키가 없으면 안 보여요

  if (!who.login)
    return (
      <div className="login">
        <a className="login-btn" href={loginUrl(location.hash)} title={`로그인하면 AI 질문을 하루 ${who.loginLimit}번까지 할 수 있어요`}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
          </svg>
          GitHub 로그인
        </a>
        {loginFailed(location.search) && <span className="login-fail">로그인하지 못했어요. 다시 눌러 주세요.</span>}
      </div>
    );

  return (
    // 메뉴 밖을 누르면 닫혀요
    <div className="login" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button type="button" className="login-me" aria-expanded={open} onClick={() => setOpen(!open)}>
        <img src={`https://github.com/${who.login}.png?size=48`} alt="" width="24" height="24" />
        {who.login}
      </button>
      {open && (
        <div className="login-menu">
          <p>AI 질문 하루 {who.loginLimit}번</p>
          <button type="button" onClick={() => (setOpen(false), signOut())}>
            로그아웃
          </button>
        </div>
      )}
    </div>
  );
}
