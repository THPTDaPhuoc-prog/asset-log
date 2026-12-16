import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureDbInitialized } from "@/lib/db";
import { DEFAULT_CLASSROOM_TEMPLATE_ROWS } from "@/lib/seed";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = await ensureDbInitialized();
  const res = await db.execute(
    "SELECT id, name, is_active, created_at FROM academic_years ORDER BY name DESC"
  );
  return NextResponse.json({
    years: res.rows.map((r: any) => ({
      id: Number(r.id),
      name: String(r.name),
      is_active: Number(r.is_active) === 1,
      created_at: String(r.created_at),
    })),
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ Admin mới có quyền tạo niên khóa" }, { status: 403 });
  }

  const { name, copyFromYearId, copyCcdc, copyClassrooms, setActive } = await req.json();
  const cleanName = String(name || "").trim();
  if (!cleanName) {
    return NextResponse.json({ error: "Vui lòng nhập tên niên khóa (VD: 2027-2028)" }, { status: 400 });
  }

  const db = await ensureDbInitialized();
  const existing = await db.execute({
    sql: "SELECT id FROM academic_years WHERE name = ?",
    args: [cleanName],
  });
  if (existing.rows.length > 0) {
    return NextResponse.json({ error: "Niên khóa này đã tồn tại" }, { status: 400 });
  }

  if (setActive) {
    await db.execute("UPDATE academic_years SET is_active = 0");
  }

  const insertYear = await db.execute({
    sql: "INSERT INTO academic_years (name, is_active) VALUES (?, ?)",
    args: [cleanName, setActive ? 1 : 0],
  });
  const newYearId = Number(insertYear.lastInsertRowid);

  // Create classroom assignments for all 37 fixed physical rooms
  const roomsRes = await db.execute("SELECT id FROM physical_rooms ORDER BY sort_order ASC");
  const sourceAssignMap = new Map<
    number,
    { id: number; class_name: string; grade: number | null; teacher_user_id: number | null }
  >();

  if (copyFromYearId && copyClassrooms) {
    const srcRes = await db.execute({
      sql: "SELECT id, physical_room_id, class_name, grade, teacher_user_id FROM classroom_assignments WHERE academic_year_id = ?",
      args: [Number(copyFromYearId)],
    });
    for (const r of srcRes.rows) {
      sourceAssignMap.set(Number(r.physical_room_id), {
        id: Number(r.id),
        class_name: String(r.class_name),
        grade: r.grade != null ? Number(r.grade) : null,
        teacher_user_id: r.teacher_user_id != null ? Number(r.teacher_user_id) : null,
      });
    }
  }

  for (const room of roomsRes.rows) {
    const roomId = Number(room.id);
    const src = sourceAssignMap.get(roomId);
    const assignRes = await db.execute({
      sql: `INSERT INTO classroom_assignments (
        academic_year_id, physical_room_id, class_name, grade, teacher_user_id
      ) VALUES (?, ?, ?, ?, ?)`,
      args: [
        newYearId,
        roomId,
        src ? src.class_name : "",
        src ? src.grade : null,
        src ? src.teacher_user_id : null,
      ],
    });
    const newAssignId = Number(assignRes.lastInsertRowid);

    if (src) {
      const srcItems = await db.execute({
        sql: "SELECT stt, ten_tai_san, quy_cach, don_vi_tinh, so_luong, tinh_trang, ghi_chu FROM classroom_items WHERE assignment_id = ? ORDER BY stt ASC",
        args: [src.id],
      });
      for (const item of srcItems.rows) {
        await db.execute({
          sql: `INSERT INTO classroom_items (
            assignment_id, stt, ten_tai_san, quy_cach, don_vi_tinh, so_luong, tinh_trang, ghi_chu
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            newAssignId,
            Number(item.stt),
            String(item.ten_tai_san),
            String(item.quy_cach),
            String(item.don_vi_tinh),
            String(item.so_luong),
            String(item.tinh_trang),
            String(item.ghi_chu),
          ],
        });
      }
    } else {
      for (const row of DEFAULT_CLASSROOM_TEMPLATE_ROWS) {
        await db.execute({
          sql: `INSERT INTO classroom_items (
            assignment_id, stt, ten_tai_san, quy_cach, don_vi_tinh, so_luong, tinh_trang, ghi_chu
          ) VALUES (?, ?, ?, ?, ?, '', '', '')`,
          args: [newAssignId, row.stt, row.ten_tai_san, row.quy_cach, row.don_vi_tinh],
        });
      }
    }
  }

  // Optionally copy CCDC items from previous year
  if (copyFromYearId && copyCcdc) {
    const ccdcRes = await db.execute({
      sql: `SELECT department_id, section_title, stt, ma_ccdc, ten_ccdc, don_vi_tinh,
                   so_luong_so, thanh_tien, so_luong_thuc_te,
                   pham_chat_tot, pham_chat_kem, pham_chat_mat, ghi_chu
            FROM ccdc_items WHERE academic_year_id = ? ORDER BY department_id, stt`,
      args: [Number(copyFromYearId)],
    });
    for (const item of ccdcRes.rows) {
      await db.execute({
        sql: `INSERT INTO ccdc_items (
          academic_year_id, department_id, section_title, stt, ma_ccdc, ten_ccdc, don_vi_tinh,
          so_luong_so, thanh_tien, so_luong_thuc_te, pham_chat_tot, pham_chat_kem, pham_chat_mat, ghi_chu
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          newYearId,
          Number(item.department_id),
          String(item.section_title),
          Number(item.stt),
          String(item.ma_ccdc),
          String(item.ten_ccdc),
          String(item.don_vi_tinh),
          Number(item.so_luong_so),
          Number(item.thanh_tien),
          Number(item.so_luong_thuc_te),
          item.pham_chat_tot != null ? Number(item.pham_chat_tot) : null,
          item.pham_chat_kem != null ? Number(item.pham_chat_kem) : null,
          item.pham_chat_mat != null ? Number(item.pham_chat_mat) : null,
          String(item.ghi_chu),
        ],
      });
    }
  }

  return NextResponse.json({ id: newYearId, name: cleanName });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ Admin mới có quyền" }, { status: 403 });
  }

  const { id } = await req.json();
  const db = await ensureDbInitialized();
  await db.execute("UPDATE academic_years SET is_active = 0");
  await db.execute({
    sql: "UPDATE academic_years SET is_active = 1 WHERE id = ?",
    args: [Number(id)],
  });

  return NextResponse.json({ ok: true });
}
