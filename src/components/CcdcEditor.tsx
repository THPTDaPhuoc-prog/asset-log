"use client";

import React, { useEffect, useState, useRef } from "react";
import {
  Plus,
  Save,
  Trash2,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Search,
} from "lucide-react";
import type { CcdcItem, Department, UserRole } from "./types";

interface CcdcEditorProps {
  academicYearId: number;
  academicYearName: string;
  department: Department;
  userRole: UserRole;
  onSaved?: () => void;
}

export default function CcdcEditor({
  academicYearId,
  academicYearName,
  department,
  userRole,
  onSaved,
}: CcdcEditorProps) {
  const [sectionTitle, setSectionTitle] = useState(department.default_section_title);
  const [items, setItems] = useState<CcdcItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academicYearId, department.id]);

  async function loadItems() {
    setLoading(true);
    setNotice(null);
    setHasUnsavedChanges(false);
    try {
      const res = await fetch(
        `/api/ccdc?academicYearId=${academicYearId}&departmentId=${department.id}`
      );
      const data = await res.json();
      if (res.ok) {
        setSectionTitle(data.sectionTitle || department.default_section_title);
        setItems(data.items || []);
      } else {
        setNotice({ type: "err", text: data.error || "Không thể tải dữ liệu" });
      }
    } catch {
      setNotice({ type: "err", text: "Lỗi kết nối máy chủ" });
    } finally {
      setLoading(false);
    }
  }

  function updateItem(index: number, field: keyof CcdcItem, value: string) {
    setHasUnsavedChanges(true);
    setItems((prev) => {
      const next = [...prev];
      const item = { ...next[index] };
      if (
        field === "so_luong_so" ||
        field === "thanh_tien" ||
        field === "so_luong_thuc_te"
      ) {
        item[field] = value === "" ? 0 : Number(value);
      } else if (
        field === "pham_chat_tot" ||
        field === "pham_chat_kem" ||
        field === "pham_chat_mat"
      ) {
        item[field] = value === "" ? null : Number(value);
      } else if (field === "ma_ccdc" || field === "ten_ccdc" || field === "don_vi_tinh" || field === "ghi_chu") {
        item[field] = value;
      }
      next[index] = item;
      return next;
    });
  }

  function addRow() {
    setHasUnsavedChanges(true);
    setItems((prev) => [
      ...prev,
      {
        stt: prev.length + 1,
        ma_ccdc: "",
        ten_ccdc: "",
        don_vi_tinh: "cái",
        so_luong_so: 0,
        thanh_tien: 0,
        so_luong_thuc_te: 0,
        pham_chat_tot: null,
        pham_chat_kem: null,
        pham_chat_mat: null,
        ghi_chu: "",
      },
    ]);
  }

  function removeRow(index: number) {
    setHasUnsavedChanges(true);
    setItems((prev) =>
      prev.filter((_, i) => i !== index).map((it, i) => ({ ...it, stt: i + 1 }))
    );
  }

  async function handleSave() {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/ccdc", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          academicYearId,
          departmentId: department.id,
          sectionTitle,
          items,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Lưu thất bại" });
      } else {
        setHasUnsavedChanges(false);
        setNotice({ type: "ok", text: `Đã lưu ${data.count} mục CCDC thành công!` });
        onSaved?.();
      }
    } catch {
      setNotice({ type: "err", text: "Lỗi kết nối máy chủ" });
    } finally {
      setSaving(false);
    }
  }

  const isFieldModified = (item: CcdcItem, field: string) => {
    return item.modified_fields?.includes(field);
  };

  async function approveField(item: CcdcItem, field: string) {
    await fetch("/api/ccdc", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        academicYearId,
        departmentId: department.id,
        itemId: item.id,
        field
      }),
    });
    await loadItems();
  }

  function getFieldClass(item: CcdcItem, field: string, defaultClass: string = "") {
    const isModified = isFieldModified(item, field);
    if (userRole === "ADMIN" && isModified) {
      return `${defaultClass} bg-red-200 cursor-pointer`;
    }
    return defaultClass;
  }

  async function handleApprove() {
    setNotice(null);
    try {
      const res = await fetch("/api/ccdc", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ academicYearId, departmentId: department.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotice({ type: "ok", text: "Đã xác nhận thay đổi thành công (chuyển sang màu xanh lá)!" });
        await loadItems();
      } else {
        setNotice({ type: "err", text: data.error || "Xác nhận thất bại" });
      }
    } catch {
      setNotice({ type: "err", text: "Lỗi kết nối máy chủ" });
    }
  }
  async function handleImportExcel(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("type", "ccdc");
      fd.append("academicYearId", String(academicYearId));
      fd.append("targetId", String(department.id));

      const res = await fetch("/api/excel/import", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Import thất bại" });
      } else {
        setHasUnsavedChanges(true);
        setNotice({
          type: "ok",
          text: `Đã nhập ${data.count} dòng từ file Excel thành công! Vui lòng nhấn "Lưu dữ liệu" để áp dụng thay đổi.`,
        });
        await loadItems();
        onSaved?.();
      }
    } catch {
      setNotice({ type: "err", text: "Lỗi khi tải file lên" });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleExportExcel() {
    window.location.href = `/api/excel/export-ccdc?academicYearId=${academicYearId}&departmentId=${department.id}`;
  }

  const totalValue = items.reduce((acc, it) => acc + (Number(it.thanh_tien) || 0), 0);

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-slate-50/70">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-bold text-slate-900">{department.name}</h2>
            <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800">
              NH {academicYearName}
            </span>
            {department.manager_label && (
              <span className="text-xs text-slate-500">
                Phụ trách: <strong className="text-slate-700">{department.manager_label}</strong>
              </span>
            )}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Tiêu đề bảng (Dòng 5 Excel):
            </label>
            <input
              type="text"
              value={sectionTitle}
              onChange={(e) => setSectionTitle(e.target.value)}
              className="px-2.5 py-1 text-sm border border-slate-300 rounded-md bg-white w-64 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="VD: Phòng vi tính 1 (35)"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm mã hoặc tên..."
              className="pl-8 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white w-44 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {(userRole === "ADMIN" || userRole === "DEPT_MANAGER") && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleImportExcel}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                <Upload className="w-4 h-4 text-amber-600" />
                {importing ? "Đang nhập..." : "Nhập từ Excel"}
              </button>

              <button
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 rounded-lg cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Xuất Excel
              </button>
            </>
          )}

          {userRole === "ADMIN" && (
            <button
              onClick={handleApprove}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-emerald-800 bg-emerald-100 border border-emerald-300 hover:bg-emerald-200 rounded-lg cursor-pointer shadow-sm"
              title="Xác nhận thay đổi từ người dùng (chuyển đỏ thành xanh lá trên hệ thống)"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              Xác nhận thay đổi
            </button>
          )}

          <button
            onClick={addRow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Thêm dòng
          </button>

          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg shadow-sm cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? "Đang lưu..." : "Lưu dữ liệu"}
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`mx-4 mt-4 p-3 rounded-lg border text-sm flex items-center gap-2 ${notice.type === "ok"
            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
            : "bg-red-50 border-red-200 text-red-800"
            }`}
        >
          {notice.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {hasUnsavedChanges && !notice && (
        <div className="mx-4 mt-4 p-3 rounded-lg border bg-amber-50 border-amber-200 text-amber-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
          <span>Dữ liệu đã thay đổi nhưng <strong>chưa được lưu</strong>. Vui lòng bấm nút <strong>&ldquo;Lưu dữ liệu&rdquo;</strong> ở góc trên bên phải để lưu lại vào hệ thống!</span>
        </div>
      )}

      {/* Table */}
      <div className="p-4 overflow-x-auto">
        {loading ? (
          <div className="py-12 text-center text-slate-500 text-sm">Đang tải dữ liệu...</div>
        ) : (
          <table className="w-full border-collapse text-xs sm:text-sm min-w-[1050px]">
            <thead>
              <tr className="bg-slate-200 text-slate-800 font-semibold text-center">
                <th rowSpan={2} className="border border-slate-300 px-1 py-2 w-10 text-center">
                  Xóa
                </th>
                <th rowSpan={2} className="border border-slate-300 px-2 py-2 w-12">
                  STT
                </th>
                <th rowSpan={2} className="border border-slate-300 px-2 py-2 w-28">
                  Mã CCDC
                </th>
                <th rowSpan={2} className="border border-slate-300 px-2 py-2 min-w-[200px]">
                  Tên CCDC
                </th>
                <th rowSpan={2} className="border border-slate-300 px-2 py-2 w-20">
                  ĐVT
                </th>
                <th rowSpan={2} className="border border-slate-300 px-2 py-2 w-24">
                  SL theo sổ KT
                </th>
                <th rowSpan={2} className="border border-slate-300 px-2 py-2 w-32">
                  Thành tiền
                </th>
                <th rowSpan={2} className="border border-slate-300 px-2 py-2 w-24 bg-blue-50">
                  SL thực tế (*)
                </th>
                <th colSpan={3} className="border border-slate-300 px-2 py-1.5 bg-blue-50">
                  Phẩm chất
                </th>
                <th rowSpan={2} className="border border-slate-300 px-2 py-2 min-w-[160px] bg-blue-50">
                  Ghi chú
                </th>
              </tr>
              <tr className="bg-blue-50 text-slate-700 font-semibold text-center text-xs">
                <th className="border border-slate-300 px-1.5 py-1.5 w-20">Còn tốt 100%</th>
                <th className="border border-slate-300 px-1.5 py-1.5 w-20">Kém phẩm chất</th>
                <th className="border border-slate-300 px-1.5 py-1.5 w-20">Mất phẩm chất</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={12} className="border border-slate-300 py-8 text-center text-slate-500">
                    Chưa có dữ liệu CCDC. Nhấn &ldquo;Thêm dòng&rdquo; hoặc{" "}
                    {userRole === "ADMIN" ? "“Nhập từ Excel”" : "liên hệ Admin nhập Excel mẫu"}.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => {
                  const q = searchTerm.trim().toLowerCase();
                  if (
                    q &&
                    !item.ma_ccdc.toLowerCase().includes(q) &&
                    !item.ten_ccdc.toLowerCase().includes(q)
                  ) {
                    return null;
                  }
                  const isPending = false;
                  const rowClass = "hover:bg-slate-50/80";
                  return (
                    <tr key={idx} className={rowClass}>
                      <td className="border border-slate-300 px-1 py-1 text-center bg-slate-100">
                        <button
                          onClick={() => removeRow(idx)}
                          title="Xóa dòng"
                          className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-center bg-slate-100 font-medium text-slate-600">
                        {idx + 1}
                      </td>
                      <td className={getFieldClass(item, "ma_ccdc", "border border-slate-300 p-0")}>
                        <input
                          type="text"
                          value={item.ma_ccdc}
                          onChange={(e) => updateItem(idx, "ma_ccdc", e.target.value)}
                          onClick={() => userRole === "ADMIN" && isFieldModified(item, "ma_ccdc") && approveField(item, "ma_ccdc")}
                          className="w-full px-2 py-1.5 bg-transparent focus:bg-white focus:outline-none text-center"
                        />
                      </td>
                      <td className={getFieldClass(item, "ten_ccdc", "border border-slate-300 p-0")}>
                        <input
                          type="text"
                          value={item.ten_ccdc}
                          onChange={(e) => updateItem(idx, "ten_ccdc", e.target.value)}
                          onClick={() => userRole === "ADMIN" && isFieldModified(item, "ten_ccdc") && approveField(item, "ten_ccdc")}
                          className="w-full px-2 py-1.5 bg-transparent focus:bg-white focus:outline-none"
                        />
                      </td>
                      <td className={getFieldClass(item, "don_vi_tinh", "border border-slate-300 p-0")}>
                        <input
                          type="text"
                          value={item.don_vi_tinh}
                          onChange={(e) => updateItem(idx, "don_vi_tinh", e.target.value)}
                          onClick={() => userRole === "ADMIN" && isFieldModified(item, "don_vi_tinh") && approveField(item, "don_vi_tinh")}
                          className="w-full px-2 py-1.5 bg-transparent focus:bg-white focus:outline-none text-center"
                        />
                      </td>
                      <td className={getFieldClass(item, "so_luong_so", "border border-slate-300 p-0")}>
                        <input
                          type="number"
                          value={item.so_luong_so}
                          onChange={(e) => updateItem(idx, "so_luong_so", e.target.value)}
                          onClick={() => userRole === "ADMIN" && isFieldModified(item, "so_luong_so") && approveField(item, "so_luong_so")}
                          className="w-full px-2 py-1.5 bg-transparent focus:bg-white focus:outline-none text-center"
                        />
                      </td>
                      <td className={getFieldClass(item, "thanh_tien", "border border-slate-300 p-0")}>
                        <input
                          type="number"
                          value={item.thanh_tien}
                          onChange={(e) => updateItem(idx, "thanh_tien", e.target.value)}
                          onClick={() => userRole === "ADMIN" && isFieldModified(item, "thanh_tien") && approveField(item, "thanh_tien")}
                          className="w-full px-2 py-1.5 bg-transparent focus:bg-white focus:outline-none text-right"
                        />
                      </td>
                      <td className={getFieldClass(item, "so_luong_thuc_te", "border border-slate-300 p-0")}>
                        <input
                          type="number"
                          value={item.so_luong_thuc_te}
                          onChange={(e) => updateItem(idx, "so_luong_thuc_te", e.target.value)}
                          onClick={() => userRole === "ADMIN" && isFieldModified(item, "so_luong_thuc_te") && approveField(item, "so_luong_thuc_te")}
                          className="w-full px-2 py-1.5 focus:bg-blue-50/40 focus:outline-none text-center font-medium"
                        />
                      </td>
                      <td className={getFieldClass(item, "pham_chat_tot", "border border-slate-300 p-0")}>
                        <input
                          type="number"
                          value={item.pham_chat_tot ?? ""}
                          onChange={(e) => updateItem(idx, "pham_chat_tot", e.target.value)}
                          onClick={() => userRole === "ADMIN" && isFieldModified(item, "pham_chat_tot") && approveField(item, "pham_chat_tot")}
                          className="w-full px-1.5 py-1.5 focus:bg-blue-50/40 focus:outline-none text-center"
                        />
                      </td>
                      <td className={getFieldClass(item, "pham_chat_kem", "border border-slate-300 p-0")}>
                        <input
                          type="number"
                          value={item.pham_chat_kem ?? ""}
                          onChange={(e) => updateItem(idx, "pham_chat_kem", e.target.value)}
                          onClick={() => userRole === "ADMIN" && isFieldModified(item, "pham_chat_kem") && approveField(item, "pham_chat_kem")}
                          className="w-full px-1.5 py-1.5 focus:bg-blue-50/40 focus:outline-none text-center"
                        />
                      </td>
                      <td className={getFieldClass(item, "pham_chat_mat", "border border-slate-300 p-0")}>
                        <input
                          type="number"
                          value={item.pham_chat_mat ?? ""}
                          onChange={(e) => updateItem(idx, "pham_chat_mat", e.target.value)}
                          onClick={() => userRole === "ADMIN" && isFieldModified(item, "pham_chat_mat") && approveField(item, "pham_chat_mat")}
                          className="w-full px-1.5 py-1.5 focus:bg-blue-50/40 focus:outline-none text-center"
                        />
                      </td>
                      <td className={getFieldClass(item, "ghi_chu", "border border-slate-300 p-0")}>
                        <input
                          type="text"
                          value={item.ghi_chu}
                          onChange={(e) => updateItem(idx, "ghi_chu", e.target.value)}
                          onClick={() => userRole === "ADMIN" && isFieldModified(item, "ghi_chu") && approveField(item, "ghi_chu")}
                          className="w-full px-2 py-1.5 focus:bg-blue-50/40 focus:outline-none"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {items.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 font-semibold text-slate-800">
                  <td colSpan={6} className="border border-slate-300 px-3 py-2 text-right">
                    Tổng cộng ({items.length} mục):
                  </td>
                  <td className="border border-slate-300 px-2 py-2 text-right">
                    {totalValue.toLocaleString("vi-VN")} đ
                  </td>
                  <td colSpan={6} className="border border-slate-300 px-2 py-2"></td>
                </tr>
              </tfoot>
            )}
          </table>
        )}
      </div>
    </div>
  );
}
