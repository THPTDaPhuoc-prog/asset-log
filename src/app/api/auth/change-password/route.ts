import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getSessionUser } from "@/lib/auth";
import { ensureDbInitialized } from "@/lib/db";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const { currentPassword, newPassword } = await req.json();
  if (!currentPassword || !newPassword || String(newPassword).length < 6) {
    return NextResponse.json(
      { error: "Mật khẩu mới phải có ít nhất 6 ký tự" },
      { status: 400 }
    );
  }

  const db = await ensureDbInitialized();
  const res = await db.execute({
    sql: "SELECT password_hash FROM users WHERE id = ?",
    args: [user.id],
  });
  const row = res.rows[0];
  if (!row) {
    return NextResponse.json({ error: "Không tìm thấy tài khoản" }, { status: 404 });
  }

  const valid = await bcrypt.compare(String(currentPassword), String(row.password_hash));
  if (!valid) {
    return NextResponse.json({ error: "Mật khẩu hiện tại không đúng" }, { status: 400 });
  }

  const newHash = await bcrypt.hash(String(newPassword), 10);
  await db.execute({
    sql: "UPDATE users SET password_hash = ? WHERE id = ?",
    args: [newHash, user.id],
  });

  return NextResponse.json({ ok: true });
}
