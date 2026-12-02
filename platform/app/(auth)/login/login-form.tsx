"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { login } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button className="auth2-submit" type="submit" disabled={pending}>
      {pending ? "登录中…" : "登录"}
    </button>
  );
}

export function LoginForm({ next, error, defaultEmail }: { next: string; error?: string; defaultEmail?: string }) {
  const [showPwd, setShowPwd] = useState(false);
  const [email, setEmail] = useState(defaultEmail || "zhou.wei@zhuxu.cn");
  const [password, setPassword] = useState("zhuxu@2026");

  return (
    <form action={login} className="auth2-form-body">
      <input type="hidden" name="next" value={next} />

      <label className="auth2-field">
        <span className="auth2-label">用户名 / 邮箱</span>
        <input
          className="auth2-input"
          name="email"
          type="text"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="liuzeman 或 name@company.com"
          required
        />
      </label>

      <label className="auth2-field">
        <span className="auth2-label">密码</span>
        <span className="auth2-pwd">
          <input
            className="auth2-input"
            name="password"
            type={showPwd ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
          <button
            className="auth2-eye"
            type="button"
            aria-label={showPwd ? "隐藏密码" : "显示密码"}
            onClick={() => setShowPwd((v) => !v)}
          >
            {showPwd ? "隐藏" : "显示"}
          </button>
        </span>
      </label>

      <div className="auth2-row">
        <label className="auth2-check">
          <input type="checkbox" name="remember" defaultChecked /> 保持登录
        </label>
        <a className="auth2-link" href="/forgot">忘记密码？</a>
      </div>

      {error ? (
        <div className="auth2-error" role="alert">
          <span aria-hidden>!</span>
          {error}
        </div>
      ) : null}

      <SubmitButton />

      <div className="auth2-demo">
        <span>演示环境</span>
        <button
          type="button"
          className="auth2-demo-fill"
          onClick={() => {
            setEmail("zhou.wei@zhuxu.cn");
            setPassword("zhuxu@2026");
          }}
        >
          填入 zhou.wei@zhuxu.cn / zhuxu@2026
        </button>
      </div>
    </form>
  );
}
