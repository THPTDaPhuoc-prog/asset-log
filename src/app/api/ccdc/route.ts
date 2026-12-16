import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureDbInitialized } from "@/lib/db";

async function canAccessDepartment(userId: number, role: string, departmentId: number): Promise<boolean> {
  if (role === "ADMIN") return true;
  if (role !== "DEPT_MANAGER") return false;
  const db = await ensureDbInitialized();
  const res = await db.execute({
    sql: "SELECT 1 FROM user_departments WHERE user_id = ? AND department_id = ?",
    args: [userId, departmentId],
  });
  return res.rows.length > 0;
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const academicYearId = Number(searchParams.get("academicYearId"));
  const departmentId = Number(searchParams.get("departmentId"));

  if (!academicYearId || !departmentId) {
    return NextResponse.json({ error: "Thiếu academicYearId hoặc departmentId" }, { status: 400 });
  }

  const allowed = await canAccessDepartment(user.id, user.role, departmentId);
  if (!allowed) {
    return NextResponse.json({ error: "Bạn không có quyền truy cập phòng ban này" }, { status: 403 });
  }

  const db = await ensureDbInitialized();
  const deptRes = await db.execute({
    sql: "SELECT id, code, name, default_section_title, manager_label FROM departments WHERE id = ?",
    args: [departmentId],
  });
  const dept = deptRes.rows[0];
  if (!dept) {
    return NextResponse.json({ error: "Không tìm thấy phòng ban" }, { status: 404 });
  }

  const itemsRes = await db.execute({
    sql: `SELECT id, section_title, stt, ma_ccdc, ten_ccdc, don_vi_tinh,
                 so_luong_so, thanh_tien, so_luong_thuc_te,
                 pham_chat_tot, pham_chat_kem, pham_chat_mat, ghi_chu, approval_status, modified_fields, updated_at
          FROM ccdc_items
          WHERE academic_year_id = ? AND department_id = ?
          ORDER BY stt ASC, id ASC`,
    args: [academicYearId, departmentId],
  });

  const sectionTitle =
    itemsRes.rows[0]?.section_title != null
      ? String(itemsRes.rows[0].section_title)
      : String(dept.default_section_title);

  return NextResponse.json({
    department: {
      id: Number(dept.id),
      code: String(dept.code),
      name: String(dept.name),
      default_section_title: String(dept.default_section_title),
      manager_label: String(dept.manager_label),
    },
    sectionTitle,
    items: itemsRes.rows.map((r: any) => {
      let parsedFields: string[] = [];
      try {
        parsedFields = JSON.parse(String(r.modified_fields || "[]"));
      } catch {
        parsedFields = [];
      }
      return {
        id: Number(r.id),
        section_title: String(r.section_title),
        stt: Number(r.stt),
        ma_ccdc: String(r.ma_ccdc),
        ten_ccdc: String(r.ten_ccdc),
        don_vi_tinh: String(r.don_vi_tinh),
        so_luong_so: Number(r.so_luong_so),
        thanh_tien: Number(r.thanh_tien),
        so_luong_thuc_te: Number(r.so_luong_thuc_te),
        pham_chat_tot: r.pham_chat_tot != null ? Number(r.pham_chat_tot) : null,
        pham_chat_kem: r.pham_chat_kem != null ? Number(r.pham_chat_kem) : null,
        pham_chat_mat: r.pham_chat_mat != null ? Number(r.pham_chat_mat) : null,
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

  const { academicYearId, departmentId, sectionTitle, items } = await req.json();
  if (!academicYearId || !departmentId || !Array.isArray(items)) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const allowed = await canAccessDepartment(user.id, user.role, Number(departmentId));
  if (!allowed) {
    return NextResponse.json({ error: "Bạn không có quyền chỉnh sửa phòng ban này" }, { status: 403 });
  }

  const db = await ensureDbInitialized();

  let existingMap = new Map<number, any>();
  if (user.role !== "ADMIN") {
    const oldRes = await db.execute({
      sql: `SELECT id, stt, ma_ccdc, ten_ccdc, don_vi_tinh, so_luong_so, thanh_tien,
                   so_luong_thuc_te, pham_chat_tot, pham_chat_kem, pham_chat_mat, ghi_chu, modified_fields
            FROM ccdc_items WHERE academic_year_id = ? AND department_id = ?
            ORDER BY stt ASC, id ASC`,
      args: [Number(academicYearId), Number(departmentId)],
    });
    oldRes.rows.forEach((row: any, idx: number) => {
      if (row.id) {
        existingMap.set(Number(row.id), row);
      }
      existingMap.set(idx, row);
    });
  }

  await db.execute({
    sql: "DELETE FROM ccdc_items WHERE academic_year_id = ? AND department_id = ?",
    args: [Number(academicYearId), Number(departmentId)],
  });

  const cleanSection = String(sectionTitle || "").trim();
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
        "ma_ccdc", "ten_ccdc", "don_vi_tinh", "so_luong_so", "thanh_tien",
        "so_luong_thuc_te", "pham_chat_tot", "pham_chat_kem", "pham_chat_mat", "ghi_chu"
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
      sql: `INSERT INTO ccdc_items (
        academic_year_id, department_id, section_title, stt, ma_ccdc, ten_ccdc, don_vi_tinh,
        so_luong_so, thanh_tien, so_luong_thuc_te, pham_chat_tot, pham_chat_kem, pham_chat_mat, ghi_chu, approval_status, modified_fields, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        Number(academicYearId),
        Number(departmentId),
        it.section_title != null ? String(it.section_title) : cleanSection,
        idx + 1,
        String(it.ma_ccdc || "").trim(),
        String(it.ten_ccdc || "").trim(),
        String(it.don_vi_tinh || "").trim(),
        Number(it.so_luong_so || 0),
        Number(it.thanh_tien || 0),
        Number(it.so_luong_thuc_te || 0),
        it.pham_chat_tot !== "" && it.pham_chat_tot != null ? Number(it.pham_chat_tot) : null,
        it.pham_chat_kem !== "" && it.pham_chat_kem != null ? Number(it.pham_chat_kem) : null,
        it.pham_chat_mat !== "" && it.pham_chat_mat != null ? Number(it.pham_chat_mat) : null,
        String(it.ghi_chu || "").trim(),
        statusToSet,
        JSON.stringify(modifiedFields),
        user.id,
      ],
    });
  }

  return NextResponse.json({ ok: true, count: items.length });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ Admin mới có quyền xác nhận thay đổi" }, { status: 403 });
  }

  const body = await req.json();
  const { academicYearId, departmentId, itemId, field } = body;
  if (!academicYearId || !departmentId) {
    return NextResponse.json({ error: "Thiếu thông tin academicYearId hoặc departmentId" }, { status: 400 });
  }

  const db = await ensureDbInitialized();

  if (itemId && field) {
    const itemRes = await db.execute({
      sql: "SELECT modified_fields FROM ccdc_items WHERE id = ? AND academic_year_id = ? AND department_id = ?",
      args: [Number(itemId), Number(academicYearId), Number(departmentId)],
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
        sql: "UPDATE ccdc_items SET modified_fields = ?, approval_status = ? WHERE id = ?",
        args: [JSON.stringify(fields), newStatus, Number(itemId)],
      });
    }
  } else {
    const allItems = await db.execute({
      sql: "SELECT id FROM ccdc_items WHERE academic_year_id = ? AND department_id = ?",
      args: [Number(academicYearId), Number(departmentId)],
    });
    for (const row of allItems.rows) {
      await db.execute({
        sql: "UPDATE ccdc_items SET modified_fields = '[]', approval_status = 'APPROVED' WHERE id = ?",
        args: [Number(row.id)],
      });
    }
  }

  return NextResponse.json({ ok: true });
}
