import ExcelJS from "exceljs";

export interface CcdcExportRow {
  section_title: string;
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
}

export interface ClassroomExportData {
  academicYear: string;
  className: string;
  roomNumber: string;
  inventoryNote: string;
  monitorName: string;
  teacherName: string;
  vicePrincipalName: string;
  items: Array<{
    stt: number;
    ten_tai_san: string;
    quy_cach: string;
    don_vi_tinh: string;
    so_luong: string;
    tinh_trang: string;
    ghi_chu: string;
  }>;
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin" },
  left: { style: "thin" },
  bottom: { style: "thin" },
  right: { style: "thin" },
};

export async function buildCcdcWorkbook(
  sectionTitle: string,
  items: CcdcExportRow[]
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sheet1", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  ws.columns = [
    { key: "A", width: 6 },
    { key: "B", width: 14 },
    { key: "C", width: 35 },
    { key: "D", width: 12 },
    { key: "E", width: 14 },
    { key: "F", width: 16 },
    { key: "G", width: 14 },
    { key: "H", width: 13 },
    { key: "I", width: 13 },
    { key: "J", width: 13 },
    { key: "K", width: 24 },
  ];

  // Row 1: Title
  ws.mergeCells("A1:K1");
  const titleCell = ws.getCell("A1");
  titleCell.value = "DANH SÁCH KIỂM KÊ CÔNG CỤ DỤNG CỤ";
  titleCell.font = { name: "Times New Roman", size: 14, bold: true };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 28;

  // Row 3-4: Header
  const headerMerges = ["A3:A4", "B3:B4", "C3:C4", "D3:D4", "E3:E4", "F3:F4", "G3:G4", "H3:J3", "K3:K4"];
  for (const m of headerMerges) ws.mergeCells(m);

  ws.getCell("A3").value = "STT";
  ws.getCell("B3").value = "Mã CCDC";
  ws.getCell("C3").value = "Tên CCDC";
  ws.getCell("D3").value = "Đơn vị tính";
  ws.getCell("E3").value = "Số lượng theo sổ kế toán";
  ws.getCell("F3").value = "Thành tiền";
  ws.getCell("G3").value = "Số lượng theo thực tế (*)";
  ws.getCell("H3").value = "Phẩm chất";
  ws.getCell("H4").value = "Còn tốt 100%";
  ws.getCell("I4").value = "Kém phẩm chất";
  ws.getCell("J4").value = "Mất phẩm chất";
  ws.getCell("K3").value = "Ghi chú";

  ws.getRow(3).height = 24;
  ws.getRow(4).height = 28;

  for (let r = 3; r <= 4; r++) {
    for (let c = 1; c <= 11; c++) {
      const cell = ws.getRow(r).getCell(c);
      cell.font = { name: "Times New Roman", size: 11, bold: true };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFD9D9D9" },
      };
      cell.border = THIN_BORDER;
    }
  }

  // Row 5: Section Header
  ws.mergeCells("A5:K5");
  const secCell = ws.getCell("A5");
  secCell.value = sectionTitle || "";
  secCell.font = { name: "Times New Roman", size: 11, bold: true };
  secCell.alignment = { horizontal: "left", vertical: "middle" };
  ws.getRow(5).height = 22;
  for (let c = 1; c <= 11; c++) {
    const cell = ws.getRow(5).getCell(c);
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFD3D3D3" },
    };
    cell.border = THIN_BORDER;
  }

  // Data rows starting at row 6
  items.forEach((item, idx) => {
    const rowNum = 6 + idx;
    const row = ws.getRow(rowNum);
    row.height = 20;

    row.getCell(1).value = item.stt ?? idx + 1;
    row.getCell(2).value = item.ma_ccdc;
    row.getCell(3).value = item.ten_ccdc;
    row.getCell(4).value = item.don_vi_tinh;
    row.getCell(5).value = item.so_luong_so;
    row.getCell(6).value = item.thanh_tien;
    row.getCell(7).value = item.so_luong_thuc_te;
    row.getCell(8).value = item.pham_chat_tot ?? null;
    row.getCell(9).value = item.pham_chat_kem ?? null;
    row.getCell(10).value = item.pham_chat_mat ?? null;
    row.getCell(11).value = item.ghi_chu;

    for (let c = 1; c <= 11; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Times New Roman", size: 11 };
      cell.border = THIN_BORDER;

      if (c <= 6) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFD3D3D3" },
        };
      }

      if (c === 1 || c === 2 || c === 4 || c === 5 || c === 7 || c === 8 || c === 9 || c === 10) {
        cell.alignment = { horizontal: "center", vertical: "middle" };
      } else if (c === 6) {
        cell.alignment = { horizontal: "right", vertical: "middle" };
        cell.numFmt = '#,##0" ";-#,##0" "';
      } else {
        cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
      }
    }
  });

  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function buildClassroomWorkbook(data: ClassroomExportData): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const safeSheetName = (data.academicYear || "2026-2027").replace(/[*?:\\/[\]]/g, "-").slice(0, 31);
  const ws = wb.addWorksheet(safeSheetName, {
    pageSetup: {
      paperSize: 9,
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: data.items.length > 30 ? 0 : 1,
    },
  });

  ws.columns = [
    { key: "A", width: 6 },
    { key: "B", width: 32 },
    { key: "C", width: 15 },
    { key: "D", width: 14 },
    { key: "E", width: 12 },
    { key: "F", width: 22 },
    { key: "G", width: 20 },
  ];

  // Row 1
  ws.mergeCells("A1:G1");
  const r1 = ws.getCell("A1");
  r1.value =
    "SỞ GIÁO DỤC VÀ  ĐÀO TẠO                   CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nTHÀNH PHỐ HỒ CHÍ MINH                                       Độc lập - Tự do - Hạnh phúc \nTRƯỜNG THPT ĐA PHƯỚC";
  r1.font = { name: "Times New Roman", size: 11, bold: true };
  r1.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  ws.getRow(1).height = 52;

  // Row 3
  ws.mergeCells("A3:G3");
  const r3 = ws.getCell("A3");
  r3.value = `BIÊN BẢN KIỂM KÊ TÀI SẢN PHÒNG HỌC\n NĂM HỌC ${data.academicYear}`;
  r3.font = { name: "Times New Roman", size: 13, bold: true };
  r3.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  ws.getRow(3).height = 38;

  // Row 4
  ws.mergeCells("A4:G4");
  const r4 = ws.getCell("A4");
  const lopText = data.className ? data.className : "……………………";
  const phongText = data.roomNumber ? data.roomNumber : "…………………….";
  r4.value = `LỚP: ${lopText}   PHÒNG SỐ: ${phongText}`;
  r4.font = { name: "Times New Roman", size: 11, bold: true };
  r4.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(4).height = 22;

  // Row 5
  ws.mergeCells("A5:G5");
  const r5 = ws.getCell("A5");
  r5.value = data.inventoryNote;
  r5.font = { name: "Times New Roman", size: 10, italic: true };
  r5.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  ws.getRow(5).height = 20;

  // Row 7: Table Headers
  const headers = [
    "STT",
    "TÊN TÀI SẢN",
    "QUY CÁCH",
    "ĐƠN VỊ TÍNH",
    "SỐ LƯỢNG",
    "TÌNH TRẠNG CỦA TÀI SẢN",
    "GHI CHÚ",
  ];
  const headerRow = ws.getRow(7);
  headerRow.height = 28;
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: "Times New Roman", size: 10, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = THIN_BORDER;
  });

  const count = Math.max(30, data.items.length);
  for (let i = 0; i < count; i++) {
    const rowNum = 8 + i;
    const item = data.items[i] || {
      stt: i + 1,
      ten_tai_san: "",
      quy_cach: "",
      don_vi_tinh: "",
      so_luong: "",
      tinh_trang: "",
      ghi_chu: "",
    };
    const row = ws.getRow(rowNum);
    row.height = i === 17 ? 30 : 20;

    const c1 = row.getCell(1);
    c1.value = item.stt || i + 1;
    c1.numFmt = "0";
    c1.alignment = { horizontal: "center", vertical: "middle" };

    const c2 = row.getCell(2);
    c2.value = item.ten_tai_san;
    c2.alignment = { horizontal: "left", vertical: "middle", wrapText: true };

    const c3 = row.getCell(3);
    c3.value = item.quy_cach;
    if (rowNum === 10 || rowNum === 11) c3.numFmt = "00";
    if (rowNum === 15 || rowNum === 16) c3.numFmt = "0";
    c3.alignment = { horizontal: "center", vertical: "middle" };

    const c4 = row.getCell(4);
    c4.value = item.don_vi_tinh;
    c4.alignment = { horizontal: "center", vertical: "middle" };

    const c5 = row.getCell(5);
    const numQty = Number(item.so_luong);
    c5.value = item.so_luong !== "" && !Number.isNaN(numQty) ? numQty : item.so_luong;
    c5.alignment = { horizontal: "center", vertical: "middle" };

    const c6 = row.getCell(6);
    c6.value = item.tinh_trang;
    c6.alignment = { horizontal: "left", vertical: "middle", wrapText: true };

    const c7 = row.getCell(7);
    c7.value = item.ghi_chu;
    c7.alignment = { horizontal: "left", vertical: "middle", wrapText: true };

    for (let c = 1; c <= 7; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Times New Roman", size: 10 };
      cell.border = THIN_BORDER;
    }
  }

  ws.mergeCells(`A${count + 8}:G${count + 8}`);

  // Signatures
  ws.mergeCells(`A${count + 10}:B${count + 10}`);
  ws.getCell(`A${count + 10}`).value = "Lớp trưởng";
  ws.getCell(`A${count + 10}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`A${count + 10}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`C${count + 10}:D${count + 10}`);
  ws.getCell(`C${count + 10}`).value = "GVCN";
  ws.getCell(`C${count + 10}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`C${count + 10}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`F${count + 10}:G${count + 10}`);
  ws.getCell(`F${count + 10}`).value = "KT. HIỆU TRƯỞNG";
  ws.getCell(`F${count + 10}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`F${count + 10}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`F${count + 11}:G${count + 11}`);
  ws.getCell(`F${count + 11}`).value = "PHÓ HIỆU TRƯỞNG";
  ws.getCell(`F${count + 11}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`F${count + 11}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`A${count + 16}:B${count + 16}`);
  ws.getCell(`A${count + 16}`).value = data.monitorName || "……………………………..";
  ws.getCell(`A${count + 16}`).font = { name: "Times New Roman", size: 11 };
  ws.getCell(`A${count + 16}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`C${count + 16}:D${count + 16}`);
  ws.getCell(`C${count + 16}`).value = data.teacherName || "…………………………";
  ws.getCell(`C${count + 16}`).font = { name: "Times New Roman", size: 11 };
  ws.getCell(`C${count + 16}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`F${count + 16}:G${count + 16}`);
  ws.getCell(`F${count + 16}`).value = data.vicePrincipalName || "Huỳnh Thị Thục Nghi";
  ws.getCell(`F${count + 16}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`F${count + 16}`).alignment = { horizontal: "center", vertical: "middle" };

  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

function cellToString(val: ExcelJS.CellValue): string {
  if (val == null) return "";
  if (typeof val === "object") {
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText.map((t) => t.text).join("").trim();
    }
    if ("result" in val && val.result != null) {
      return String(val.result).trim();
    }
    if ("text" in val && val.text != null) {
      return String(val.text).trim();
    }
  }
  return String(val).trim();
}

function cellToNumber(val: ExcelJS.CellValue): number | null {
  if (val == null || val === "") return null;
  if (typeof val === "number") return val;
  if (typeof val === "object" && "result" in val && typeof val.result === "number") {
    return val.result;
  }
  const str = cellToString(val).replace(/,/g, "").trim();
  if (!str) return null;
  const num = Number(str);
  return Number.isNaN(num) ? null : num;
}

export async function parseCcdcExcel(buffer: Buffer): Promise<{
  sectionTitle: string;
  items: CcdcExportRow[];
}> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error("File Excel không có sheet nào");

  let sectionTitle = cellToString(ws.getCell("A5").value);
  const items: CcdcExportRow[] = [];

  // Scan rows from 5 onwards; row 5 or any row with only col A filled (and col B, C empty) is sectionTitle
  for (let r = 5; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const colA = cellToString(row.getCell(1).value);
    const colB = cellToString(row.getCell(2).value);
    const colC = cellToString(row.getCell(3).value);

    if (!colA && !colB && !colC) continue;

    if (r === 5) {
      if (colA) sectionTitle = colA;
      continue;
    }

    // Skip section header / title row if it spans across column A without colB/colC code/name
    if (colA && !colB && !colC) {
      sectionTitle = colA;
      continue;
    }

    const sttNum = Number(colA);
    if (Number.isNaN(sttNum) && !colB && !colC) continue;
    if (!colC && !colB) continue;

    items.push({
      section_title: sectionTitle,
      stt: !Number.isNaN(sttNum) && sttNum > 0 ? sttNum : items.length + 1,
      ma_ccdc: colB,
      ten_ccdc: colC,
      don_vi_tinh: cellToString(row.getCell(4).value),
      so_luong_so: cellToNumber(row.getCell(5).value) ?? 0,
      thanh_tien: cellToNumber(row.getCell(6).value) ?? 0,
      so_luong_thuc_te: cellToNumber(row.getCell(7).value) ?? 0,
      pham_chat_tot: cellToNumber(row.getCell(8).value),
      pham_chat_kem: cellToNumber(row.getCell(9).value),
      pham_chat_mat: cellToNumber(row.getCell(10).value),
      ghi_chu: cellToString(row.getCell(11).value),
    });
  }

  return { sectionTitle, items };
}

export async function parseClassroomExcel(buffer: Buffer): Promise<{
  items: Array<{
    stt: number;
    ten_tai_san: string;
    quy_cach: string;
    don_vi_tinh: string;
    so_luong: string;
    tinh_trang: string;
    ghi_chu: string;
  }>;
}> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error("File Excel không có sheet nào");

  const items = [];
  for (let r = 8; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const sttVal = cellToNumber(row.getCell(1).value);
    if (r > 37 && sttVal === null && (!cellToString(row.getCell(2).value) || row.getCell(2).isMerged)) break;
    items.push({
      stt: sttVal ?? r - 7,
      ten_tai_san: cellToString(row.getCell(2).value),
      quy_cach: cellToString(row.getCell(3).value),
      don_vi_tinh: cellToString(row.getCell(4).value),
      so_luong: cellToString(row.getCell(5).value),
      tinh_trang: cellToString(row.getCell(6).value),
      ghi_chu: cellToString(row.getCell(7).value),
    });
  }

  return { items };
}
