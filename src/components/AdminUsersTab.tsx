"use client";

import React, { useEffect, useState } from "react";
import { UserPlus, Search, KeyRound, Pencil, Trash2, Lock, Unlock } from "lucide-react";
import type { AcademicYear, ClassroomAssignment, Department, ManagedUser, UserRole } from "./types";

interface AdminUsersTabProps {
  departments: Department[];
  year?: AcademicYear;
  currentUserId: number;
}

export default function AdminUsersTab({ departments, year, currentUserId }: AdminUsersTabProps) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");

  const [rooms, setRooms] = useState<ClassroomAssignment[]>([]);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [selection, setSelection] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const label = (room: ClassroomAssignment) => [room.class_name || "Chưa đặt tên lớp", room.room_number].join(" · ");
  const assigned = (u: ManagedUser) => rooms.filter(r => r.teacher_user_id === u.id);
  const description = (u: ManagedUser) => [
    ...assigned(u).map(label), ...u.departments.map(d => d.name)
  ].join(", ") || (u.role === "ADMIN" ? "Tất cả" : "Chưa phân công");

  function edit(u: ManagedUser) {
    setEditing(u);
    setSelection(u.role === "GVCN" ? assigned(u).map(r => r.assignment_id) : u.departments.map(d => d.id));
  }

  async function change(method: "PATCH" | "DELETE", body: object) {
    setBusy(true);
    try {
      const response = await fetch("/api/users", {
        method, headers: {"Content-Type":"application/json"}, body: JSON.stringify(body)
      });
      if (!response.ok) throw Error((await response.json()).error || "Không lưu được thay đổi");
      setEditing(null);
      await loadUsers();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Lỗi kết nối.");
    } finally { setBusy(false); }
  }

  function saveRooms(u: ManagedUser) {
    const previousDepartments = u.departments.map(d => d.id);
    const changing = u.role === "GVCN" ? rooms.filter(r =>
      selection.includes(r.assignment_id) !== (r.teacher_user_id === u.id)) : [];
    const transfers = changing.filter(r => r.teacher_user_id && r.teacher_user_id !== u.id);
    if (transfers.length && !window.confirm("Chuyển các lớp sau cho " + u.full_name + "?\n" +
      transfers.map(r => label(r) + " (đang do " + r.teacher_name + " phụ trách)").join("\n"))) return;
    return change("PATCH", {id:u.id, assignments:{
      yearId: year?.id, previousDepartments,
      departmentIds: u.role === "DEPT_MANAGER" ? selection : previousDepartments,
      classrooms: changing.map(r => ({id:r.assignment_id, previous:r.teacher_user_id, selected:selection.includes(r.assignment_id)}))
    }});
  }

  function deleteUser(u: ManagedUser) {
    if (window.confirm("Xóa vĩnh viễn tài khoản " + u.full_name + " (@" + u.username + ")?\nTài khoản sẽ mất quyền truy cập và bị gỡ phân công ở mọi năm học. Các phòng, lớp và tài sản vẫn được giữ lại.")) {
      void change("DELETE", {id:u.id, username:u.username});
    }
  }

  // New user form
  const [showCreate, setShowCreate] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<UserRole>("GVCN");
  const [selectedDepts, setSelectedDepts] = useState<number[]>([]);
  const [formMsg, setFormMsg] = useState("");

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    setLoading(true);
    try {
      setError("");
      const [res, classes] = await Promise.all([
        fetch("/api/users"), year ? fetch("/api/classrooms?academicYearId=" + year.id) : null
      ]);
      if (!res.ok || (classes && !classes.ok)) throw Error();
      setRooms(classes ? (await classes.json()).classrooms : []);
      setUsers((await res.json()).users);
    } catch {
      setError("Không tải được danh sách phân công. Vui lòng tải lại trang.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setFormMsg("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username,
        password,
        full_name: fullName,
        role,
        departmentIds: role === "DEPT_MANAGER" ? selectedDepts : [],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFormMsg(data.error || "Tạo tài khoản thất bại");
    } else {
      setShowCreate(false);
      setUsername("");
      setFullName("");
      setPassword("");
      setSelectedDepts([]);
      await loadUsers();
    }
  }

  async function toggleActive(u: ManagedUser) {
    await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, is_active: !u.is_active }),
    });
    await loadUsers();
  }

  async function resetPassword(u: ManagedUser) {
    const pwd = window.prompt(`Nhập mật khẩu mới cho "${u.username}" (tối thiểu 6 ký tự):`, "");
    if (!pwd || pwd.length < 6) return;
    await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, newPassword: pwd }),
    });
    alert(`Đã đổi mật khẩu cho ${u.username} thành công!`);
  }

  const filtered = users.filter((u) => {
    if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
    const q = search.trim().toLowerCase();
    if (
      q &&
      !u.username.toLowerCase().includes(q) &&
      !u.full_name.toLowerCase().includes(q) &&
      !description(u).toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const roleBadge = (r: UserRole) => {
    if (r === "ADMIN") return "bg-purple-100 text-purple-800";
    if (r === "DEPT_MANAGER") return "bg-amber-100 text-amber-800";
    return "bg-blue-100 text-blue-800";
  };

  const roleLabel = (r: UserRole) => {
    if (r === "ADMIN") return "Admin";
    if (r === "DEPT_MANAGER") return "Quản lý phòng ban";
    return "GVCN";
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Quản lý Tài khoản</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Hãy đặt mật khẩu riêng cho từng tài khoản.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên, lớp, phòng…"
              className="pl-8 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white w-48"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Tất cả vai trò ({users.length})</option>
            <option value="ADMIN">Admin</option>
            <option value="DEPT_MANAGER">Quản lý phòng ban</option>
            <option value="GVCN">GVCN</option>
          </select>
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Cấp tài khoản mới
          </button>
        </div>
      </div>

      {editing && (
        <dialog ref={el => { if (el && !el.open) el.showModal(); }}
          aria-label="Sửa phân công" onCancel={e => {e.preventDefault(); if (!busy) setEditing(null);}}
          className="m-auto w-[min(94vw,720px)] max-h-[90vh] rounded-xl shadow-xl backdrop:bg-slate-900/40">
          <div className="p-5 border-b border-slate-200">
            <h3 className="font-semibold text-slate-900">Sửa phân công · {editing.full_name}</h3>
            <p className="text-sm text-slate-600 mt-1">{editing.role === "GVCN" ?
              "Năm học " + year?.name + " · Chọn lớp và phòng phụ trách. Bỏ chọn để gỡ phân công." :
              "Chọn các phòng ban phụ trách. Phân công phòng ban áp dụng cho mọi năm học."}</p>
          </div>
          <div className="p-4 grid sm:grid-cols-2 gap-2 max-h-[55vh] overflow-y-auto">
            {(editing.role === "GVCN" ? rooms.map(r => ({id:r.assignment_id, name:label(r), owner:r.teacher_name})) :
              departments.map(d => ({id:d.id, name:d.name, owner:""}))).map(option => {
              const checked = selection.includes(option.id);
              return <label key={option.id} className={"flex items-center gap-3 p-2 rounded-lg border text-sm cursor-pointer " +
                (checked ? "border-blue-500 bg-blue-50 text-blue-900" : "border-slate-200")}>
                <input type="checkbox" checked={checked} disabled={busy} onChange={() =>
                  setSelection(prev => checked ? prev.filter(x => x !== option.id) : [...prev,option.id])} />
                <span>{option.name}
                  {editing.role === "GVCN" && <small className="block text-slate-500">{option.owner || "Chưa có GVCN"}</small>}
                </span>
              </label>;
            })}
          </div>
          <div className="flex justify-end gap-3 p-4 border-t border-slate-200 text-sm">
            <button disabled={busy} onClick={() => setEditing(null)} className="px-3 py-2">Hủy</button>
            <button disabled={busy} onClick={() => saveRooms(editing)} className="rounded-lg bg-blue-700 text-white px-4 py-2">
              {busy ? "Đang lưu…" : "Lưu phân công"}
            </button>
          </div>
        </dialog>
      )}
      {showCreate && (
        <form
          onSubmit={handleCreateUser}
          className="p-5 border-b border-slate-200 bg-blue-50/40 space-y-4"
        >
          <h3 className="font-semibold text-slate-800 text-sm">Tạo tài khoản mới</h3>
          {formMsg && (
            <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
              {formMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Tên đăng nhập
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="VD: gvcn_10a1"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Họ và tên
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="VD: Cô Nguyễn Văn A"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Mật khẩu
              </label>
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                required
                minLength={6}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Vai trò
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="GVCN">Giáo viên chủ nhiệm</option>
                <option value="DEPT_MANAGER">Quản lý phòng ban</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
          </div>

          {role === "DEPT_MANAGER" && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Chọn phòng ban phụ trách:
              </label>
              <div className="flex flex-wrap gap-2">
                {departments.map((d) => {
                  const checked = selectedDepts.includes(d.id);
                  return (
                    <label
                      key={d.id}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs cursor-pointer ${
                        checked
                          ? "bg-blue-100 border-blue-300 text-blue-800 font-medium"
                          : "bg-white border-slate-300 text-slate-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedDepts((prev) => [...prev, d.id]);
                          } else {
                            setSelectedDepts((prev) => prev.filter((id) => id !== d.id));
                          }
                        }}
                      />
                      {d.name}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-sm font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg cursor-pointer"
            >
              Tạo tài khoản
            </button>
          </div>
        </form>
      )}

      <div className="p-4 overflow-x-auto">
        {error ? <p role="alert">{error}</p> : loading ? (
          <div className="py-12 text-center text-slate-500 text-sm">Đang tải danh sách tài khoản...</div>
        ) : (
          <table className="w-full border-collapse text-sm min-w-[780px]">
            <thead>
              <tr className="bg-slate-100 text-slate-700 text-left border-b border-slate-200">
                <th className="px-3 py-2.5 font-semibold">Tên đăng nhập</th>
                <th className="px-3 py-2.5 font-semibold">Họ và tên</th>
                <th className="px-3 py-2.5 font-semibold">Vai trò</th>
                <th className="px-3 py-2.5 font-semibold">Lớp / Phòng phụ trách</th>
                <th className="px-3 py-2.5 font-semibold text-center">Trạng thái</th>
                <th className="px-3 py-2.5 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-mono text-xs font-semibold text-slate-800">
                    {u.username}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-slate-900">{u.full_name}</td>
                  <td className="px-3 py-2.5">
                    <span className={`whitespace-nowrap px-2 py-0.5 rounded-full text-xs font-medium ${roleBadge(u.role)}`}>
                      {roleLabel(u.role)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">
                    {description(u)}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className={`whitespace-nowrap px-2 py-0.5 rounded-full text-xs font-medium ${
                        u.is_active
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {u.is_active ? "Hoạt động" : "Đã khóa"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right space-x-1.5 space-y-1 min-w-[225px]">
                    {u.role !== "ADMIN" && <button disabled={busy} onClick={() => edit(u)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md bg-blue-50 text-blue-800 hover:bg-blue-100 cursor-pointer">
                      <Pencil size={14} /> Sửa phòng
                    </button>}
                    <button
                      onClick={() => resetPassword(u)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Đặt lại MK
                    </button>
                    {u.role !== "ADMIN" && (
                      <button
                        onClick={() => toggleActive(u)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                          u.is_active
                            ? "text-red-700 bg-red-50 hover:bg-red-100"
                            : "text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                        }`}
                      >
                        {u.is_active ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            Khóa
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" />
                            Mở
                          </>
                        )}
                      </button>
                    )}
                    {u.id !== currentUserId && <button disabled={busy} onClick={() => deleteUser(u)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md text-red-700 hover:bg-red-100 cursor-pointer">
                      <Trash2 size={14} /> Xóa tài khoản
                    </button>}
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
