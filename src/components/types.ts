export type UserRole = "ADMIN" | "DEPT_MANAGER" | "GVCN";

export interface UserInfo {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
}

export interface AcademicYear {
  id: number;
  name: string;
  is_active: boolean;
}

export interface Department {
  id: number;
  code: string;
  name: string;
  default_section_title: string;
  manager_label: string;
  item_count?: number;
}

export interface CcdcItem {
  id?: number;
  section_title?: string;
  stt: number;
  ma_ccdc: string;
  ten_ccdc: string;
  don_vi_tinh: string;
  so_luong_so: number;
  thanh_tien: number;
  so_luong_thuc_te: number;
  pham_chat_tot: number | null;
  pham_chat_kem: number | null;
  pham_chat_mat: number | null;
  ghi_chu: string;
  approval_status?: string;
  modified_fields?: string[];
}

export interface ClassroomAssignment {
  assignment_id: number;
  academic_year_id: number;
  physical_room_id: number;
  room_number: string;
  building: string;
  floor: string;
  class_name: string;
  grade: number | null;
  teacher_user_id: number | null;
  teacher_name: string;
  teacher_username: string;
  monitor_name: string;
  inventory_note: string;
  vice_principal_name: string;
  filled_count: number;
}

export interface ClassroomItem {
  id?: number;
  stt: number;
  ten_tai_san: string;
  quy_cach: string;
  don_vi_tinh: string;
  so_luong: string;
  tinh_trang: string;
  ghi_chu: string;
  approval_status?: string;
  modified_fields?: string[];
}

export interface ManagedUser {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  departments: Array<{ id: number; name: string }>;
}
