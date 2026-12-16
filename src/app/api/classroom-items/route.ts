import { saveClassroom } from "@/lib/classroom-save";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureDbInitialized } from "@/lib/db";

async function canAccessAssignment(userId: number, role: string, assignmentId: number): Promise<boolean> {
  if (role === "ADMIN") return true;
  if (role !== "GVCN") return false;
  const db = await ensureDbInitialized();
  const res = await db.execute({
    sql: "SELECT 1 FROM classroom_assignments WHERE id = ? AND teacher_user_id = ?",
    args: [assignmentId, userId],
  });
  return res.rows.length > 0;
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const assignmentId = Number(searchParams.get("assignmentId"));

  if (!assignmentId) {
    return NextResponse.json({ error: "Thiếu assignmentId" }, { status: 400 });
  }

  const allowed = await canAccessAssignment(user.id, user.role, assignmentId);
  if (!allowed) {
    return NextResponse.json({ error: "Bạn không có quyền truy cập phòng học này" }, { status: 403 });
  }

  const db = await ensureDbInitialized();
  const assignRes = await db.execute({
    sql: `SELECT ca.id, pr.room_number, pr.building, pr.floor, ca.class_name,
                 ay.name as academic_year_name, u.full_name as teacher_name,
                 ca.monitor_name, ca.inventory_note, ca.vice_principal_name
          FROM classroom_assignments ca
          JOIN physical_rooms pr ON ca.physical_room_id = pr.id
          JOIN academic_years ay ON ca.academic_year_id = ay.id
          LEFT JOIN users u ON ca.teacher_user_id = u.id
          WHERE ca.id = ?`,
    args: [assignmentId],
  });

  const assignment = assignRes.rows[0];
  if (!assignment) {
    return NextResponse.json({ error: "Không tìm thấy phòng học" }, { status: 404 });
  }

  const itemsRes = await db.execute({
    sql: `SELECT id, stt, ten_tai_san, quy_cach, don_vi_tinh, so_luong, tinh_trang, ghi_chu, approval_status, modified_fields, updated_at
          FROM classroom_items
          WHERE assignment_id = ?
          ORDER BY stt ASC, id ASC`,
    args: [assignmentId],
  });

  return NextResponse.json({
    assignment: {
      id: Number(assignment.id),
      room_number: String(assignment.room_number),
      building: String(assignment.building),
      floor: String(assignment.floor),
      class_name: String(assignment.class_name),
      academic_year_name: String(assignment.academic_year_name),
      teacher_name: assignment.teacher_name ? String(assignment.teacher_name) : "",
      monitor_name: String(assignment.monitor_name),
      inventory_note: String(assignment.inventory_note),
      vice_principal_name: String(assignment.vice_principal_name),
    },
    items: itemsRes.rows.map((r: any) => {
      let parsedFields: string[] = [];
      try {
        parsedFields = JSON.parse(String(r.modified_fields || "[]"));
      } catch {
        parsedFields = [];
      }
      return {
        id: Number(r.id),
        stt: Number(r.stt),
        ten_tai_san: String(r.ten_tai_san),
        quy_cach: String(r.quy_cach),
        don_vi_tinh: String(r.don_vi_tinh),
        so_luong: String(r.so_luong),
        tinh_trang: String(r.tinh_trang),
        ghi_chu: String(r.ghi_chu),
        approval_status: String(r.approval_status || "APPROVED"),
        modified_fields: parsedFields,
        updated_at: String(r.updated_at),
      };
    }),
  });
}

export async function PUT(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { assignmentId, monitorName, items, originalIds } = await req.json();
  if (!assignmentId || !Array.isArray(items) || typeof monitorName !== "string" || (originalIds !== undefined && !Array.isArray(originalIds))) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const allowed = await canAccessAssignment(user.id, user.role, Number(assignmentId));
  if (!allowed) {
    return NextResponse.json({ error: "Không có quyền chỉnh sửa phòng học này" }, { status: 403 });
  }

  const saved = await saveClassroom(Number(assignmentId), items, user, monitorName, originalIds);
  if (!saved) return NextResponse.json({ error: "Biên bản đã được cập nhật ở nơi khác. Hãy sao chép phần vừa sửa rồi tải lại trang." }, { status: 409 });
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ Admin mới có quyền xác nhận thay đổi" }, { status: 403 });
  }

  const body = await req.json();
  const { assignmentId, itemId, field } = body;
  if (!assignmentId) {
    return NextResponse.json({ error: "Thiếu assignmentId" }, { status: 400 });
  }

  const db = await ensureDbInitialized();

  if (itemId && field) {
    const itemRes = await db.execute({
      sql: "SELECT modified_fields FROM classroom_items WHERE id = ? AND assignment_id = ?",
      args: [Number(itemId), Number(assignmentId)],
    });
    if (itemRes.rows.length > 0) {
      let fields: string[] = [];
      try {
        fields = JSON.parse(String(itemRes.rows[0].modified_fields || "[]"));
      } catch {
        fields = [];
      }
      fields = fields.filter((f) => f !== field);
      const newStatus = fields.length === 0 ? "APPROVED" : "PENDING";
      await db.execute({
        sql: "UPDATE classroom_items SET modified_fields = ?, approval_status = ? WHERE id = ?",
        args: [JSON.stringify(fields), newStatus, Number(itemId)],
      });
    }
  } else {
    await db.execute({
      sql: "UPDATE classroom_items SET modified_fields = '[]', approval_status = 'APPROVED' WHERE assignment_id = ?",
      args: [Number(assignmentId)],
    });
  }

  return NextResponse.json({ ok: true });
}
