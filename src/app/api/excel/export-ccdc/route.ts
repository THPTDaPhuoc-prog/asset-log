import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureDbInitialized } from "@/lib/db";
import { buildCcdcWorkbook } from "@/lib/excel";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "DEPT_MANAGER")) {
    return NextResponse.json(
      { error: "Không có quyền xuất file Excel" },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const academicYearId = Number(searchParams.get("academicYearId"));
  const departmentId = Number(searchParams.get("departmentId"));
  if (!academicYearId || !departmentId) {
    return NextResponse.json({ error: "Thiếu academicYearId hoặc departmentId" }, { status: 400 });
  }

  const db = await ensureDbInitialized();
  if (user.role === "DEPT_MANAGER") {
    const check = await db.execute({
      sql: "SELECT 1 FROM user_departments WHERE user_id = ? AND department_id = ?",
      args: [user.id, departmentId],
    });
    if (check.rows.length === 0) {
      return NextResponse.json({ error: "Không có quyền" }, { status: 403 });
    }
  }

  const deptRes = await db.execute({
    sql: "SELECT code, name, default_section_title FROM departments WHERE id = ?",
    args: [departmentId],
  });
  const dept = deptRes.rows[0];
  if (!dept) {
    return NextResponse.json({ error: "Không tìm thấy phòng ban" }, { status: 404 });
  }

  const yearRes = await db.execute({
    sql: "SELECT name FROM academic_years WHERE id = ?",
    args: [academicYearId],
  });
  const yearName = yearRes.rows[0]?.name ? String(yearRes.rows[0].name) : "2026-2027";

  const itemsRes = await db.execute({
    sql: `SELECT section_title, stt, ma_ccdc, ten_ccdc, don_vi_tinh,
                 so_luong_so, thanh_tien, so_luong_thuc_te,
                 pham_chat_tot, pham_chat_kem, pham_chat_mat, ghi_chu
          FROM ccdc_items
          WHERE academic_year_id = ? AND department_id = ?
          ORDER BY stt ASC, id ASC`,
    args: [academicYearId, departmentId],
  });

  const sectionTitle =
    itemsRes.rows[0]?.section_title != null && String(itemsRes.rows[0].section_title) !== ""
      ? String(itemsRes.rows[0].section_title)
      : String(dept.default_section_title);

  const isAdmin = user.role === "ADMIN";
  const items = itemsRes.rows.map((r: any) => ({
    section_title: String(r.section_title),
    stt: Number(r.stt),
    ma_ccdc: String(r.ma_ccdc),
    ten_ccdc: String(r.ten_ccdc),
    don_vi_tinh: String(r.don_vi_tinh),
    so_luong_so: Number(r.so_luong_so),
    thanh_tien: Number(r.thanh_tien),
    so_luong_thuc_te: isAdmin ? Number(r.so_luong_thuc_te) : 0,
    pham_chat_tot: isAdmin ? (r.pham_chat_tot != null ? Number(r.pham_chat_tot) : null) : null,
    pham_chat_kem: isAdmin ? (r.pham_chat_kem != null ? Number(r.pham_chat_kem) : null) : null,
    pham_chat_mat: isAdmin ? (r.pham_chat_mat != null ? Number(r.pham_chat_mat) : null) : null,
    ghi_chu: isAdmin ? String(r.ghi_chu) : "",
  }));

  const buffer = await buildCcdcWorkbook(sectionTitle, items);
  const fileName = encodeURIComponent(`CCDC_${String(dept.code)}_${yearName}.xlsx`);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${fileName}`,
    },
  });
}
