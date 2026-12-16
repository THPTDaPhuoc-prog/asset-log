import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureDbInitialized } from "@/lib/db";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const academicYearId = searchParams.get("academicYearId");

  const db = await ensureDbInitialized();
  let rows: any[] = [];
  if (user.role === "ADMIN") {
    rows = (
      await db.execute({
        sql: `SELECT d.id, d.code, d.name, d.default_section_title, d.manager_label, d.sort_order,
                     (SELECT COUNT(*) FROM ccdc_items c WHERE c.department_id = d.id ${
                       academicYearId ? "AND c.academic_year_id = ?" : ""
                     }) as item_count
              FROM departments d
              ORDER BY d.sort_order ASC`,
        args: academicYearId ? [Number(academicYearId)] : [],
      })
    ).rows;
  } else if (user.role === "DEPT_MANAGER") {
    rows = (
      await db.execute({
        sql: `SELECT d.id, d.code, d.name, d.default_section_title, d.manager_label, d.sort_order,
                     (SELECT COUNT(*) FROM ccdc_items c WHERE c.department_id = d.id ${
                       academicYearId ? "AND c.academic_year_id = ?" : ""
                     }) as item_count
              FROM departments d
              INNER JOIN user_departments ud ON ud.department_id = d.id
              WHERE ud.user_id = ?
              ORDER BY d.sort_order ASC`,
        args: academicYearId ? [Number(academicYearId), user.id] : [user.id],
      })
    ).rows;
  } else {
    return NextResponse.json({ departments: [] });
  }

  return NextResponse.json({
    departments: rows.map((r: any) => ({
      id: Number(r.id),
      code: String(r.code),
      name: String(r.name),
      default_section_title: String(r.default_section_title),
      manager_label: String(r.manager_label),
      item_count: Number(r.item_count ?? 0),
    })),
  });
}
