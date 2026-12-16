import { getDbPool } from "./db";
import type { ClassroomItem } from "../components/types";

export const fields = ["ten_tai_san", "quy_cach", "don_vi_tinh", "so_luong", "tinh_trang", "ghi_chu"] as const;

export function changedFields(item: ClassroomItem, old: (Omit<ClassroomItem, "modified_fields"> & { modified_fields: string }) | undefined, admin: boolean) {
  const pending: string[] = JSON.parse(old?.modified_fields || "[]");
  return fields.filter(f => {
    const changed = String(item[f] ?? "").trim() !== String(old?.[f] ?? "").trim();
    return changed ? !admin : pending.includes(f);
  });
}

export async function saveClassroom(id: number, items: ClassroomItem[], user: {id: number; role: string}, monitor?: string) {
  const client = await getDbPool().connect();
  try {
    await client.query("BEGIN");
    const assignment = await client.query("SELECT teacher_user_id FROM classroom_assignments WHERE id=$1 FOR UPDATE", [id]);
    const admin = user.role === "ADMIN";
    if (!assignment.rowCount || (!admin && assignment.rows[0].teacher_user_id !== user.id)) throw Error("Assignment changed");
    const { rows } = await client.query("SELECT * FROM classroom_items WHERE assignment_id=$1 ORDER BY stt,id FOR UPDATE", [id]);
    const byId = new Map(rows.map(row => [row.id, row]));
    if (monitor !== undefined && rows.some((row, i) => row.id !== items[i]?.id)) {
      await client.query("ROLLBACK");
      return false;
    }
    if (monitor !== undefined) {
      await client.query("UPDATE classroom_assignments SET monitor_name=$1, updated_at=CURRENT_TIMESTAMP WHERE id=$2", [String(monitor).trim(), id]);
    }
    const values = items.map((item, index) => {
      // Imported rows do not carry a database ID. Match their position in the template.
      const old = item.id ? byId.get(item.id) : rows[index];
      const pending = changedFields(item, old, admin);
      return [id, index + 1, ...fields.map(f => String(item[f] ?? "")),
        pending.length ? "PENDING" : "APPROVED", JSON.stringify(pending), user.id];
    });
    await client.query("DELETE FROM classroom_items WHERE assignment_id=$1", [id]);
    for (let start = 0; start < values.length; start += 300) {
      const batch = values.slice(start, start + 300);
      const params = batch.map((row, i) => "(" + row.map((_, j) => "$" + (i * row.length + j + 1)).join(",") + ")");
      await client.query(
        "INSERT INTO classroom_items (assignment_id,stt,ten_tai_san,quy_cach,don_vi_tinh,so_luong,tinh_trang,ghi_chu,approval_status,modified_fields,updated_by) VALUES " + params.join(","),
        batch.flat()
      );
    }
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
