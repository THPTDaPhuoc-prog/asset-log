import type { Client } from "@libsql/client";
import bcrypt from "bcryptjs";

export const DEFAULT_CLASSROOM_TEMPLATE_ROWS: Array<{
  stt: number;
  ten_tai_san: string;
  quy_cach: string;
  don_vi_tinh: string;
}> = [
  { stt: 1, ten_tai_san: "Bảng đen", quy_cach: "120 x 240", don_vi_tinh: "" },
  { stt: 2, ten_tai_san: "Bảng tin lớp", quy_cach: "", don_vi_tinh: "" },
  { stt: 3, ten_tai_san: "Bàn giáo viên", quy_cach: "01", don_vi_tinh: "" },
  { stt: 4, ten_tai_san: "Ghế giáo viên", quy_cach: "01", don_vi_tinh: "" },
  { stt: 5, ten_tai_san: "Bàn và ghế học sinh", quy_cach: "02 chỗ", don_vi_tinh: "" },
  { stt: 6, ten_tai_san: "Bàn  học sinh", quy_cach: "01 chỗ", don_vi_tinh: "" },
  { stt: 7, ten_tai_san: "Ghế  học sinh", quy_cach: "01 chỗ", don_vi_tinh: "" },
  { stt: 8, ten_tai_san: "Đèn bảng", quy_cach: "120", don_vi_tinh: "" },
  { stt: 9, ten_tai_san: "Đèn trần", quy_cach: "120", don_vi_tinh: "" },
  { stt: 10, ten_tai_san: "Quạt tường nơi GV ngồi", quy_cach: "", don_vi_tinh: "" },
  { stt: 11, ten_tai_san: "Quạt tường lớp học", quy_cach: "", don_vi_tinh: "" },
  { stt: 12, ten_tai_san: "Quạt trần", quy_cach: "03 cánh", don_vi_tinh: "" },
  { stt: 13, ten_tai_san: "Máy chiếu", quy_cach: "", don_vi_tinh: "" },
  { stt: 14, ten_tai_san: "Ti vi", quy_cach: "", don_vi_tinh: "" },
  { stt: 15, ten_tai_san: "Dây cáp kết nối máy chiếu/Tivi", quy_cach: "", don_vi_tinh: "" },
  { stt: 16, ten_tai_san: "Hộp điện (cầu dao, cầu chì…)", quy_cach: "", don_vi_tinh: "" },
  { stt: 17, ten_tai_san: "Máy lạnh", quy_cach: "", don_vi_tinh: "" },
  { stt: 18, ten_tai_san: "Tài sản khác (nếu có)\n……………………….", quy_cach: "", don_vi_tinh: "" },
  ...Array.from({ length: 12 }, (_, idx) => ({
    stt: 19 + idx,
    ten_tai_san: "",
    quy_cach: "",
    don_vi_tinh: "",
  })),
];

