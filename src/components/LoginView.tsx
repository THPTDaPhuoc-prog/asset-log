"use client";

import React, { useState } from "react";
import { Building2, Lock, User, LogIn } from "lucide-react";

interface LoginViewProps {
  onSuccess: () => void;
}

export default function LoginView({ onSuccess }: LoginViewProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Đăng nhập thất bại");
      } else {
        onSuccess();
      }
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-slate-50 to-indigo-50 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200/80 overflow-hidden">
        <div className="bg-blue-700 px-6 py-7 text-white text-center">
          <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center mx-auto mb-3 shadow-md overflow-hidden border-2 border-white/80">
            <img src="/logo-daphuoc.png" alt="Logo THPT Đa Phước" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">AssetLog</h1>
          <p className="text-blue-100 text-sm mt-1">
            Phần mềm Kê khai &amp; Kiểm kê Tài sản
          </p>
          <p className="text-xs text-blue-200 mt-0.5 font-medium uppercase tracking-wider">
            Trường THPT Đa Phước
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Tên đăng nhập
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="VD: tinhoc, gvcn_10a1, admin..."
                className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
                autoFocus
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Mật khẩu
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-medium py-2.5 rounded-lg transition-colors text-sm cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {loading ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>

          <p className="text-xs text-slate-500 text-center pt-2">
            Tài khoản được cấp bởi Quản trị viên nhà trường.
          </p>
        </form>
      </div>

      <div className="mt-8 text-center space-y-1">
        <p className="text-sm font-semibold text-slate-700">Trường THPT Đa Phước</p>
        <p className="text-xs text-slate-500">D14/410A Ấp 21, xã Hưng Long, TPHCM</p>
        <p className="text-xs text-slate-400 mt-4">
          Phần mềm AssetLog — Lập trình và phát triển bởi thầy Phạm Lê Thắng Hùng
        </p>
      </div>
    </div>
  );
}
