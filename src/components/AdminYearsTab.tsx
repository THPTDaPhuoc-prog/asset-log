"use client";

import React, { useState } from "react";
import { Calendar, Plus, CheckCircle2 } from "lucide-react";
import type { AcademicYear } from "./types";

interface AdminYearsTabProps {
  years: AcademicYear[];
  onRefresh: () => void;
}

export default function AdminYearsTab({ years, onRefresh }: AdminYearsTabProps) {
  const [name, setName] = useState("");
  const [copyFromYearId, setCopyFromYearId] = useState<string>(
    years[0] ? String(years[0].id) : ""
  );
  const [copyCcdc, setCopyCcdc] = useState(true);
  const [copyClassrooms, setCopyClassrooms] = useState(true);
  const [setActive, setSetActive] = useState(true);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState("");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setCreating(true);
    try {
      const res = await fetch("/api/academic-years", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          copyFromYearId: copyFromYearId ? Number(copyFromYearId) : null,
          copyCcdc,
          copyClassrooms,
          setActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Tạo niên khóa thất bại");
      } else {
        setName("");
        setMsg("Đã tạo niên khóa mới thành công!");
        onRefresh();
      }
    } finally {
      setCreating(false);
    }
  }

  async function activateYear(id: number) {
    await fetch("/api/academic-years", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    onRefresh();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
          <Calendar className="w-5 h-5 text-blue-600" />
          Danh sách Niên khóa
        </h2>
        <div className="space-y-2.5">
          {years.map((y) => (
            <div
              key={y.id}
              className={`flex items-center justify-between p-3.5 rounded-xl border ${
                y.is_active
                  ? "border-blue-300 bg-blue-50/70"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div>
                <div className="font-bold text-slate-900">Niên khóa {y.name}</div>
                <div className="text-xs text-slate-500">
                  {y.is_active ? "Đang là niên khóa hiện hành (mặc định)" : "Niên khóa lưu trữ"}
                </div>
              </div>
              {y.is_active ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 bg-blue-100 px-3 py-1 rounded-full">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Đang kích hoạt
                </span>
              ) : (
                <button
                  onClick={() => activateYear(y.id)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Đặt làm hiện hành
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Create New */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
          <Plus className="w-5 h-5 text-emerald-600" />
          Tạo Niên khóa mới
        </h2>
        <form onSubmit={handleCreate} className="space-y-4">
          {msg && (
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-sm">
              {msg}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Tên niên khóa
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: 2027-2028"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Sao chép dữ liệu từ niên khóa trước (tùy chọn)
            </label>
            <select
              value={copyFromYearId}
              onChange={(e) => setCopyFromYearId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="">-- Không sao chép (tạo mới hoàn toàn) --</option>
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  Niên khóa {y.name}
                </option>
              ))}
            </select>
          </div>

          {copyFromYearId && (
            <div className="space-y-2 pl-1">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={copyCcdc}
                  onChange={(e) => setCopyCcdc(e.target.checked)}
                />
                Sao chép danh sách CCDC của các phòng ban
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={copyClassrooms}
                  onChange={(e) => setCopyClassrooms(e.target.checked)}
                />
                Sao chép tài sản 37 phòng học (giữ nguyên số phòng, Admin chỉnh lại tên lớp sau)
              </label>
            </div>
          )}

          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={setActive}
              onChange={(e) => setSetActive(e.target.checked)}
            />
            Kích hoạt làm niên khóa hiện hành ngay sau khi tạo
          </label>

          <button
            type="submit"
            disabled={creating}
            className="w-full py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-medium text-sm rounded-lg disabled:opacity-60 cursor-pointer"
          >
            {creating ? "Đang khởi tạo..." : "Tạo niên khóa mới"}
          </button>
        </form>
      </div>
    </div>
  );
}