const PHYSICAL_ROOMS_2026_2027: Array<{
  room_number: string;
  building: string;
  floor: string;
  class_name: string;
  grade: number;
}> = [
  // Dãy C (gần cột cờ) - Lầu 2 (P.01 - P.08)
  { room_number: "P.01", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A3", grade: 12 },
  { room_number: "P.02", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A4", grade: 12 },
  { room_number: "P.03", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A5", grade: 12 },
  { room_number: "P.04", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A6", grade: 12 },
  { room_number: "P.05", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A7", grade: 12 },
  { room_number: "P.06", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A8", grade: 12 },
  { room_number: "P.07", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A9", grade: 12 },
  { room_number: "P.08", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A10", grade: 12 },
  // Dãy C (gần cột cờ) - Lầu 1 (P.09 - P.16)
  { room_number: "P.09", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "12A11", grade: 12 },
  { room_number: "P.10", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A2", grade: 10 },
  { room_number: "P.11", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A3", grade: 10 },
  { room_number: "P.12", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A4", grade: 10 },
  { room_number: "P.13", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A5", grade: 10 },
  { room_number: "P.14", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A6", grade: 10 },
  { room_number: "P.15", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A7", grade: 10 },
  { room_number: "P.16", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A8", grade: 10 },
  // Dãy đối diện - Lầu 2 (P.17 - P.24)
  { room_number: "P.17", building: "Dãy đối diện", floor: "Lầu 2", class_name: "11A1", grade: 11 },
  { room_number: "P.18", building: "Dãy đối diện", floor: "Lầu 2", class_name: "11A2", grade: 11 },
  { room_number: "P.19", building: "Dãy đối diện", floor: "Lầu 2", class_name: "11A3", grade: 11 },
  { room_number: "P.20", building: "Dãy đối diện", floor: "Lầu 2", class_name: "11A4", grade: 11 },
  { room_number: "P.21", building: "Dãy đối diện", floor: "Lầu 2", class_name: "11A5", grade: 11 },
  { room_number: "P.22", building: "Dãy đối diện", floor: "Lầu 2", class_name: "11A6", grade: 11 },
  { room_number: "P.23", building: "Dãy đối diện", floor: "Lầu 2", class_name: "12A1", grade: 12 },
  { room_number: "P.24", building: "Dãy đối diện", floor: "Lầu 2", class_name: "12A2", grade: 12 },
  // Dãy đối diện - Lầu 1 (P.25 - P.32)
  { room_number: "P.25", building: "Dãy đối diện", floor: "Lầu 1", class_name: "10A9", grade: 10 },
  { room_number: "P.26", building: "Dãy đối diện", floor: "Lầu 1", class_name: "10A10", grade: 10 },
  { room_number: "P.27", building: "Dãy đối diện", floor: "Lầu 1", class_name: "10A11", grade: 10 },
  { room_number: "P.28", building: "Dãy đối diện", floor: "Lầu 1", class_name: "10A12", grade: 10 },
  { room_number: "P.29", building: "Dãy đối diện", floor: "Lầu 1", class_name: "10A13", grade: 10 },
  { room_number: "P.30", building: "Dãy đối diện", floor: "Lầu 1", class_name: "10A14", grade: 10 },
  { room_number: "P.31", building: "Dãy đối diện", floor: "Lầu 1", class_name: "11A8", grade: 11 },
  { room_number: "P.32", building: "Dãy đối diện", floor: "Lầu 1", class_name: "11A7", grade: 11 },
  // Dãy cổng trường & Dãy giữa (P.33 - P.37)
  { room_number: "P.33", building: "Dãy cổng trường (trái)", floor: "Lầu 2", class_name: "12A12", grade: 12 },
  { room_number: "P.34", building: "Dãy cổng trường (trái)", floor: "Lầu 1", class_name: "12A13", grade: 12 },
  { room_number: "P.35", building: "Dãy cổng trường (phải - trên Tiếp dân)", floor: "Lầu 2", class_name: "12A15", grade: 12 },
  { room_number: "P.36", building: "Dãy cổng trường (phải - trên Tiếp dân)", floor: "Lầu 1", class_name: "12A14", grade: 12 },
  { room_number: "P.37", building: "Dãy giữa (Nghe nhìn cạnh Thư viện)", floor: "Lầu 2", class_name: "10A1", grade: 10 },
];

const DEPARTMENTS: Array<{
  code: string;
  name: string;
  default_section_title: string;
  manager_label: string;
  username: string;
  full_name: string;
}> = [
  { code: "HOC_VU", name: "HỌC VỤ", default_section_title: "Phòng Học vụ", manager_label: "", username: "hocvu", full_name: "Quản lý phòng" },
  { code: "DOAN_TN", name: "PHÒNG ĐOÀN THANH NIÊN", default_section_title: "Phòng Đoàn Thanh niên", manager_label: "", username: "doantn", full_name: "Quản lý phòng" },
  { code: "TIN_HOC", name: "PHÒNG TIN HỌC", default_section_title: "Phòng vi tính 1 (35)", manager_label: "", username: "tinhoc", full_name: "Quản lý phòng" },
  { code: "TAI_VU", name: "TÀI VỤ", default_section_title: "Phòng Tài vụ", manager_label: "", username: "taivu", full_name: "Quản lý phòng" },
  { code: "TN_HOA", name: "THÍ NGHIỆM HÓA", default_section_title: "Phòng Thí nghiệm Hóa", manager_label: "", username: "tnhoa", full_name: "Quản lý phòng" },
  { code: "QPAN", name: "QPAN", default_section_title: "Phòng QPAN", manager_label: "", username: "qpan", full_name: "Quản lý phòng" },
  { code: "TN_SINH", name: "THÍ NGHIỆM SINH", default_section_title: "Phòng Thí nghiệm Sinh", manager_label: "", username: "tnsinh", full_name: "Quản lý phòng" },
  { code: "THU_VIEN", name: "THƯ VIỆN", default_section_title: "Thư viện", manager_label: "", username: "thuvien", full_name: "Quản lý phòng" },
  { code: "VAT_LY", name: "VẬT LÝ", default_section_title: "Phòng Thí nghiệm Lý", manager_label: "", username: "vatly", full_name: "Quản lý phòng" },
  { code: "Y_TE", name: "Y TẾ", default_section_title: "Phòng Y tế", manager_label: "", username: "cotham", full_name: "Quản lý phòng" },
  { code: "HOI_TRUONG_A", name: "HỘI TRƯỜNG A", default_section_title: "Hội trường A", manager_label: "", username: "cotham", full_name: "Quản lý phòng" },
  { code: "BAO_VE", name: "PHÒNG BẢO VỆ", default_section_title: "Phòng Bảo vệ", manager_label: "", username: "baove", full_name: "Quản lý phòng" },
  { code: "PHONG_BEP", name: "PHÒNG BẾP", default_section_title: "Phòng Bếp", manager_label: "", username: "phongbep", full_name: "Quản lý phòng" },
  { code: "TIEP_DAN", name: "PHÒNG TIẾP DÂN", default_section_title: "Phòng Tiếp dân", manager_label: "", username: "cotham", full_name: "Quản lý phòng" },
  { code: "TRUYEN_THONG", name: "PHÒNG TRUYỀN THỐNG", default_section_title: "Phòng Truyền thống", manager_label: "", username: "cotham", full_name: "Quản lý phòng" },
  { code: "HOI_TRUONG_B", name: "HỘI TRƯỜNG B", default_section_title: "Hội trường B", manager_label: "", username: "cotham", full_name: "Quản lý phòng" },
  { code: "THIET_BI", name: "PHÒNG THIẾT BỊ", default_section_title: "Phòng Thiết bị", manager_label: "", username: "thietbi", full_name: "Quản lý phòng" },
  { code: "HIEU_TRUONG", name: "PHÒNG HIỆU TRƯỞNG", default_section_title: "Phòng Hiệu trưởng", manager_label: "", username: "cotham", full_name: "Quản lý phòng" },
  { code: "PHT_1", name: "PHÒNG PHT1", default_section_title: "Phòng PHT 1", manager_label: "", username: "pht1", full_name: "Quản lý phòng" },
  { code: "PHT_2", name: "PHÒNG PHT2", default_section_title: "Phòng PHT 2", manager_label: "", username: "pht2", full_name: "Quản lý phòng" },
  { code: "GIAM_THI", name: "PHÒNG GIÁM THỊ", default_section_title: "Phòng Giám thị", manager_label: "", username: "giamthi", full_name: "Quản lý phòng" },
];

export async function seedInitialData(db: Client): Promise<void> {
  const adminHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD!, 10);
  const defaultUserHash = await bcrypt.hash(process.env.SEED_USER_PASSWORD!, 10);

  // 1. Academic Year 2026-2027
  const yearRes = await db.execute({
    sql: "INSERT INTO academic_years (name, is_active) VALUES (?, 1)",
    args: ["2026-2027"],
  });
  const yearId = Number(yearRes.lastInsertRowid);

  // 2. Admin User
  await db.execute({
    sql: "INSERT INTO users (username, password_hash, full_name, role, is_active) VALUES (?, ?, ?, 'ADMIN', 1)",
    args: ["admin", adminHash, "Quản trị viên (THPT Đa Phước)"],
  });

  // 3. Departments & Department Manager Users
  const usernameToUserId = new Map<string, number>();
  let tinHocDeptId: number | null = null;

  for (let i = 0; i < DEPARTMENTS.length; i++) {
    const d = DEPARTMENTS[i];
    const deptRes = await db.execute({
      sql: "INSERT INTO departments (code, name, default_section_title, manager_label, sort_order) VALUES (?, ?, ?, ?, ?)",
      args: [d.code, d.name, d.default_section_title, d.manager_label, i + 1],
    });
    const deptId = Number(deptRes.lastInsertRowid);
    if (d.code === "TIN_HOC") tinHocDeptId = deptId;

    let userId = usernameToUserId.get(d.username);
    if (!userId) {
      const userRes = await db.execute({
        sql: "INSERT INTO users (username, password_hash, full_name, role, is_active) VALUES (?, ?, ?, 'DEPT_MANAGER', 1)",
        args: [d.username, defaultUserHash, d.full_name],
      });
      userId = Number(userRes.lastInsertRowid);
      usernameToUserId.set(d.username, userId);
    }

    await db.execute({
      sql: "INSERT OR IGNORE INTO user_departments (user_id, department_id) VALUES (?, ?)",
      args: [userId, deptId],
    });
  }

  // 4. Sample CCDC items for Phòng Tin học (matching user's uploaded Sheet1 sample)
  if (tinHocDeptId) {
    const sampleCcdc = [
      { stt: 1, ma: "BANGV", ten: "Bàn giáo viên", dvt: "cái", sl_so: 1, tt: 3850000, sl_tt: 1, tot: null, kem: 1, mat: null, gc: "" },
      { stt: 2, ma: "BANVT", ten: "Bàn vi tính", dvt: "cái", sl_so: 22, tt: 14300000, sl_tt: 22, tot: 22, kem: null, mat: null, gc: "" },
      { stt: 3, ma: "CCDC201", ten: "Bàn ghế học sinh 2 chỗ (ghế rời)", dvt: "Bộ", sl_so: 22, tt: 38016000, sl_tt: 0, tot: null, kem: null, mat: null, gc: "" },
      { stt: 4, ma: "GHE", ten: "Ghế nệm xanh chân innox", dvt: "cái", sl_so: 40, tt: 3920000, sl_tt: 0, tot: null, kem: null, mat: null, gc: "40 ghế nhựa hư hỏng đề nghị thanh lý" },
      { stt: 5, ma: "VT.11", ten: "Máy vi tính để bàn - CMS 1", dvt: "Cái", sl_so: 1, tt: 8550000, sl_tt: 1, tot: 1, kem: null, mat: null, gc: "" },
    ];
    for (const item of sampleCcdc) {
      await db.execute({
        sql: `INSERT INTO ccdc_items (
          academic_year_id, department_id, section_title, stt, ma_ccdc, ten_ccdc,
          don_vi_tinh, so_luong_so, thanh_tien, so_luong_thuc_te,
          pham_chat_tot, pham_chat_kem, pham_chat_mat, ghi_chu
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          yearId,
          tinHocDeptId,
          "Phòng vi tính 1 (35)",
          item.stt,
          item.ma,
          item.ten,
          item.dvt,
          item.sl_so,
          item.tt,
          item.sl_tt,
          item.tot,
          item.kem,
          item.mat,
          item.gc,
        ],
      });
    }
  }

  // 5. Physical Rooms & 2026-2027 Classroom Assignments + Default GVCN accounts
  for (let i = 0; i < PHYSICAL_ROOMS_2026_2027.length; i++) {
    const r = PHYSICAL_ROOMS_2026_2027[i];
    const roomRes = await db.execute({
      sql: "INSERT INTO physical_rooms (room_number, building, floor, sort_order) VALUES (?, ?, ?, ?)",
      args: [r.room_number, r.building, r.floor, i + 1],
    });
    const roomId = Number(roomRes.lastInsertRowid);

    const gvcnUsername = `gvcn_${r.class_name.toLowerCase()}`;
    const gvcnRes = await db.execute({
      sql: "INSERT INTO users (username, password_hash, full_name, role, is_active) VALUES (?, ?, ?, 'GVCN', 1)",
      args: [gvcnUsername, defaultUserHash, `GVCN Lớp ${r.class_name}`],
    });
    const teacherUserId = Number(gvcnRes.lastInsertRowid);

    const assignRes = await db.execute({
      sql: `INSERT INTO classroom_assignments (
        academic_year_id, physical_room_id, class_name, grade, teacher_user_id
      ) VALUES (?, ?, ?, ?, ?)`,
      args: [yearId, roomId, r.class_name, r.grade, teacherUserId],
    });
    const assignmentId = Number(assignRes.lastInsertRowid);

    for (const row of DEFAULT_CLASSROOM_TEMPLATE_ROWS) {
      await db.execute({
        sql: `INSERT INTO classroom_items (
          assignment_id, stt, ten_tai_san, quy_cach, don_vi_tinh, so_luong, tinh_trang, ghi_chu
        ) VALUES (?, ?, ?, ?, ?, '', '', '')`,
        args: [assignmentId, row.stt, row.ten_tai_san, row.quy_cach, row.don_vi_tinh],
      });
    }
  }
}
