import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AssetLog — Kê khai tài sản THPT Đa Phước",
  description: "Phần mềm quản lý và kiểm kê tài sản công cụ dụng cụ & phòng học Trường THPT Đa Phước",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
