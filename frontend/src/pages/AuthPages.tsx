import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { api } from "../api";
import { useToast } from "../toast";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-slate-100 p-4 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [email, setEmail] = useState("student@study.local");
  const [password, setPassword] = useState("Student123!");
  const [err, setErr] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      const user = await login(email, password);
      toast("Signed in");
      nav(user.role === "ADMIN" ? "/admin" : "/");
    } catch (error) {
      setErr((error as Error).message);
    }
  }

  return (
    <Card title="Sign in">
      <form className="grid gap-3" onSubmit={onSubmit}>
        <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required aria-label="Email" />
        <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required aria-label="Password" />
        {err ? <p className="text-sm text-rose-600">{err}</p> : null}
        <button className="btn" type="submit">
          Continue
        </button>
      </form>
      <p className="mt-4 text-sm text-slate-500">
        New student? <Link className="text-blue-600" to="/register">Create an account</Link>
      </p>
      <p className="mt-2 text-sm text-slate-500">
        <Link to="/forgot">Forgot password</Link>
      </p>
      <p className="mt-4 text-xs text-slate-400">Demo admin: admin@study.local / Admin123!</p>
    </Card>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await register(name, email, password);
      nav("/");
    } catch (error) {
      setErr((error as Error).message);
    }
  }

  return (
    <Card title="Create student account">
      <form className="grid gap-3" onSubmit={onSubmit}>
        <input className="input" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="input" type="password" placeholder="Password (min 8)" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {err ? <p className="text-sm text-rose-600">{err}</p> : null}
        <button className="btn" type="submit">
          Register
        </button>
      </form>
    </Card>
  );
}

export function ForgotPage() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [shown, setShown] = useState("");
  const [password, setPassword] = useState("");

  return (
    <Card title="Reset password">
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = await api.post<{ resetToken?: string }>("/auth/forgot-password", { email });
          setShown(data.resetToken ?? "");
          toast("If the account exists, a local reset token was issued");
        }}
      >
        <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <button className="btn" type="submit">
          Request reset
        </button>
      </form>
      {shown ? <p className="mt-3 break-all text-xs">Local reset token: {shown}</p> : null}
      <form
        className="mt-6 grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          await api.post("/auth/reset-password", { token, newPassword: password });
          toast("Password updated");
        }}
      >
        <input className="input" placeholder="Reset token" value={token} onChange={(e) => setToken(e.target.value)} />
        <input className="input" type="password" placeholder="New password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn" type="submit">
          Set new password
        </button>
      </form>
    </Card>
  );
}
