import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureDbInitialized } from "@/lib/db";
import { buildClassroomWorkbook } from "@/lib/excel";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "GVCN")) {
    return NextResponse.json(
      { error: "Không có quyền xuất file Excel" },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const assignmentId = Number(searchParams.get("assignmentId"));
  if (!assignmentId) {
    return NextResponse.json({ error: "Thiếu assignmentId" }, { status: 400 });
  }

  const db = await ensureDbInitialized();
  if (user.role === "GVCN") {
    const check = await db.execute({
      sql: "SELECT 1 FROM classroom_assignments WHERE id = ? AND teacher_user_id = ?",
      args: [assignmentId, user.id],
    });
    if (check.rows.length === 0) {
      return NextResponse.json({ error: "Không có quyền" }, { status: 403 });
    }
  }

  const assignRes = await db.execute({
    sql: `SELECT ca.*, pr.room_number, ay.name as academic_year_name, u.full_name as teacher_name
          FROM classroom_assignments ca
          INNER JOIN physical_rooms pr ON pr.id = ca.physical_room_id
          INNER JOIN academic_years ay ON ay.id = ca.academic_year_id
          LEFT JOIN users u ON u.id = ca.teacher_user_id
          WHERE ca.id = ?`,
    args: [assignmentId],
  });

  const assign = assignRes.rows[0];
  if (!assign) {
    return NextResponse.json({ error: "Không tìm thấy phòng học" }, { status: 404 });
  }

  const itemsRes = await db.execute({
    sql: `SELECT stt, ten_tai_san, quy_cach, don_vi_tinh, so_luong, tinh_trang, ghi_chu
          FROM classroom_items
          WHERE assignment_id = ?
          ORDER BY stt ASC, id ASC`,
    args: [assignmentId],
  });

  const isAdmin = user.role === "ADMIN";
  const buffer = await buildClassroomWorkbook({
    academicYear: String(assign.academic_year_name),
    className: String(assign.class_name),
    roomNumber: String(assign.room_number),
    inventoryNote: String(assign.inventory_note),
    monitorName: String(assign.monitor_name),
    teacherName: assign.teacher_name ? String(assign.teacher_name) : "",
    vicePrincipalName: String(assign.vice_principal_name),
    items: itemsRes.rows.map((r: any) => ({
      stt: Number(r.stt),
      ten_tai_san: String(r.ten_tai_san),
      quy_cach: String(r.quy_cach),
      don_vi_tinh: String(r.don_vi_tinh),
      so_luong: isAdmin ? String(r.so_luong) : "",
      tinh_trang: isAdmin ? String(r.tinh_trang) : "",
      ghi_chu: isAdmin ? String(r.ghi_chu) : "",
    })),
  });

  const label = assign.class_name ? `${String(assign.class_name)}_${String(assign.room_number)}` : String(assign.room_number);
  const fileName = encodeURIComponent(`BB_KiemKe_${label}_${String(assign.academic_year_name)}.xlsx`);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${fileName}`,
    },
  });
}
