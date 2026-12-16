import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureDbInitialized } from "@/lib/db";
import { parseCcdcExcel, parseClassroomExcel } from "@/lib/excel";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "DEPT_MANAGER" && user.role !== "GVCN")) {
    return NextResponse.json(
      { error: "Bạn không có quyền nhập dữ liệu từ Excel" },
      { status: 403 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const type = String(formData.get("type") || "");
    const academicYearId = Number(formData.get("academicYearId"));
    const targetId = Number(formData.get("targetId"));

    if (!file || !type || !targetId) {
      return NextResponse.json({ error: "Thiếu file hoặc thông tin đích" }, { status: 400 });
    }

    const db = await ensureDbInitialized();

    if (user.role === "DEPT_MANAGER") {
      if (type !== "ccdc") return NextResponse.json({ error: "Không có quyền" }, { status: 403 });
      const check = await db.execute({
        sql: "SELECT 1 FROM user_departments WHERE user_id = ? AND department_id = ?",
        args: [user.id, targetId],
      });
      if (check.rows.length === 0) {
        return NextResponse.json({ error: "Bạn không có quyền quản lý phòng ban này" }, { status: 403 });
      }
    }

    if (user.role === "GVCN") {
      if (type !== "classroom") return NextResponse.json({ error: "Không có quyền" }, { status: 403 });
      const check = await db.execute({
        sql: "SELECT 1 FROM classroom_assignments WHERE id = ? AND teacher_user_id = ?",
        args: [targetId, user.id],
      });
      if (check.rows.length === 0) {
        return NextResponse.json({ error: "Bạn không có quyền quản lý phòng học này" }, { status: 403 });
      }
    }

    const statusToSet = user.role === "ADMIN" ? "APPROVED" : "PENDING";
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (type === "ccdc") {
      if (!academicYearId) {
        return NextResponse.json({ error: "Thiếu academicYearId" }, { status: 400 });
      }
      const { sectionTitle, items } = await parseCcdcExcel(buffer);
      if (items.length === 0) {
        return NextResponse.json({ error: "Không đọc được dòng CCDC nào trong file Excel" }, { status: 400 });
      }

      await db.execute({
        sql: "DELETE FROM ccdc_items WHERE academic_year_id = ? AND department_id = ?",
        args: [academicYearId, targetId],
      });

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        await db.execute({
          sql: `INSERT INTO ccdc_items (
            academic_year_id, department_id, section_title, stt, ma_ccdc, ten_ccdc,
            don_vi_tinh, so_luong_so, thanh_tien, so_luong_thuc_te,
            pham_chat_tot, pham_chat_kem, pham_chat_mat, ghi_chu, approval_status, updated_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            academicYearId,
            targetId,
            sectionTitle || it.section_title,
            i + 1,
            it.ma_ccdc,
            it.ten_ccdc,
            it.don_vi_tinh,
            it.so_luong_so,
            it.thanh_tien,
            it.so_luong_thuc_te,
            it.pham_chat_tot,
            it.pham_chat_kem,
            it.pham_chat_mat,
            it.ghi_chu,
            statusToSet,
            user.id,
          ],
        });
      }

      return NextResponse.json({ ok: true, count: items.length, sectionTitle });
    }

    if (type === "classroom") {
      const { items } = await parseClassroomExcel(buffer);
      await db.execute({
        sql: "DELETE FROM classroom_items WHERE assignment_id = ?",
        args: [targetId],
      });

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        await db.execute({
          sql: `INSERT INTO classroom_items (
            assignment_id, stt, ten_tai_san, quy_cach, don_vi_tinh, so_luong, tinh_trang, ghi_chu, approval_status, updated_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            targetId,
            it.stt || i + 1,
            it.ten_tai_san,
            it.quy_cach,
            it.don_vi_tinh,
            it.so_luong,
            it.tinh_trang,
            it.ghi_chu,
            statusToSet,
            user.id,
          ],
        });
      }

      return NextResponse.json({ ok: true, count: items.length });
    }

    return NextResponse.json({ error: "Loại import không hợp lệ" }, { status: 400 });
  } catch (err) {
    console.error("Import Excel error:", err);
    return NextResponse.json(
      { error: "Lỗi khi đọc file Excel. Vui lòng kiểm tra đúng định dạng mẫu." },
      { status: 500 }
    );
  }
}
