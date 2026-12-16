import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { ensureDbInitialized } from "./db";

export type UserRole = "ADMIN" | "DEPT_MANAGER" | "GVCN";

export interface SessionUser {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
}

const COOKIE_NAME = "assetlog_session";

function getSecretKey(): Uint8Array {
  const secret =
    process.env.JWT_SECRET?.trim() || "assetlog-thpt-da-phuoc-dev-secret-key-2026";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    id: user.id,
    username: user.username,
    full_name: user.full_name,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return {
      id: Number(payload.id),
      username: String(payload.username),
      full_name: String(payload.full_name),
      role: payload.role as UserRole,
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const decoded = await verifySessionToken(token);
  if (!decoded) return null;

  const db = await ensureDbInitialized();
  const res = await db.execute({
    sql: "SELECT id, username, full_name, role, is_active FROM users WHERE id = ?",
    args: [decoded.id],
  });
  const row = res.rows[0];
  if (!row || Number(row.is_active) !== 1) return null;

  return {
    id: Number(row.id),
    username: String(row.username),
    full_name: String(row.full_name),
    role: String(row.role) as UserRole,
  };
}

export { COOKIE_NAME };
