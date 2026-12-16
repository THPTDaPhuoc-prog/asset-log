import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureDbInitialized } from "@/lib/db";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const academicYearId = Number(searchParams.get("academicYearId"));
  if (!academicYearId) {
    return NextResponse.json({ error: "Thiếu academicYearId" }, { status: 400 });
  }

  const db = await ensureDbInitialized();
  const baseSql = `
    SELECT ca.id as assignment_id, ca.academic_year_id, ca.physical_room_id,
           ca.class_name, ca.grade, ca.teacher_user_id, ca.monitor_name,
           ca.inventory_note, ca.vice_principal_name,
           pr.room_number, pr.building, pr.floor, pr.sort_order,
           u.full_name as teacher_name, u.username as teacher_username,
           (SELECT COUNT(*) FROM classroom_items ci WHERE ci.assignment_id = ca.id AND TRIM(ci.so_luong) != '') as filled_count
    FROM classroom_assignments ca
    INNER JOIN physical_rooms pr ON pr.id = ca.physical_room_id
    LEFT JOIN users u ON u.id = ca.teacher_user_id
    WHERE ca.academic_year_id = ?
  `;

  const res =
    user.role === "ADMIN"
      ? await db.execute({
          sql: baseSql + " ORDER BY pr.sort_order ASC",
          args: [academicYearId],
        })
      : user.role === "GVCN"
      ? await db.execute({
          sql: baseSql + " AND ca.teacher_user_id = ? ORDER BY pr.sort_order ASC",
          args: [academicYearId, user.id],
        })
      : { rows: [] };

  return NextResponse.json({
    classrooms: res.rows.map((r: any) => ({
      assignment_id: Number(r.assignment_id),
      academic_year_id: Number(r.academic_year_id),
      physical_room_id: Number(r.physical_room_id),
      room_number: String(r.room_number),
      building: String(r.building),
      floor: String(r.floor),
      class_name: String(r.class_name),
      grade: r.grade != null ? Number(r.grade) : null,
      teacher_user_id: r.teacher_user_id != null ? Number(r.teacher_user_id) : null,
      teacher_name: r.teacher_name ? String(r.teacher_name) : "",
      teacher_username: r.teacher_username ? String(r.teacher_username) : "",
      monitor_name: String(r.monitor_name),
      inventory_note: String(r.inventory_note),
      vice_principal_name: String(r.vice_principal_name),
      filled_count: Number(r.filled_count ?? 0),
    })),
  });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const assignmentId = Number(body.assignment_id);
  if (!assignmentId) {
    return NextResponse.json({ error: "Thiếu assignment_id" }, { status: 400 });
  }

  const db = await ensureDbInitialized();
  const check = await db.execute({
    sql: "SELECT teacher_user_id FROM classroom_assignments WHERE id = ?",
    args: [assignmentId],
  });
  if (check.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy phân công phòng học" }, { status: 404 });
  }

  if (user.role === "GVCN") {
    if (Number(check.rows[0].teacher_user_id) !== user.id) {
      return NextResponse.json({ error: "Không có quyền sửa phòng học này" }, { status: 403 });
    }
    if (body.monitor_name !== undefined) {
      await db.execute({
        sql: "UPDATE classroom_assignments SET monitor_name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        args: [String(body.monitor_name).trim(), assignmentId],
      });
    }
    return NextResponse.json({ ok: true });
  }

  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Không có quyền" }, { status: 403 });
  }

  const updates: string[] = [];
  const args: Array<string | number | null> = [];

  if (body.class_name !== undefined) {
    const cname = String(body.class_name).trim().toUpperCase();
    updates.push("class_name = ?");
    args.push(cname);
    const inferredGrade = cname.startsWith("10") ? 10 : cname.startsWith("11") ? 11 : cname.startsWith("12") ? 12 : null;
    updates.push("grade = ?");
    args.push(body.grade !== undefined ? (body.grade ? Number(body.grade) : null) : inferredGrade);
  }
  if (body.teacher_user_id !== undefined) {
    updates.push("teacher_user_id = ?");
    args.push(body.teacher_user_id ? Number(body.teacher_user_id) : null);
  }
  if (body.monitor_name !== undefined) {
    updates.push("monitor_name = ?");
    args.push(String(body.monitor_name).trim());
  }
  if (body.inventory_note !== undefined) {
    updates.push("inventory_note = ?");
    args.push(String(body.inventory_note).trim());
  }
  if (body.vice_principal_name !== undefined) {
    updates.push("vice_principal_name = ?");
    args.push(String(body.vice_principal_name).trim());
  }

  if (updates.length > 0) {
    updates.push("updated_at = CURRENT_TIMESTAMP");
    args.push(assignmentId);
    await db.execute({
      sql: `UPDATE classroom_assignments SET ${updates.join(", ")} WHERE id = ?`,
      args,
    });
  }

  return NextResponse.json({ ok: true });
}
