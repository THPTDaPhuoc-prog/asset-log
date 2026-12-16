import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { ensureDbInitialized } from "@/lib/db";
import { COOKIE_NAME, signSessionToken, type UserRole } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const { username, password } = await req.json();
    if (!username || !password) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên đăng nhập và mật khẩu" },
        { status: 400 }
      );
    }

    const db = await ensureDbInitialized();
    const res = await db.execute({
      sql: "SELECT id, username, password_hash, full_name, role, is_active FROM users WHERE username = ?",
      args: [String(username).trim().toLowerCase()],
    });

    const user = res.rows[0];
    if (!user) {
      return NextResponse.json(
        { error: "Tên đăng nhập hoặc mật khẩu không đúng" },
        { status: 401 }
      );
    }

    if (Number(user.is_active) !== 1) {
      return NextResponse.json(
        { error: "Tài khoản đã bị khóa. Liên hệ Admin để được mở khóa." },
        { status: 403 }
      );
    }

    const valid = await bcrypt.compare(String(password), String(user.password_hash));
    if (!valid) {
      return NextResponse.json(
        { error: "Tên đăng nhập hoặc mật khẩu không đúng" },
        { status: 401 }
      );
    }

    const sessionUser = {
      id: Number(user.id),
      username: String(user.username),
      full_name: String(user.full_name),
      role: String(user.role) as UserRole,
    };

    const token = await signSessionToken(sessionUser);
    const response = NextResponse.json({ user: sessionUser });
    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Lỗi máy chủ khi đăng nhập" }, { status: 500 });
  }
}
