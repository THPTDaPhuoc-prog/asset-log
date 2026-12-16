"use client";

import React, { useEffect, useState, useRef } from "react";
import {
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
        setItems(data.items || []);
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
        body: JSON.stringify({ assignmentId, monitorName, items }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Lưu thất bại" });
      } else {
        setNotice({ type: "ok", text: "Đã lưu Biên bản kiểm kê phòng học thành công!" });
        onSaved?.();
      }
    } catch {
      setNotice({ type: "err", text: "Lỗi kết nối máy chủ" });
    } finally {
      setSaving(false);
    }
  }

  async function handleApprove() {
    setNotice(null);
    try {
      const res = await fetch("/api/classroom-items", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotice({ type: "ok", text: "Đã xác nhận thay đổi thành công (chuyển sang màu xanh lá)!" });
        await loadData();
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
      fd.append("type", "classroom");
      fd.append("targetId", String(assignmentId));

      const res = await fetch("/api/excel/import", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Import thất bại" });
      } else {
        setNotice({ type: "ok", text: `Đã nhập ${data.count} dòng từ Excel thành công!` });
        await loadData();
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
              title="Xác nhận thay đổi từ GVCN (chuyển đỏ thành xanh lá trên hệ thống)"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              Xác nhận thay đổi
            </button>
          )}

          <button
            onClick={handleSave}
            disabled={saving}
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
            value={monitorName}
            onChange={(e) => setMonitorName(e.target.value)}
            placeholder="Nhập tên lớp trưởng..."
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg w-56 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <p className="text-xs italic text-slate-500">{detail.inventory_note}</p>
      </div>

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
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => {
              const isPending = item.approval_status === "PENDING";
              const rowClass = userRole === "ADMIN" && isPending ? "bg-red-50 text-red-900" : "hover:bg-slate-50/80";
              return (
                <tr key={idx} className={rowClass}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center font-medium text-slate-600">
                    {item.stt}
                  </td>
                  <td className="border border-slate-300 p-0">
                    <input
                      type="text"
                      value={item.ten_tai_san}
                      onChange={(e) => updateItem(idx, "ten_tai_san", e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-transparent focus:bg-blue-50/40 focus:outline-none"
                    />
                  </td>
                  <td className="border border-slate-300 p-0">
                    <input
                      type="text"
                      value={item.quy_cach}
                      onChange={(e) => updateItem(idx, "quy_cach", e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-transparent focus:bg-blue-50/40 focus:outline-none text-center"
                    />
                  </td>
                  <td className="border border-slate-300 p-0">
                    <input
                      type="text"
                      value={item.don_vi_tinh}
                      onChange={(e) => updateItem(idx, "don_vi_tinh", e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-transparent focus:bg-blue-50/40 focus:outline-none text-center"
                    />
                  </td>
                  <td className="border border-slate-300 p-0">
                    <input
                      type="text"
                      value={item.so_luong}
                      onChange={(e) => updateItem(idx, "so_luong", e.target.value)}
                      placeholder="0"
                      className="w-full px-2 py-1.5 bg-transparent focus:bg-blue-50/40 focus:outline-none text-center font-medium"
                    />
                  </td>
                  <td className="border border-slate-300 p-0">
                    <input
                      type="text"
                      value={item.tinh_trang}
                      onChange={(e) => updateItem(idx, "tinh_trang", e.target.value)}
                      placeholder="VD: Tốt / Hư hỏng..."
                      className="w-full px-2.5 py-1.5 bg-transparent focus:bg-blue-50/40 focus:outline-none"
                    />
                  </td>
                  <td className="border border-slate-300 p-0">
                    <input
                      type="text"
                      value={item.ghi_chu}
                      onChange={(e) => updateItem(idx, "ghi_chu", e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-transparent focus:bg-blue-50/40 focus:outline-none"
                    />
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
