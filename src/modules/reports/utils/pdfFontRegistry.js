import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const FONTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../assets/fonts");

const FONT_FILES = {
  "NotoSans": "NotoSans-Regular.ttf",
  "NotoSans-Bold": "NotoSans-Bold.ttf",
  "NotoSansTamil": "NotoSansTamil-Regular.ttf",
  "NotoSansTamil-Bold": "NotoSansTamil-Bold.ttf",
  "NotoSansDevanagari": "NotoSansDevanagari-Regular.ttf",
  "NotoSansDevanagari-Bold": "NotoSansDevanagari-Bold.ttf"
};

const SCRIPT_FONT_RULES = [
  { test: /[\u0B80-\u0BFF]/, regular: "NotoSansTamil", bold: "NotoSansTamil-Bold" },
  { test: /[\u0900-\u097F]/, regular: "NotoSansDevanagari", bold: "NotoSansDevanagari-Bold" }
];

const resolveFontPath = (fileName) => path.join(FONTS_DIR, fileName);

export const registerPdfFonts = (doc) => {
  Object.entries(FONT_FILES).forEach(([fontName, fileName]) => {
    const fontPath = resolveFontPath(fileName);
    if (fs.existsSync(fontPath)) {
      doc.registerFont(fontName, fontPath);
    }
  });
};

export const resolvePdfFont = (text, { bold = false } = {}) => {
  const sample = String(text ?? "");
  for (const rule of SCRIPT_FONT_RULES) {
    if (rule.test.test(sample)) {
      return bold ? rule.bold : rule.regular;
    }
  }
  return bold ? "NotoSans-Bold" : "NotoSans";
};

export const applyPdfFont = (doc, text, { bold = false } = {}) => {
  const fontName = resolvePdfFont(text, { bold });

  try {
    doc.font(fontName);
    return fontName;
  } catch {
    doc.font(bold ? "Helvetica-Bold" : "Helvetica");
    return bold ? "Helvetica-Bold" : "Helvetica";
  }
};
