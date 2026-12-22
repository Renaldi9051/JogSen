import "server-only";
import { deflateRawSync } from "node:zlib";

// Pembuat file Excel (.xlsx) kecil tanpa library (keputusan 16 Des 2026,
// mengganti CSV). Hanya fitur yang dipakai rekap: beberapa gaya tetap, lebar
// kolom dan sel gabung. Teks ditulis sebagai inline string, jadi
// isi buatan pengguna (nama, judul laporan) tidak pernah jadi formula.

export type StyleKey =
  | "title" | "sub" | "head" | "text" | "wrap" | "num" | "pct" | "label" | "note"
  | "ok" | "late" | "check" | "absent" | "izin" | "izinTelat" | "cuti" | "inactive";

export type CellValue = string | number | null | undefined;
export type Cell = CellValue | { v: CellValue; s: StyleKey };
export type Row = Cell[] | { cells: Cell[]; height?: number };

export type Sheet = {
  name: string;
  /** Lebar kolom (satuan karakter Excel), dari kolom A. */
  cols: number[];
  rows: Row[];
  /** Rentang sel yang digabung, mis. "A1:F1". */
  merges?: string[];
};

// ---------------------------------------------------------------- styles
// Warna sama dengan app/globals.css.
const C = {
  primary: "EA580C", line: "E7DFD9", muted: "6B6058", thead: "F7F2EE",
  okBg: "DCFCE7", okFg: "166534", lateBg: "FEF3C7", lateFg: "92400E",
  checkBg: "EDE9FE", checkFg: "5B21B6", absentBg: "FFE4E6", absentFg: "9F1239",
  izinBg: "E0F2FE", izinFg: "075985", izinTelatBg: "ECFCCB", izinTelatFg: "3F6212", inactiveBg: "E8ECEF", inactiveFg: "475569",
  cutiBg: "CCFBF1", cutiFg: "115E59",
};

const font = (o: { b?: boolean; sz?: number; color?: string }) =>
  `<font>${o.b ? "<b/>" : ""}<sz val="${o.sz ?? 11}"/>${o.color ? `<color rgb="FF${o.color}"/>` : ""}<name val="Calibri"/><family val="2"/></font>`;
const FONTS = [
  font({}), // 0
  font({ b: true }), // 1
  font({ b: true, sz: 14 }), // 2
  font({ b: true, color: "FFFFFF" }), // 3
  font({ sz: 10, color: C.muted }), // 4
  font({ b: true, color: C.okFg }), // 5
  font({ b: true, color: C.lateFg }), // 6
  font({ b: true, color: C.checkFg }), // 7
  font({ b: true, color: C.absentFg }), // 8
  font({ b: true, color: C.izinFg }), // 9
  font({ b: true, color: C.inactiveFg }), // 10
  font({ b: true, color: C.izinTelatFg }), // 11
  font({ b: true, color: C.cutiFg }), // 12
];

const solid = (rgb: string) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
const FILLS = [
  `<fill><patternFill patternType="none"/></fill>`, // 0 (wajib)
  `<fill><patternFill patternType="gray125"/></fill>`, // 1 (wajib)
  solid(C.primary), // 2
  solid(C.thead), // 3
  solid(C.okBg), // 4
  solid(C.lateBg), // 5
  solid(C.checkBg), // 6
  solid(C.absentBg), // 7
  solid(C.izinBg), // 8
  solid(C.inactiveBg), // 9
  solid(C.izinTelatBg), // 10
  solid(C.cutiBg), // 11
];

const side = (n: string) => `<${n} style="thin"><color rgb="FF${C.line}"/></${n}>`;
const BORDERS = [`<border><left/><right/><top/><bottom/><diagonal/></border>`, `<border>${side("left")}${side("right")}${side("top")}${side("bottom")}<diagonal/></border>`];

type Xf = { numFmt?: number; font?: number; fill?: number; border?: boolean; h?: "left" | "center"; v?: "top" | "center"; wrap?: boolean };
const XFS: Record<StyleKey, Xf> & { default: Xf } = {
  default: {},
  title: { font: 2 },
  sub: { font: 4 },
  note: { font: 4 },
  head: { font: 3, fill: 2, border: true, h: "center", wrap: true },
  text: { border: true },
  wrap: { border: true, wrap: true, v: "top" }, // teks banyak baris (isi laporan)
  num: { border: true, h: "center" },
  pct: { numFmt: 9, border: true, h: "center" },
  label: { font: 1, fill: 3, border: true },
  ok: { font: 5, fill: 4, border: true },
  late: { font: 6, fill: 5, border: true },
  check: { font: 7, fill: 6, border: true },
  absent: { font: 8, fill: 7, border: true },
  izin: { font: 9, fill: 8, border: true },
  izinTelat: { font: 11, fill: 10, border: true },
  cuti: { font: 12, fill: 11, border: true },
  inactive: { font: 10, fill: 9, border: true },
};
const KEYS = Object.keys(XFS) as (StyleKey | "default")[];
const styleIndex = (k: StyleKey) => KEYS.indexOf(k);

