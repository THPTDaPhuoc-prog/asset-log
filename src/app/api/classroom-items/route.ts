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

  const { assignmentId, monitorName, items } = await req.json();
  if (!assignmentId || !Array.isArray(items)) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const allowed = await canAccessAssignment(user.id, user.role, Number(assignmentId));
  if (!allowed) {
    return NextResponse.json({ error: "Không có quyền chỉnh sửa phòng học này" }, { status: 403 });
  }

  const db = await ensureDbInitialized();
  if (monitorName !== undefined) {
    await db.execute({
      sql: "UPDATE classroom_assignments SET monitor_name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      args: [String(monitorName).trim(), Number(assignmentId)],
    });
  }

  let existingMap = new Map<number, any>();
  if (user.role !== "ADMIN") {
    const oldRes = await db.execute({
      sql: `SELECT id, stt, ten_tai_san, quy_cach, don_vi_tinh, so_luong, tinh_trang, ghi_chu, modified_fields
            FROM classroom_items WHERE assignment_id = ?
            ORDER BY stt ASC, id ASC`,
      args: [Number(assignmentId)],
    });
    oldRes.rows.forEach((row: any, idx: number) => {
      if (row.id) {
        existingMap.set(Number(row.id), row);
      }
      existingMap.set(idx, row);
    });
  }

  await db.execute({
    sql: "DELETE FROM classroom_items WHERE assignment_id = ?",
    args: [Number(assignmentId)],
  });

  for (let idx = 0; idx < items.length; idx++) {
    const it = items[idx];
    let modifiedFields: string[] = [];

    if (user.role === "ADMIN") {
      modifiedFields = [];
    } else {
      const oldItem = (it.id && existingMap.get(Number(it.id))) || existingMap.get(idx);
      let existingFields: string[] = [];
      if (oldItem && oldItem.modified_fields) {
        try {
          existingFields = JSON.parse(String(oldItem.modified_fields));
        } catch {
          existingFields = [];
        }
      }

      const fieldsToCheck: string[] = [
        "ten_tai_san", "quy_cach", "don_vi_tinh", "so_luong", "tinh_trang", "ghi_chu"
      ];

      const newFieldSet = new Set<string>(existingFields);

      if (oldItem) {
        for (const f of fieldsToCheck) {
          const newVal = it[f] !== undefined && it[f] !== null ? String(it[f]).trim() : "";
          const oldVal = oldItem[f] !== undefined && oldItem[f] !== null ? String(oldItem[f]).trim() : "";
          if (newVal !== oldVal) {
            newFieldSet.add(f);
          }
        }
      } else {
        for (const f of fieldsToCheck) {
          newFieldSet.add(f);
        }
      }

      modifiedFields = Array.from(newFieldSet);
    }

    const statusToSet = modifiedFields.length > 0 ? "PENDING" : "APPROVED";

    await db.execute({
      sql: `INSERT INTO classroom_items (
        assignment_id, stt, ten_tai_san, quy_cach, don_vi_tinh, so_luong, tinh_trang, ghi_chu, approval_status, modified_fields, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        Number(assignmentId),
        idx + 1,
        String(it.ten_tai_san || ""),
        String(it.quy_cach || ""),
        String(it.don_vi_tinh || ""),
        String(it.so_luong ?? ""),
        String(it.tinh_trang || ""),
        String(it.ghi_chu || ""),
        statusToSet,
        JSON.stringify(modifiedFields),
        user.id,
      ],
    });
  }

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
    const allItems = await db.execute({
      sql: "SELECT id FROM classroom_items WHERE assignment_id = ?",
      args: [Number(assignmentId)],
    });
    for (const row of allItems.rows) {
      await db.execute({
        sql: "UPDATE classroom_items SET modified_fields = '[]', approval_status = 'APPROVED' WHERE id = ?",
        args: [Number(row.id)],
      });
    }
  }

  return NextResponse.json({ ok: true });
}
