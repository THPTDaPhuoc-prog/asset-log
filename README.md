# AssetLog — Phần mềm Kê khai Tài sản Trường THPT Đa Phước

Phần mềm quản lý, kê khai và kiểm kê tài sản **Công cụ dụng cụ (CCDC) các phòng ban** và **Biên bản kiểm kê tài sản 37 phòng học (GVCN)** theo từng niên khóa (mặc định `2026-2027`).

## Tính năng chính
- **Phân quyền 3 vai trò**:
  - **Admin**: Quản lý niên khóa, phân công lớp học vào 37 phòng cố định (`P.01` – `P.37`), cấp/khóa tài khoản, **Nhập từ Excel**, và **Xuất Excel chuẩn định dạng gốc** (chỉ Admin mới có quyền xuất/nhập Excel).
  - **Quản lý phòng ban (21 phòng ban)**: Nhập và chỉnh sửa danh sách CCDC của phòng ban mình phụ trách.
  - **Giáo viên chủ nhiệm (GVCN)**: Nhập và chỉnh sửa Biên bản kiểm kê tài sản phòng học của lớp mình chủ nhiệm.
- **Định dạng Excel chuẩn 100%**: Sử dụng `ExcelJS` để giữ nguyên cấu trúc merge cell, màu nền (`#FFD9D9D9`, `#FFD3D3D3`), font chữ, căn lề, viền bảng và định dạng số như mẫu gốc.
- **Quản lý theo Niên khóa**: Số thứ tự 37 phòng (`P.01`–`P.37`) cố định theo sơ đồ trường, nhưng tên lớp gắn vào phòng và GVCN có thể thay đổi linh hoạt theo từng niên khóa.

## Chạy thử trên máy tính (Local)
```bash
npm install
npm run dev
```
Mở trình duyệt tại `http://localhost:3000`. Khi chạy local (không cấu hình `TURSO_DATABASE_URL`), phần mềm tự động tạo file SQLite tại `data/assetlog.db` và khởi tạo sẵn dữ liệu mẫu.

## Supabase và Vercel

Cấu hình các biến trong .env.example ở máy cục bộ và Vercel Production. Đặt mật khẩu riêng cho hai biến SEED trước khi khởi tạo cơ sở dữ liệu trống. Đổi mật khẩu từng tài khoản sau khi khởi tạo.

Khi cần nhập danh sách nhân sự, sao chép scripts/staff.example.ts thành data/staff.ts và điền dữ liệu trên máy. Thư mục data không đưa lên Git.
