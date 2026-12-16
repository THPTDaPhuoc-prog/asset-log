"use client";

import React, { useEffect, useState, useRef } from "react";
import {
  Plus,
  Trash2,
  Save,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
} from "lucide-react";
import type { ClassroomItem, UserRole } from "./types";

interface ClassroomEditorProps {
  assignmentId: number;
  userRole: UserRole;
  onBack?: () => void;
  onSaved?: () => void;
}

interface AssignmentDetail {
  id: number;
  room_number: string;
  building: string;
  floor: string;
  class_name: string;
  academic_year_name: string;
  teacher_name: string;
  monitor_name: string;
  inventory_note: string;
  vice_principal_name: string;
}

export default function ClassroomEditor({
  assignmentId,
  userRole,
  onBack,
  onSaved,
}: ClassroomEditorProps) {
  const [detail, setDetail] = useState<AssignmentDetail | null>(null);
  const [monitorName, setMonitorName] = useState("");
  const [items, setItems] = useState<ClassroomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const original = useRef<ClassroomItem[]>([]);
  const focusNew = useRef(false);
  const lastName = useRef<HTMLInputElement>(null);
  const columns = ["ten_tai_san", "quy_cach", "don_vi_tinh", "so_luong", "tinh_trang", "ghi_chu"] as const;
  const originalById = new Map(original.current.map(row => [row.id, row]));
  function removeRow(index: number) {
    const row = items[index];
    if (!window.confirm("Xóa dòng " + row.stt + (row.ten_tai_san ? " (" + row.ten_tai_san + ")" : "") + "? Thay đổi có hiệu lực khi lưu biên bản.")) return;
    setItems(prev => prev.filter((_, i) => i !== index).map((item, i) => ({...item, stt: i + 1})));
    setNotice(null);
  }
  const dirty = items.length !== original.current.length || monitorName !== (detail?.monitor_name || "") ||
    items.some(item => !item.id || columns.some(field => item[field] !== originalById.get(item.id)?.[field]));
  useEffect(() => {
    if (focusNew.current) {
      lastName.current?.focus();
      focusNew.current = false;
    }
  }, [items.length]);

  function addRow() {
    focusNew.current = true;
    setNotice(null);
    setItems(prev => [...prev, {
      stt: prev.length + 1, ten_tai_san: "", quy_cach: "", don_vi_tinh: "",
      so_luong: "", tinh_trang: "", ghi_chu: ""
    }]);
  }

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId]);

  async function loadData() {
    setLoading(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/classroom-items?assignmentId=${assignmentId}`);
      const data = await res.json();
      if (res.ok) {
        setDetail(data.assignment);
        setMonitorName(data.assignment.monitor_name || "");
        original.current = data.items || [];
        setItems(original.current);
      } else {
        setNotice({ type: "err", text: data.error || "Không thể tải biên bản" });
      }
    } catch {
      setNotice({ type: "err", text: "Lỗi kết nối máy chủ" });
    } finally {
      setLoading(false);
    }
  }

  function updateItem(index: number, field: keyof ClassroomItem, value: string) {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  }

  async function handleSave() {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/classroom-items", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId, monitorName, items, originalIds: original.current.map(row => row.id) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Lưu thất bại" });
      } else {
        await loadData();
        setNotice({ type: "ok", text: "Đã lưu biên bản kiểm kê." });
        onSaved?.();
      }
    } catch {
      setNotice({ type: "err", text: "Lỗi kết nối máy chủ" });
    } finally {
      setSaving(false);
    }
  }

  async function handleApprove(itemId?: number, field?: string) {
    if (dirty || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/classroom-items", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId, itemId, field }),
      });
      const data = await res.json();
      if (res.ok) {
        await loadData();
        setNotice({ type: "ok", text: itemId ? "Đã duyệt ô đã chọn." : "Đã duyệt tất cả thay đổi." });
      } else {
        setNotice({ type: "err", text: data.error || "Xác nhận thất bại" });
      }
    } catch {
      setNotice({ type: "err", text: "Lỗi kết nối máy chủ" });
    } finally {
      setSaving(false);
    }
  }
  async function handleImportExcel(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (dirty && !window.confirm("Nhập Excel sẽ thay thế các thay đổi chưa lưu. Tiếp tục?")) {
      e.target.value = "";
      return;
    }
    setImporting(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("type", "classroom");
      fd.append("targetId", String(assignmentId));

      const res = await fetch("/api/excel/import", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Import thất bại" });
      } else {
        await loadData();
        setNotice({ type: "ok", text: `Đã nhập ${data.count} dòng từ Excel thành công!` });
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
    window.location.href = `/api/excel/export-classroom?assignmentId=${assignmentId}`;
  }

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
        Đang tải biên bản kiểm kê phòng học...
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-red-600 text-sm">
        Không tìm thấy dữ liệu phòng học.
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Top Bar */}
      <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            {onBack && (
              <button
                onClick={onBack}
                className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900 mr-1 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Quay lại
              </button>
            )}
            <h2 className="text-lg font-bold text-slate-900">
              Biên bản kiểm kê — Lớp {detail.class_name || "(Chưa gán lớp)"} ({detail.room_number})
            </h2>
            <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800">
              NH {detail.academic_year_name}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Vị trí: {detail.building} — {detail.floor} • GVCN:{" "}
            <strong className="text-slate-700">{detail.teacher_name || "Chưa phân công"}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(userRole === "ADMIN" || userRole === "GVCN") && (
            <>
              <button type="button" onClick={addRow} disabled={saving || importing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-blue-800 bg-blue-50 border border-blue-300 hover:bg-blue-100 rounded-lg cursor-pointer">
                <Plus className="w-4 h-4" /> Thêm dòng
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleImportExcel}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={importing || saving}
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
              onClick={() => handleApprove()}
              disabled={dirty || saving || importing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-emerald-800 bg-emerald-100 border border-emerald-300 hover:bg-emerald-200 rounded-lg cursor-pointer shadow-sm"
              title="Duyệt tất cả ô màu đỏ"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              Duyệt tất cả
            </button>
          )}

          <button
            onClick={handleSave}
            disabled={saving || importing}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg shadow-sm cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? "Đang lưu..." : "Lưu biên bản"}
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

      {/* Monitor Name & Note */}
      <div className="px-4 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-slate-700 whitespace-nowrap">
            Họ tên Lớp trưởng:
          </label>
          <input
            type="text"
            disabled={saving || importing}
            value={monitorName}
            onChange={(e) => setMonitorName(e.target.value)}
            placeholder="Nhập tên lớp trưởng..."
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg w-56 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <p className="text-xs italic text-slate-500">{detail.inventory_note}</p>
      </div>

      <p className="mx-4 mt-3 text-xs text-slate-600">
        <span className="rounded bg-red-200 px-2 py-1 text-red-950">Ô đỏ</span>{" "}
        {userRole === "ADMIN" ? "GVCN đã sửa. Nhấn dấu ✓ để duyệt từng ô hoặc chọn Duyệt tất cả." : "Thay đổi của giáo viên đang chờ duyệt."}
        {dirty && <strong className="ml-2 text-amber-800">Có thay đổi chưa lưu. Hãy bấm Lưu biên bản.</strong>}
      </p>

      {/* Table */}
      <div className="p-4 overflow-x-auto">
        <table className="w-full border-collapse text-xs sm:text-sm min-w-[820px]">
          <thead>
            <tr className="bg-slate-200 text-slate-800 font-semibold text-center">
              <th className="border border-slate-300 px-2 py-2.5 w-12">STT</th>
              <th className="border border-slate-300 px-2 py-2.5 min-w-[210px]">TÊN TÀI SẢN</th>
              <th className="border border-slate-300 px-2 py-2.5 w-32">QUY CÁCH</th>
              <th className="border border-slate-300 px-2 py-2.5 w-28">ĐƠN VỊ TÍNH</th>
              <th className="border border-slate-300 px-2 py-2.5 w-24 bg-blue-50">SỐ LƯỢNG</th>
              <th className="border border-slate-300 px-2 py-2.5 min-w-[180px] bg-blue-50">
                TÌNH TRẠNG CỦA TÀI SẢN
              </th>
              <th className="border border-slate-300 px-2 py-2.5 min-w-[160px] bg-blue-50">
                GHI CHÚ
              </th>
              <th className="border border-slate-300 w-16">Xóa</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => {
              return (
                <tr key={idx} className="hover:bg-slate-50/80">
                  <td className="border border-slate-300 text-center text-slate-600">{item.stt}</td>
                  {columns.map(field => {
                    const pending = item.modified_fields?.includes(field);
                    const edited = item[field].trim() !== (originalById.get(item.id)?.[field] ?? "").trim();
                    const red = pending || (userRole === "GVCN" && edited);
                    return (
                      <td key={field} className={`border border-slate-300 p-0 ${red ? "bg-red-200 text-red-950" : ""}`}>
                        <div className="flex items-center">
                          <input type="text" value={item[field]} disabled={saving || importing}
                            ref={field === "ten_tai_san" && idx === items.length - 1 ? lastName : undefined}
                            aria-label={`Dòng ${idx + 1} - ${field}`}
                            placeholder={field === "so_luong" ? "0" : field === "tinh_trang" ? "VD: Tốt / Hư hỏng" : ""}
                            onChange={e => updateItem(idx, field, e.target.value)}
                            className={`min-w-0 w-full px-2 py-1.5 bg-transparent focus:outline-blue-500 ${["quy_cach","don_vi_tinh","so_luong"].includes(field) ? "text-center" : ""}`}
                          />
                          {userRole === "ADMIN" && pending && item.id && (
                            <button type="button" title="Duyệt ô này" aria-label="Duyệt ô này"
                              disabled={dirty || saving || importing}
                              onClick={() => handleApprove(item.id, field)}
                              className="p-1 text-red-900 hover:text-emerald-800 disabled:opacity-40">
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td className="border border-slate-300 text-center">
                    <button type="button" title="Xóa dòng" aria-label={"Xóa dòng " + item.stt}
                      disabled={saving || importing} onClick={() => removeRow(idx)}
                      className="inline-flex items-center gap-1 p-1.5 rounded text-red-700 hover:bg-red-100 cursor-pointer">
                      <Trash2 size={15} /> Xóa
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
