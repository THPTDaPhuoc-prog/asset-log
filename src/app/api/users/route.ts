import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getSessionUser } from "@/lib/auth";
import { ensureDbInitialized } from "@/lib/db";

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ Admin mới có quyền" }, { status: 403 });
  }

  const db = await ensureDbInitialized();
  const usersRes = await db.execute(
    "SELECT id, username, full_name, role, is_active, created_at FROM users ORDER BY role, username"
  );
  const udRes = await db.execute(
    `SELECT ud.user_id, d.id as dept_id, d.name as dept_name
     FROM user_departments ud
     INNER JOIN departments d ON d.id = ud.department_id`
  );

  const deptMap = new Map<number, Array<{ id: number; name: string }>>();
  for (const r of udRes.rows) {
    const uid = Number(r.user_id);
    if (!deptMap.has(uid)) deptMap.set(uid, []);
    deptMap.get(uid)!.push({ id: Number(r.dept_id), name: String(r.dept_name) });
  }

  return NextResponse.json({
    users: usersRes.rows.map((u: any) => ({
      id: Number(u.id),
      username: String(u.username),
      full_name: String(u.full_name),
      role: String(u.role),
      is_active: Number(u.is_active) === 1,
      created_at: String(u.created_at),
      departments: deptMap.get(Number(u.id)) || [],
    })),
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ Admin mới có quyền" }, { status: 403 });
  }

  const { username, password, full_name, role, departmentIds } = await req.json();
  const cleanUsername = String(username || "").trim().toLowerCase();
  if (!cleanUsername || !password || !full_name || !role) {
    return NextResponse.json({ error: "Thiếu thông tin bắt buộc" }, { status: 400 });
  }

  const db = await ensureDbInitialized();
  const exists = await db.execute({
    sql: "SELECT id FROM users WHERE username = ?",
    args: [cleanUsername],
  });
  if (exists.rows.length > 0) {
    return NextResponse.json({ error: "Tên đăng nhập đã tồn tại" }, { status: 400 });
  }

  const hash = await bcrypt.hash(String(password), 10);
  const res = await db.execute({
    sql: "INSERT INTO users (username, password_hash, full_name, role, is_active) VALUES (?, ?, ?, ?, 1)",
    args: [cleanUsername, hash, String(full_name).trim(), String(role)],
  });
  const newUserId = Number(res.lastInsertRowid);

  if (role === "DEPT_MANAGER" && Array.isArray(departmentIds)) {
    for (const deptId of departmentIds) {
      await db.execute({
        sql: "INSERT OR IGNORE INTO user_departments (user_id, department_id) VALUES (?, ?)",
        args: [newUserId, Number(deptId)],
      });
    }
  }

  return NextResponse.json({ id: newUserId });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ Admin mới có quyền" }, { status: 403 });
  }

  const { id, full_name, is_active, newPassword, departmentIds, role } = await req.json();
  if (!id) return NextResponse.json({ error: "Thiếu ID tài khoản" }, { status: 400 });

  const db = await ensureDbInitialized();

  if (full_name !== undefined) {
    await db.execute({
      sql: "UPDATE users SET full_name = ? WHERE id = ?",
      args: [String(full_name).trim(), Number(id)],
    });
  }
  if (is_active !== undefined) {
    await db.execute({
      sql: "UPDATE users SET is_active = ? WHERE id = ?",
      args: [is_active ? 1 : 0, Number(id)],
    });
  }
  if (role !== undefined) {
    await db.execute({
      sql: "UPDATE users SET role = ? WHERE id = ?",
      args: [String(role), Number(id)],
    });
  }
  if (newPassword && String(newPassword).length >= 6) {
    const hash = await bcrypt.hash(String(newPassword), 10);
    await db.execute({
      sql: "UPDATE users SET password_hash = ? WHERE id = ?",
      args: [hash, Number(id)],
    });
  }
  if (Array.isArray(departmentIds)) {
    await db.execute({
      sql: "DELETE FROM user_departments WHERE user_id = ?",
      args: [Number(id)],
    });
    for (const deptId of departmentIds) {
      await db.execute({
        sql: "INSERT OR IGNORE INTO user_departments (user_id, department_id) VALUES (?, ?)",
        args: [Number(id), Number(deptId)],
      });
    }
  }

  return NextResponse.json({ ok: true });
}