function xfXml(x: Xf) {
  const attrs = [
    `numFmtId="${x.numFmt ?? 0}"`,
    `fontId="${x.font ?? 0}"`,
    `fillId="${x.fill ?? 0}"`,
    `borderId="${x.border ? 1 : 0}"`,
    `xfId="0"`,
    x.numFmt ? `applyNumberFormat="1"` : "",
    x.font ? `applyFont="1"` : "",
    x.fill ? `applyFill="1"` : "",
    x.border ? `applyBorder="1"` : "",
    `applyAlignment="1"`,
  ].filter(Boolean);
  const align = `<alignment vertical="${x.v ?? "center"}"${x.h ? ` horizontal="${x.h}"` : ""}${x.wrap ? ` wrapText="1"` : ""}/>`;
  return `<xf ${attrs.join(" ")}>${align}</xf>`;
}

const STYLES_XML =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<fonts count="${FONTS.length}">${FONTS.join("")}</fonts>` +
  `<fills count="${FILLS.length}">${FILLS.join("")}</fills>` +
  `<borders count="${BORDERS.length}">${BORDERS.join("")}</borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="${KEYS.length}">${KEYS.map((k) => xfXml(XFS[k])).join("")}</cellXfs>` +
  `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
  `</styleSheet>`;

// ---------------------------------------------------------------- sheet xml
const esc = (s: string) =>
  s
    // Karakter kontrol tidak boleh ada di XML.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export function colName(i: number) {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

function cellXml(cell: Cell, ref: string) {
  const { v, s } = cell !== null && typeof cell === "object" ? cell : { v: cell, s: undefined };
  const style = s ?? (typeof v === "number" ? "num" : "text");
  const sAttr = ` s="${styleIndex(style)}"`;
  if (v === null || v === undefined || v === "") return `<c r="${ref}"${sAttr}/>`;
  if (typeof v === "number" && Number.isFinite(v)) return `<c r="${ref}"${sAttr}><v>${v}</v></c>`;
  return `<c r="${ref}"${sAttr} t="inlineStr"><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`;
}

function sheetXml(sh: Sheet, first: boolean) {
  const rows = sh.rows
    .map((row, r) => {
      const { cells, height } = Array.isArray(row) ? { cells: row, height: undefined } : row;
      const ht = height ? ` ht="${height}" customHeight="1"` : "";
      return `<row r="${r + 1}"${ht}>${cells.map((c, i) => cellXml(c, `${colName(i)}${r + 1}`)).join("")}</row>`;
    })
    .join("");
  // Sengaja tanpa freeze panes: di Excel 365 (scroll halus/touchpad) panel beku
  // memunculkan pita hitam + baris judul dobel saat digulir ke atas.
  const cols = sh.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const merges = sh.merges?.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : "";
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheetViews><sheetView${first ? ` tabSelected="1"` : ""} workbookViewId="0"/></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="18"/>` +
    (cols ? `<cols>${cols}</cols>` : "") +
    `<sheetData>${rows}</sheetData>` +
    merges +
    `</worksheet>`
  );
}

// ---------------------------------------------------------------- zip
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Zip sederhana (deflate), cukup untuk paket .xlsx. Tanggal file 1 Jan 1980. */
function zip(files: { name: string; data: string }[]) {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, "utf8");
    const raw = Buffer.from(f.data, "utf8");
    const comp = deflateRawSync(raw);
    const crc = crc32(raw);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // versi minimal
    local.writeUInt16LE(0x0800, 6); // nama file UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10); // jam
    local.writeUInt16LE(33, 12); // tanggal 1980-01-01
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, comp);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(33, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);

    offset += local.length + name.length + comp.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// ---------------------------------------------------------------- workbook
/** Nama sheet Excel: maks. 31 karakter, tanpa : \ / ? * [ ]. */
const sheetName = (s: string) => s.replace(/[:\\/?*[\]]/g, "-").slice(0, 31) || "Sheet";

export function toXlsx(sheets: Sheet[]) {
  const ns = `xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"`;
  const head = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
  return zip([
    {
      name: "[Content_Types].xml",
      data:
        head +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("") +
        `</Types>`,
    },
    {
      name: "_rels/.rels",
      data:
        head +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
        `</Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      data:
        head +
        `<workbook ${ns}><sheets>` +
        sheets.map((s, i) => `<sheet name="${esc(sheetName(s.name))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("") +
        `</sheets></workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data:
        head +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("") +
        `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        `</Relationships>`,
    },
    { name: "xl/styles.xml", data: STYLES_XML },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s, i === 0) })),
  ]);
}

export function xlsxResponse(filename: string, sheets: Sheet[]) {
  return new Response(new Uint8Array(toXlsx(sheets)), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
