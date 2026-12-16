import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureDbInitialized } from "@/lib/db";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const db = await ensureDbInitialized();
  const yearsRes = await db.execute(
    "SELECT id, name, is_active FROM academic_years ORDER BY name DESC"
  );
  const years = yearsRes.rows.map((r: any) => ({
    id: Number(r.id),
    name: String(r.name),
    is_active: Number(r.is_active) === 1,
  }));
  const activeYear = years.find((y: any) => y.is_active) || years[0] || null;

  let departments: Array<{
    id: number;
    code: string;
    name: string;
    default_section_title: string;
    manager_label: string;
  }> = [];

  if (user.role === "ADMIN") {
    const deptRes = await db.execute(
      "SELECT id, code, name, default_section_title, manager_label FROM departments ORDER BY sort_order ASC"
    );
    departments = deptRes.rows.map((r: any) => ({
      id: Number(r.id),
      code: String(r.code),
      name: String(r.name),
      default_section_title: String(r.default_section_title),
      manager_label: String(r.manager_label),
    }));
  } else if (user.role === "DEPT_MANAGER") {
    const deptRes = await db.execute({
      sql: `SELECT d.id, d.code, d.name, d.default_section_title, d.manager_label
            FROM departments d
            INNER JOIN user_departments ud ON ud.department_id = d.id
            WHERE ud.user_id = ?
            ORDER BY d.sort_order ASC`,
      args: [user.id],
    });
    departments = deptRes.rows.map((r: any) => ({
      id: Number(r.id),
      code: String(r.code),
      name: String(r.name),
      default_section_title: String(r.default_section_title),
      manager_label: String(r.manager_label),
    }));
  }

  return NextResponse.json({
    user,
    years,
    activeYear,
    departments,
  });
}
