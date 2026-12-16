import dotenv from "dotenv";
dotenv.config();

import bcrypt from "bcryptjs";
import { getDbPool } from "../src/lib/db";

const { GVCN_LIST, DEPARTMENTS_DATA }: typeof import("./staff.example") = require("../data/staff");

function removeVietnameseTones(str: string): string {
    return str
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D");
}

function generateUsername(fullName: string): string {
    const clean = removeVietnameseTones(fullName).toLowerCase().trim();
    const parts = clean.split(/\s+/);
    if (parts.length === 0) return "user";
    const lastName = parts[parts.length - 1];
    const initials = parts.slice(0, parts.length - 1).map(p => p[0]).join("");
    return `${lastName}${initials}`.replace(/[^a-z0-9]/g, "");
}

async function importFullData() {
    const pool = getDbPool();
    console.log("Creating database tables if not exist...");

    await pool.query(`
        CREATE TABLE IF NOT EXISTS academic_years (
          id SERIAL PRIMARY KEY,
          name TEXT UNIQUE NOT NULL,
          is_active INTEGER NOT NULL DEFAULT 0,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS physical_rooms (
          id SERIAL PRIMARY KEY,
          room_number TEXT UNIQUE NOT NULL,
          building TEXT NOT NULL,
          floor TEXT NOT NULL,
          sort_order INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS departments (
          id SERIAL PRIMARY KEY,
          code TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          default_section_title TEXT NOT NULL DEFAULT '',
          manager_label TEXT NOT NULL DEFAULT '',
          sort_order INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          full_name TEXT NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('ADMIN', 'DEPT_MANAGER', 'GVCN')),
          is_active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS user_departments (
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
          PRIMARY KEY (user_id, department_id)
        );

        CREATE TABLE IF NOT EXISTS classroom_assignments (
          id SERIAL PRIMARY KEY,
          academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
          physical_room_id INTEGER NOT NULL REFERENCES physical_rooms(id) ON DELETE CASCADE,
          class_name TEXT NOT NULL DEFAULT '',
          grade INTEGER,
          teacher_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          monitor_name TEXT NOT NULL DEFAULT '',
          inventory_note TEXT NOT NULL DEFAULT 'Lưu ý: Lớp lập biên bản và nộp lại cho Thầy Đỉnh tại phòng Giám thị',
          vice_principal_name TEXT NOT NULL DEFAULT 'Huỳnh Thị Thục Nghi',
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(academic_year_id, physical_room_id)
        );
    `);

    console.log("Starting corrected full data import & synchronization with Supabase...");

    const defaultPasswordHash = await bcrypt.hash(process.env.SEED_USER_PASSWORD!, 10);
    const adminPasswordHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD!, 10);

    let yearRes = await pool.query("SELECT id FROM academic_years WHERE name = $1", ["2026-2027"]);
    let yearId: number;
    if (yearRes.rows.length === 0) {
        const insertYear = await pool.query("INSERT INTO academic_years (name, is_active) VALUES ($1, 1) RETURNING id", ["2026-2027"]);
        yearId = insertYear.rows[0].id;
    } else {
        yearId = yearRes.rows[0].id;
    }

    await pool.query(
        `INSERT INTO users (username, password_hash, full_name, role, is_active) 
         VALUES ($1, $2, $3, 'ADMIN', 1) 
         ON CONFLICT (username) DO UPDATE SET full_name = $3`,
        ["admin", adminPasswordHash, "Quản trị viên (THPT Đa Phước)"]
    );

    const usernameCounts = new Map<string, number>();

    function getUniqueUsername(fullName: string): string {
        const base = generateUsername(fullName);
        const count = usernameCounts.get(base) || 0;
        usernameCounts.set(base, count + 1);
        if (count === 0) return base;
        return `${base}${count}`;
    }

    console.log("Importing corrected departments and managers...");
    for (let i = 0; i < DEPARTMENTS_DATA.length; i++) {
        const d = DEPARTMENTS_DATA[i];
        const username = getUniqueUsername(d.manager_name);

        const userRes = await pool.query(
            `INSERT INTO users (username, password_hash, full_name, role, is_active) 
             VALUES ($1, $2, $3, 'DEPT_MANAGER', 1) 
             ON CONFLICT (username) DO UPDATE SET full_name = $3 RETURNING id`,
            [username, defaultPasswordHash, d.manager_name]
        );
        const userId = userRes.rows[0].id;

        const deptRes = await pool.query(
            `INSERT INTO departments (code, name, default_section_title, manager_label, sort_order) 
             VALUES ($1, $2, $3, $4, $5) 
             ON CONFLICT (code) DO UPDATE SET name = $2, default_section_title = $3, manager_label = $4 RETURNING id`,
            [d.code, d.name, d.default_section_title, d.role_title, i + 1]
        );
        const deptId = deptRes.rows[0].id;

        await pool.query(
            `INSERT INTO user_departments (user_id, department_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [userId, deptId]
        );
    }

    console.log("Importing physical rooms and GVCN assignments...");
    const roomsTemplate = [
        { room_number: "P.01", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A3", grade: 12 },
        { room_number: "P.02", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A4", grade: 12 },
        { room_number: "P.03", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A5", grade: 12 },
        { room_number: "P.04", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A6", grade: 12 },
        { room_number: "P.05", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A7", grade: 12 },
        { room_number: "P.06", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A8", grade: 12 },
        { room_number: "P.07", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A9", grade: 12 },
        { room_number: "P.08", building: "Dãy C (gần cột cờ)", floor: "Lầu 2", class_name: "12A10", grade: 12 },
        { room_number: "P.09", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "12A11", grade: 12 },
        { room_number: "P.10", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A2", grade: 10 },
        { room_number: "P.11", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A3", grade: 10 },
        { room_number: "P.12", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A4", grade: 10 },
        { room_number: "P.13", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A5", grade: 10 },
        { room_number: "P.14", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A6", grade: 10 },
        { room_number: "P.15", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A7", grade: 10 },
        { room_number: "P.16", building: "Dãy C (gần cột cờ)", floor: "Lầu 1", class_name: "10A8", grade: 10 },
        { room_number: "P.17", building: "Dãy đối diện", floor: "Lầu 2", class_name: "11A1", grade: 11 },
        { room_number: "P.18", building: "Dãy đối diện", floor: "Lầu 2", class_name: "11A2", grade: 11 },
        { room_number: "P.19", building: "Dãy đối diện", floor: "Lầu 2", class_name: "11A3", grade: 11 },
        { room_number: "P.20", building: "Dãy đối diện", floor: "Lầu 2", class_name: "11A4", grade: 11 },
        { room_number: "P.21", building: "Dãy đối diện", floor: "Lầu 2", class_name: "11A5", grade: 11 },
        { room_number: "P.22", building: "Dãy đối diện", floor: "Lầu 2", class_name: "11A6", grade: 11 },
        { room_number: "P.23", building: "Dãy đối diện", floor: "Lầu 2", class_name: "12A1", grade: 12 },
        { room_number: "P.24", building: "Dãy đối diện", floor: "Lầu 2", class_name: "12A2", grade: 12 },
        { room_number: "P.25", building: "Dãy đối diện", floor: "Lầu 1", class_name: "10A9", grade: 10 },
        { room_number: "P.26", building: "Dãy đối diện", floor: "Lầu 1", class_name: "10A10", grade: 10 },
        { room_number: "P.27", building: "Dãy đối diện", floor: "Lầu 1", class_name: "10A11", grade: 10 },
        { room_number: "P.28", building: "Dãy đối diện", floor: "Lầu 1", class_name: "10A12", grade: 10 },
        { room_number: "P.29", building: "Dãy đối diện", floor: "Lầu 1", class_name: "10A13", grade: 10 },
        { room_number: "P.30", building: "Dãy đối diện", floor: "Lầu 1", class_name: "10A14", grade: 10 },
        { room_number: "P.31", building: "Dãy đối diện", floor: "Lầu 1", class_name: "11A8", grade: 11 },
        { room_number: "P.32", building: "Dãy đối diện", floor: "Lầu 1", class_name: "11A7", grade: 11 },
        { room_number: "P.33", building: "Dãy cổng trường (trái)", floor: "Lầu 2", class_name: "12A12", grade: 12 },
        { room_number: "P.34", building: "Dãy cổng trường (trái)", floor: "Lầu 1", class_name: "12A13", grade: 12 },
        { room_number: "P.35", building: "Dãy cổng trường (phải - trên Tiếp dân)", floor: "Lầu 2", class_name: "12A15", grade: 12 },
        { room_number: "P.36", building: "Dãy cổng trường (phải - trên Tiếp dân)", floor: "Lầu 1", class_name: "12A14", grade: 12 },
        { room_number: "P.37", building: "Dãy giữa (Nghe nhìn cạnh Thư viện)", floor: "Lầu 2", class_name: "10A1", grade: 10 },
    ];

    for (let i = 0; i < roomsTemplate.length; i++) {
        const rt = roomsTemplate[i];
        const gvInfo = GVCN_LIST.find(g => g.class_name === rt.class_name);
        const teacherName = gvInfo ? gvInfo.teacher_name : `GVCN Lớp ${rt.class_name}`;
        const username = getUniqueUsername(teacherName);

        const roomRes = await pool.query(
            `INSERT INTO physical_rooms (room_number, building, floor, sort_order) 
             VALUES ($1, $2, $3, $4) 
             ON CONFLICT (room_number) DO UPDATE SET building = $2, floor = $3 RETURNING id`,
            [rt.room_number, rt.building, rt.floor, i + 1]
        );
        const roomId = roomRes.rows[0].id;

        const userRes = await pool.query(
            `INSERT INTO users (username, password_hash, full_name, role, is_active) 
             VALUES ($1, $2, $3, 'GVCN', 1) 
             ON CONFLICT (username) DO UPDATE SET full_name = $3 RETURNING id`,
            [username, defaultPasswordHash, teacherName]
        );
        const teacherUserId = userRes.rows[0].id;

        await pool.query(
            `INSERT INTO classroom_assignments (academic_year_id, physical_room_id, class_name, grade, teacher_user_id) 
             VALUES ($1, $2, $3, $4, $5) 
             ON CONFLICT (academic_year_id, physical_room_id) DO UPDATE SET class_name = $3, grade = $4, teacher_user_id = $5`,
            [yearId, roomId, rt.class_name, rt.grade, teacherUserId]
        );
    }

    console.log("Corrected full data import completed successfully!");
    await pool.end();
}

importFullData().catch(console.error);
