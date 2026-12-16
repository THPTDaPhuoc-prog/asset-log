"use client";

import React, { useEffect, useState } from "react";
import { Download, FileEdit, Search, CheckCircle2 } from "lucide-react";
import ClassroomEditor from "./ClassroomEditor";
import type { ClassroomAssignment, ManagedUser } from "./types";

interface AdminClassroomsTabProps {
  academicYearId: number;
  academicYearName: string;
}

export default function AdminClassroomsTab({
  academicYearId,
  academicYearName,
}: AdminClassroomsTabProps) {
  const [classrooms, setClassrooms] = useState<ClassroomAssignment[]>([]);
  const [gvcnUsers, setGvcnUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number | null>(null);
  const [gradeFilter, setGradeFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    setSelectedAssignmentId(null);
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academicYearId]);

  async function loadAll() {
    setLoading(true);
    try {
      const [cRes, uRes] = await Promise.all([
        fetch(`/api/classrooms?academicYearId=${academicYearId}`),
        fetch("/api/users"),
      ]);
      const cData = await cRes.json();
      const uData = await uRes.json();
      if (cRes.ok) setClassrooms(cData.classrooms || []);
      if (uRes.ok) {
        setGvcnUsers(
          (uData.users || []).filter((u: ManagedUser) => u.role === "GVCN")
        );
      }
    } finally {
      setLoading(false);
    }
  }

  async function updateAssignment(
    assignmentId: number,
    patch: { class_name?: string; teacher_user_id?: number | null }
  ) {
    const res = await fetch("/api/classrooms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assignment_id: assignmentId, ...patch }),
    });
    if (res.ok) {
      setToast("Đã cập nhật phân công phòng học");
      setTimeout(() => setToast(""), 2000);
      await loadAll();
    }
  }

  if (selectedAssignmentId !== null) {
    return (
      <ClassroomEditor
        assignmentId={selectedAssignmentId}
        userRole="ADMIN"
        onBack={() => setSelectedAssignmentId(null)}
        onSaved={loadAll}
      />
    );
  }

  const filtered = classrooms.filter((c) => {
    if (gradeFilter === "10" && c.grade !== 10) return false;
    if (gradeFilter === "11" && c.grade !== 11) return false;
    if (gradeFilter === "12" && c.grade !== 12) return false;
    if (gradeFilter === "EMPTY" && c.class_name !== "") return false;
    const q = search.trim().toLowerCase();
    if (
      q &&
      !c.room_number.toLowerCase().includes(q) &&
      !c.class_name.toLowerCase().includes(q) &&
      !c.teacher_name.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Quản lý 37 Phòng học cố định — NH {academicYearName}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Số thứ tự phòng (P.01 – P.37) cố định theo sơ đồ trường. Admin có thể thay đổi tên lớp và GVCN cho từng niên khóa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toast && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {toast}
            </span>
          )}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm phòng, lớp, GVCN..."
              className="pl-8 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white w-48"
            />
          </div>
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Tất cả ({classrooms.length})</option>
            <option value="10">Khối 10</option>
            <option value="11">Khối 11</option>
            <option value="12">Khối 12</option>
            <option value="EMPTY">Chưa gán lớp</option>
          </select>
        </div>
      </div>

      <div className="p-4 overflow-x-auto">
        {loading ? (
          <div className="py-12 text-center text-slate-500 text-sm">Đang tải danh sách phòng...</div>
        ) : (
          <table className="w-full border-collapse text-sm min-w-[850px]">
            <thead>
              <tr className="bg-slate-100 text-slate-700 text-left border-b border-slate-200">
                <th className="px-3 py-2.5 font-semibold w-24">Phòng số</th>
                <th className="px-3 py-2.5 font-semibold">Vị trí (Dãy / Lầu)</th>
                <th className="px-3 py-2.5 font-semibold w-32">Lớp (NH {academicYearName})</th>
                <th className="px-3 py-2.5 font-semibold w-60">GVCN phụ trách</th>
                <th className="px-3 py-2.5 font-semibold w-28 text-center">Đã kê khai</th>
                <th className="px-3 py-2.5 font-semibold w-48 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c.assignment_id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-bold text-blue-700">{c.room_number}</td>
                  <td className="px-3 py-2.5 text-slate-600 text-xs">
                    {c.building} • {c.floor}
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="text"
                      defaultValue={c.class_name}
                      onBlur={(e) => {
                        const val = e.target.value.trim().toUpperCase();
                        if (val !== c.class_name) {
                          updateAssignment(c.assignment_id, { class_name: val });
                        }
                      }}
                      placeholder="VD: 10A1"
                      className="w-24 px-2 py-1 border border-slate-300 rounded text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={c.teacher_user_id ?? ""}
                      onChange={(e) =>
                        updateAssignment(c.assignment_id, {
                          teacher_user_id: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="w-full px-2 py-1 border border-slate-300 rounded text-sm bg-white"
                    >
                      <option value="">-- Chưa gán GVCN --</option>
                      {gvcnUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} ({u.username})
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        c.filled_count > 0
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {c.filled_count}/30 dòng
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right space-x-1.5">
                    <button
                      onClick={() => setSelectedAssignmentId(c.assignment_id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md cursor-pointer"
                    >
                      <FileEdit className="w-3.5 h-3.5" />
                      Biên bản
                    </button>
                    <button
                      onClick={() => {
                        window.location.href = `/api/excel/export-classroom?assignmentId=${c.assignment_id}`;
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Excel
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
