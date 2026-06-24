import { useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

interface AuthPanelProps {
  user: User | null;
  loading: boolean;
  onToast: (message: string) => void;
}

export function AuthPanel({ user, loading, onToast }: AuthPanelProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!supabase) {
      onToast("先配置 Supabase，才能登录情侣云相册。");
      return;
    }

    setSubmitting(true);

    const result =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });

    setSubmitting(false);

    if (result.error) {
      onToast(result.error.message);
      return;
    }

    onToast(mode === "login" ? "欢迎回来，回忆本已经打开。" : "注册成功，请按邮箱设置完成登录。");
  };

  const signOut = async () => {
    if (!supabase) {
      return;
    }

    await supabase.auth.signOut();
    onToast("已经退出登录。");
  };

  if (!isSupabaseConfigured) {
    return (
      <article className="auth-panel">
        <span>☁️</span>
        <div>
          <strong>云端照片墙未配置</strong>
          <p>配置 Supabase 环境变量后，就能登录和同步照片。</p>
        </div>
      </article>
    );
  }

  if (loading) {
    return (
      <article className="auth-panel">
        <span>♡</span>
        <div>
          <strong>正在确认登录状态</strong>
          <p>等一小会儿，情侣云相册马上打开。</p>
        </div>
      </article>
    );
  }

  if (user) {
    return (
      <article className="auth-panel is-signed-in">
        <span>💌</span>
        <div>
          <strong>{user.email}</strong>
          <p>已经进入小冉和小芦的云端照片墙。</p>
        </div>
        <button type="button" onClick={signOut}>
          退出登录
        </button>
      </article>
    );
  }

  return (
    <form className="auth-panel auth-form" onSubmit={submit}>
      <span>🔐</span>
      <div className="auth-fields">
        <strong>{mode === "login" ? "登录情侣云相册" : "注册情侣云相册"}</strong>
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="邮箱"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="密码"
          minLength={6}
          required
        />
      </div>
      <div className="auth-actions">
        <button type="submit" className="primary-button" disabled={submitting}>
          {mode === "login" ? "登录" : "注册"}
        </button>
        <button
          type="button"
          onClick={() => setMode(mode === "login" ? "signup" : "login")}
        >
          {mode === "login" ? "去注册" : "去登录"}
        </button>
      </div>
    </form>
  );
}
