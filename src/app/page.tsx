"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  ClipboardList,
  School,
  Calendar,
  Users,
  LogOut,
  KeyRound,
  ChevronRight,
} from "lucide-react";
import LoginView from "@/components/LoginView";
import CcdcEditor from "@/components/CcdcEditor";
import ClassroomEditor from "@/components/ClassroomEditor";
import AdminClassroomsTab from "@/components/AdminClassroomsTab";
import AdminYearsTab from "@/components/AdminYearsTab";
import AdminUsersTab from "@/components/AdminUsersTab";
import ChangePasswordModal from "@/components/ChangePasswordModal";
import type {
  AcademicYear,
  ClassroomAssignment,
  Department,
  UserInfo,
} from "@/components/types";

type AdminTab = "ccdc" | "classrooms" | "years" | "users";

export default function HomePage() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<number>(0);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<number>(0);
  const [gvcnClassrooms, setGvcnClassrooms] = useState<ClassroomAssignment[]>([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number>(0);
  const [adminTab, setAdminTab] = useState<AdminTab>("ccdc");
  const [showChangePwd, setShowChangePwd] = useState(false);

  useEffect(() => {
    loadSession();
  }, []);

  async function loadSession() {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/me");
      if (!res.ok) {
        setUser(null);
        return;
      }
      const data = await res.json();
      setUser(data.user);
      setYears(data.years || []);
      const activeId = data.activeYear?.id || data.years?.[0]?.id || 0;
      setSelectedYearId(activeId);

      if (data.user.role === "ADMIN" || data.user.role === "DEPT_MANAGER") {
        await loadDepartments(activeId);
      }
      if (data.user.role === "GVCN" && activeId) {
        await loadGvcnClassrooms(activeId);
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadDepartments(yearId: number) {
    if (!yearId) return;
    const res = await fetch(`/api/departments?academicYearId=${yearId}`);
    if (res.ok) {
      const data = await res.json();
      const list: Department[] = data.departments || [];
      setDepartments(list);
      setSelectedDeptId((prev) =>
        list.some((d) => d.id === prev) ? prev : list[0]?.id || 0
      );
    }
  }

  async function loadGvcnClassrooms(yearId: number) {
    if (!yearId) return;
    const res = await fetch(`/api/classrooms?academicYearId=${yearId}`);
    if (res.ok) {
      const data = await res.json();
      const list: ClassroomAssignment[] = data.classrooms || [];
      setGvcnClassrooms(list);
      setSelectedAssignmentId((prev) =>
        list.some((c) => c.assignment_id === prev)
          ? prev
          : list[0]?.assignment_id || 0
      );
    }
  }

  async function handleYearChange(newYearId: number) {
    setSelectedYearId(newYearId);
    if (user?.role === "ADMIN" || user?.role === "DEPT_MANAGER") {
      await loadDepartments(newYearId);
    }
    if (user?.role === "GVCN") {
      await loadGvcnClassrooms(newYearId);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Đang khởi tạo AssetLog...
      </div>
    );
  }

  if (!user) {
    return <LoginView onSuccess={loadSession} />;
  }

  const currentYear = years.find((y) => y.id === selectedYearId) || years[0];
  const currentDept = departments.find((d) => d.id === selectedDeptId) || departments[0];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm border border-slate-200 overflow-hidden shrink-0">
              <img src="/logo-daphuoc.png" alt="Logo THPT Đa Phước" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="font-bold text-slate-900 leading-tight flex items-center gap-2">
                AssetLog
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                  THPT Đa Phước
                </span>
              </div>
              <div className="text-xs text-slate-500">
                {user.role === "ADMIN"
                  ? "Quản trị viên hệ thống"
                  : user.role === "DEPT_MANAGER"
                    ? "Quản lý Phòng ban (CCDC)"
                    : "Giáo viên Chủ nhiệm"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Academic Year Selector */}
            {years.length > 0 && (
              <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200">
                <Calendar className="w-4 h-4 text-slate-500" />
                {user.role === "ADMIN" ? (
                  <select
                    value={selectedYearId}
                    onChange={(e) => handleYearChange(Number(e.target.value))}
                    className="bg-transparent text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    {years.map((y) => (
                      <option key={y.id} value={y.id}>
                        NH {y.name} {y.is_active ? "(Hiện hành)" : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-xs sm:text-sm font-semibold text-slate-800">
                    NH {currentYear?.name}
                  </span>
                )}
              </div>
            )}

            <div className="hidden md:block text-right">
              <div className="text-sm font-semibold text-slate-800">{user.full_name}</div>
              <div className="text-xs text-slate-500">@{user.username}</div>
            </div>

            <button
              onClick={() => setShowChangePwd(true)}
              title="Đổi mật khẩu"
              className="p-2 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg border border-slate-200 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
            </button>

            <button
              onClick={handleLogout}
              title="Đăng xuất"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* Admin Navigation Tabs */}
        {user.role === "ADMIN" && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto border-t border-slate-100 bg-slate-50/50">
            <button
              onClick={() => setAdminTab("ccdc")}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${adminTab === "ccdc"
                  ? "border-blue-700 text-blue-700 bg-white"
                  : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
            >
              <ClipboardList className="w-4 h-4" />
              Phòng ban (CCDC)
            </button>
            <button
              onClick={() => setAdminTab("classrooms")}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${adminTab === "classrooms"
                  ? "border-blue-700 text-blue-700 bg-white"
                  : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
            >
              <School className="w-4 h-4" />
              37 Phòng học (GVCN)
            </button>
            <button
              onClick={() => setAdminTab("years")}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${adminTab === "years"
                  ? "border-blue-700 text-blue-700 bg-white"
                  : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
            >
              <Calendar className="w-4 h-4" />
              Niên khóa
            </button>
            <button
              onClick={() => setAdminTab("users")}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${adminTab === "users"
                  ? "border-blue-700 text-blue-700 bg-white"
                  : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
            >
              <Users className="w-4 h-4" />
              Tài khoản
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-6">
        {/* CCDC View for ADMIN (tab ccdc) or DEPT_MANAGER */}
        {((user.role === "ADMIN" && adminTab === "ccdc") ||
          user.role === "DEPT_MANAGER") && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Department Selector Sidebar */}
              <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 font-semibold text-sm text-slate-800">
                  Danh sách Phòng ban ({departments.length})
                </div>
                <div className="max-h-[620px] overflow-y-auto divide-y divide-slate-100">
                  {departments.map((d) => {
                    const active = d.id === selectedDeptId;
                    return (
                      <button
                        key={d.id}
                        onClick={() => setSelectedDeptId(d.id)}
                        className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${active
                            ? "bg-blue-50 text-blue-800 font-semibold"
                            : "hover:bg-slate-50 text-slate-700"
                          }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm truncate">{d.name}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {d.manager_label} • {d.item_count ?? 0} mục
                          </div>
                        </div>
                        <ChevronRight
                          className={`w-4 h-4 shrink-0 ${active ? "text-blue-600" : "text-slate-300"
                            }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CCDC Editor */}
              <div className="lg:col-span-9">
                {currentDept && currentYear ? (
                  <CcdcEditor
                    academicYearId={currentYear.id}
                    academicYearName={currentYear.name}
                    department={currentDept}
                    userRole={user.role}
                    onSaved={() => loadDepartments(currentYear.id)}
                  />
                ) : (
                  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
                    Tài khoản chưa được phân công phòng ban nào.
                  </div>
                )}
              </div>
            </div>
          )}

        {/* Admin Classrooms Tab */}
        {user.role === "ADMIN" && adminTab === "classrooms" && currentYear && (
          <AdminClassroomsTab
            academicYearId={currentYear.id}
            academicYearName={currentYear.name}
          />
        )}

        {/* Admin Academic Years Tab */}
        {user.role === "ADMIN" && adminTab === "years" && (
          <AdminYearsTab years={years} onRefresh={loadSession} />
        )}

        {/* Admin Users Tab */}
        {user.role === "ADMIN" && adminTab === "users" && (
          <AdminUsersTab key={currentYear?.id} year={currentYear} currentUserId={user.id} departments={departments} />
        )}

        {/* GVCN View */}
        {user.role === "GVCN" && (
          <div className="space-y-4">
            {gvcnClassrooms.length > 1 && (
              <div className="flex items-center gap-2 bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-sm font-medium text-slate-700">
                  Chọn phòng học chủ nhiệm:
                </span>
                <select
                  value={selectedAssignmentId}
                  onChange={(e) => setSelectedAssignmentId(Number(e.target.value))}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
                >
                  {gvcnClassrooms.map((c) => (
                    <option key={c.assignment_id} value={c.assignment_id}>
                      Lớp {c.class_name} — {c.room_number}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedAssignmentId ? (
              <ClassroomEditor
                assignmentId={selectedAssignmentId}
                userRole="GVCN"
              />
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
                Tài khoản của bạn chưa được gán phòng học chủ nhiệm nào trong niên khóa {currentYear?.name}. Vui lòng liên hệ Admin.
              </div>
            )}
          </div>
        )}
      </main>

      {showChangePwd && (
        <ChangePasswordModal onClose={() => setShowChangePwd(false)} />
      )}

      <footer className="mt-auto border-t border-slate-200 bg-white py-6">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 text-center space-y-1">
          <p className="text-sm font-semibold text-slate-700">Trường THPT Đa Phước</p>
          <p className="text-xs text-slate-500">D14/410A Ấp 21, xã Hưng Long, TPHCM</p>
          <p className="text-xs text-slate-400 mt-2">
            Phần mềm AssetLog — Lập trình và phát triển bởi thầy Phạm Lê Thắng Hùng
          </p>
        </div>
      </footer>
    </div>
  );
}
