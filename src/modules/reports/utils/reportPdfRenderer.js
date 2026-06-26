import PDFDocument from "pdfkit";
import { normalizeReportCellText } from "./reportTextNormalizer.js";
import { applyPdfFont, registerPdfFonts } from "./pdfFontRegistry.js";

/** Classic report palette */
const COLORS = {
  primary: "#1a365d",
  primaryMid: "#2c5282",
  headerBg: "#1e3a5f",
  headerText: "#ffffff",
  altRow: "#f0f4f8",
  rowBg: "#ffffff",
  border: "#a0aec0",
  borderLight: "#e2e8f0",
  metaBg: "#edf2f7",
  metaText: "#2d3748",
  muted: "#718096",
  accent: "#3182ce"
};

const PAGE = {
  size: "A4",
  layout: "landscape",
  margin: 40,
  footerHeight: 28
};

const TABLE = {
  headerRowHeight: 26,
  cellPaddingX: 6,
  cellPaddingY: 5,
  fontSizeHeader: 8.5,
  fontSizeBody: 7.5,
  minColWidth: 36,
  maxColWidthRatio: 0.22,
  serialColWidth: 34
};

/** Internal column key for PDF row serial numbers (not from DB id) */
const SERIAL_COLUMN_KEY = "__serial_no__";

const COLUMN_LABEL_OVERRIDES = {
  id: "ID",
  institute_id: "Institute ID",
  institute_name: "Institute",
  terminal_id: "Terminal ID",
  terminal_name: "Terminal",
  itemid: "Item ID",
  patronid: "Patron ID",
  operator_username: "Operator",
  transtime: "Transaction Time",
  createdat: "Created At",
  duedate: "Due Date"
};

const formatCellValue = (value) => {
  if (value === null || value === undefined) {
    return "";
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return normalizeReportCellText(value);
};

const setBodyFont = (doc, text, fontSize) => {
  applyPdfFont(doc, text);
  doc.fontSize(fontSize);
};

const setBoldFont = (doc, text, fontSize) => {
  applyPdfFont(doc, text, { bold: true });
  doc.fontSize(fontSize);
};

const humanizeColumnKey = (key) => {
  if (COLUMN_LABEL_OVERRIDES[key]) {
    return COLUMN_LABEL_OVERRIDES[key];
  }
  return key
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

/**
 * @param {{ key: string, label?: string, serial?: boolean }[]} columns
 */
const prependSerialColumn = (columns) => {
  const dataColumns = columns.filter((col) => col.key !== SERIAL_COLUMN_KEY);
  return [{ key: SERIAL_COLUMN_KEY, label: "S.No", serial: true }, ...dataColumns];
};

/**
 * @param {{ serial?: boolean, key: string }} col
 * @param {Record<string, unknown>} row
 * @param {number} rowIndex 0-based index in full result set
 */
const getCellText = (col, row, rowIndex) => {
  if (col.serial || col.key === SERIAL_COLUMN_KEY) {
    return String(rowIndex + 1);
  }
  return formatCellValue(row[col.key]);
};

const formatFilterLabel = (key) => {
  const labels = {
    instituteId: "Institute",
    fromDate: "From Date",
    toDate: "To Date",
    asOfDate: "As Of Date",
    terminalId: "Terminal",
    cardid: "Patron ID",
    bookid: "Item ID",
    username: "Operator"
  };
  return labels[key] ?? humanizeColumnKey(key);
};

const formatFilterValue = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 19).replace("T", " ");
  }
  return String(value);
};

/**
 * @param {import('pdfkit').PDFDocument} doc
 * @param {string} text
 * @param {number} maxWidth
 */
const truncateToWidth = (doc, text, maxWidth, fontSize = TABLE.fontSizeBody) => {
  const raw = formatCellValue(text);
  setBodyFont(doc, raw, fontSize);
  if (doc.widthOfString(raw) <= maxWidth) {
    return raw;
  }
  let truncated = raw;
  while (truncated.length > 1 && doc.widthOfString(`${truncated}…`) > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
};

/**
 * @param {import('pdfkit').PDFDocument} doc
 * @param {{ key: string, label: string }[]} columns
 * @param {Record<string, unknown>[]} rows
 * @param {number} tableWidth
 */
const computeColumnWidths = (doc, columns, rows, tableWidth, bodyFontSize) => {
  const maxCol = tableWidth * TABLE.maxColWidthRatio;
  const sampleRows = rows.slice(0, 150);

  const weights = columns.map((col) => {
    if (col.serial || col.key === SERIAL_COLUMN_KEY) {
      const maxSerial = rows.length > 0 ? rows.length : 1;
      const serialSample = String(maxSerial);
      setBodyFont(doc, serialSample, bodyFontSize);
      return Math.max(
        doc.widthOfString(col.label) + TABLE.cellPaddingX * 2 + 4,
        doc.widthOfString(serialSample) + TABLE.cellPaddingX * 2 + 4,
        TABLE.serialColWidth
      );
    }

    setBoldFont(doc, col.label, bodyFontSize);
    let maxW = doc.widthOfString(col.label) + TABLE.cellPaddingX * 2 + 4;
    for (const row of sampleRows) {
      const cell = formatCellValue(row[col.key]);
      const lines = cell.split(/\s+/).length > 3 ? cell.slice(0, 48) : cell;
      setBodyFont(doc, lines, bodyFontSize);
      const w = doc.widthOfString(lines) + TABLE.cellPaddingX * 2 + 4;
      if (w > maxW) {
        maxW = w;
      }
    }
    return Math.min(Math.max(maxW, TABLE.minColWidth), maxCol);
  });

  const sum = weights.reduce((a, b) => a + b, 0);

  if (sum <= tableWidth) {
    const extra = tableWidth - sum;
    return weights.map((w) => w + (w / sum) * extra);
  }

  const scale = tableWidth / sum;
  return weights.map((w) => Math.max(TABLE.minColWidth, w * scale));
};

/**
 * @param {object} options
 * @param {string} options.reportName
 * @param {string} [options.reportCode]
 * @param {{ key: string, label: string }[]} options.columns
 * @param {Record<string, unknown>[]} options.rows
 * @param {{ label: string, value: string }[]} [options.filterDisplayLines]
 * @param {Record<string, unknown>} [options.appliedFilters]
 * @param {string} options.generatedAt
 */
export const renderReportPdfBuffer = ({
  reportName,
  reportCode,
  columns: inputColumns,
  rows,
  filterDisplayLines = [],
  appliedFilters = {},
  generatedAt
}) => {
    const baseColumns =
      inputColumns?.length > 0
        ? inputColumns.map((c) => ({
            key: c.key,
            label: c.label || humanizeColumnKey(c.key)
          }))
        : rows.length > 0
          ? Object.keys(rows[0]).map((key) => ({
              key,
              label: humanizeColumnKey(key)
            }))
          : [];

    const columns = prependSerialColumn(baseColumns);

  const columnCount = columns.length;
  const bodyFontSize =
    columnCount > 14 ? 6.5 : columnCount > 10 ? 7 : TABLE.fontSizeBody;
  const headerFontSize =
    columnCount > 14 ? 7 : columnCount > 10 ? 7.5 : TABLE.fontSizeHeader;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: PAGE.size,
      layout: PAGE.layout,
      margins: {
        top: PAGE.margin,
        bottom: PAGE.margin,
        left: PAGE.margin,
        right: PAGE.margin
      },
      bufferPages: true,
      info: {
        Title: reportName,
        Author: "Self Service Reports",
        Subject: reportCode ? `Report: ${reportCode}` : "Self Service Report Export"
      }
    });

    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    registerPdfFonts(doc);

    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const contentLeft = PAGE.margin;
    const contentRight = pageWidth - PAGE.margin;
    const contentWidth = contentRight - contentLeft;
    const contentBottom = pageHeight - PAGE.margin - PAGE.footerHeight;

    let pageNumber = 0;

    const drawPageFooter = () => {
      const footerY = pageHeight - PAGE.margin - 14;
      doc
        .strokeColor(COLORS.borderLight)
        .lineWidth(0.5)
        .moveTo(contentLeft, footerY - 8)
        .lineTo(contentRight, footerY - 8)
        .stroke();

      doc
        .font("Helvetica")
        .fontSize(7.5)
        .fillColor(COLORS.muted)
        .text("Self Service", contentLeft, footerY, {
          width: contentWidth * 0.5,
          align: "left",
          lineBreak: false
        });

      const range = doc.bufferedPageRange();
      const totalPages = range.count;
      const current = pageNumber;

      doc.text(`Page ${current} of ${totalPages}`, contentLeft, footerY, {
        width: contentWidth,
        align: "right",
        lineBreak: false
      });
    };

    const drawReportBanner = () => {
      const bannerHeight = 52;
      doc
        .rect(contentLeft, PAGE.margin, contentWidth, bannerHeight)
        .fill(COLORS.primary);

      doc
        .rect(contentLeft, PAGE.margin + bannerHeight - 4, contentWidth, 4)
        .fill(COLORS.accent);

      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor("#bee3f8")
        .text("SELF SERVICE REPORTS", contentLeft + 14, PAGE.margin + 12, {
          lineBreak: false
        });

      doc
        .font("Helvetica-Bold")
        .fontSize(18)
        .fillColor(COLORS.headerText)
        .text(reportName, contentLeft + 14, PAGE.margin + 26, {
          width: contentWidth * 0.62,
          align: "left",
          lineBreak: false
        });

      const metaX = contentLeft + contentWidth * 0.58;
      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#e2e8f0")
        .text(`Generated: ${generatedAt}`, metaX, PAGE.margin + 14, {
          width: contentWidth * 0.38,
          align: "right"
        });

      if (reportCode) {
        doc.text(`Code: ${reportCode}`, metaX, PAGE.margin + 28, {
          width: contentWidth * 0.38,
          align: "right"
        });
      }

      return PAGE.margin + bannerHeight + 12;
    };

    const drawFiltersBlock = (startY) => {
      const lines =
        filterDisplayLines.length > 0
          ? filterDisplayLines
          : Object.entries(appliedFilters)
              .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
              .map(([k, v]) => ({
                label: formatFilterLabel(k),
                value: formatFilterValue(v)
              }));

      if (!lines.length) {
        return startY;
      }

      const filterText = lines
        .map((line) => `${line.label}: ${line.value}`)
        .join("   •   ");

      doc.font("Helvetica-Bold").fontSize(8).fillColor(COLORS.metaText);
      const labelHeight = doc.heightOfString("Applied filters", {
        width: contentWidth - 24
      });

      const boxPadding = 10;
      const textHeight = doc
        .font("Helvetica")
        .fontSize(8)
        .heightOfString(filterText, { width: contentWidth - 24 });
      const boxHeight = labelHeight + textHeight + boxPadding * 2 + 4;

      doc
        .roundedRect(contentLeft, startY, contentWidth, boxHeight, 4)
        .fill(COLORS.metaBg);
      doc
        .roundedRect(contentLeft, startY, contentWidth, boxHeight, 4)
        .lineWidth(0.75)
        .strokeColor(COLORS.borderLight)
        .stroke();

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor(COLORS.primaryMid)
        .text("Applied filters", contentLeft + 12, startY + boxPadding, {
          width: contentWidth - 24
        });

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor(COLORS.metaText)
        .text(filterText, contentLeft + 12, startY + boxPadding + labelHeight + 2, {
          width: contentWidth - 24,
          lineGap: 2
        });

      return startY + boxHeight + 10;
    };

    const drawSummaryLine = (startY, totalRows) => {
      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor(COLORS.primary)
        .text(`Total records: ${totalRows}`, contentLeft, startY, {
          lineBreak: false
        });
      return startY + 18;
    };

    const drawTableHeaderRow = (y, colWidths, headerFont = TABLE.fontSizeHeader) => {
      let x = contentLeft;
      const h = TABLE.headerRowHeight;

      columns.forEach((col, i) => {
        doc.rect(x, y, colWidths[i], h).fill(COLORS.headerBg);
        doc
          .rect(x, y, colWidths[i], h)
          .lineWidth(0.5)
          .strokeColor(COLORS.primary);

        doc
          .font("Helvetica-Bold")
          .fontSize(headerFont)
          .fillColor(COLORS.headerText)
          .text(col.label, x + TABLE.cellPaddingX, y + TABLE.cellPaddingY, {
            width: colWidths[i] - TABLE.cellPaddingX * 2,
            height: h - TABLE.cellPaddingY * 2,
            align: col.serial ? "center" : "left",
            ellipsis: true,
            lineBreak: false
          });

        if (i > 0) {
          doc
            .moveTo(x, y)
            .lineTo(x, y + h)
            .lineWidth(0.35)
            .strokeColor("#4a6fa5")
            .stroke();
        }
        x += colWidths[i];
      });

      doc
        .rect(contentLeft, y, contentWidth, h)
        .lineWidth(0.75)
        .strokeColor(COLORS.primary)
        .stroke();

      return y + h;
    };

    const measureRowHeight = (
      row,
      colWidths,
      bodyFont = TABLE.fontSizeBody,
      rowIndex = 0
    ) => {
      let maxH = TABLE.headerRowHeight - 4;

      columns.forEach((col, i) => {
        const innerW = colWidths[i] - TABLE.cellPaddingX * 2;
        const text = getCellText(col, row, rowIndex);
        setBodyFont(doc, text, bodyFont);
        const h =
          doc.heightOfString(text, {
            width: innerW,
            lineGap: 1
          }) +
          TABLE.cellPaddingY * 2;
        if (h > maxH) {
          maxH = h;
        }
      });

      return Math.max(maxH, 18);
    };

    const drawDataRow = (y, row, rowIndex, colWidths, bodyFont = TABLE.fontSizeBody) => {
      const rowHeight = measureRowHeight(row, colWidths, bodyFont, rowIndex);
      const fill = rowIndex % 2 === 0 ? COLORS.rowBg : COLORS.altRow;

      let x = contentLeft;
      columns.forEach((col, i) => {
        doc.rect(x, y, colWidths[i], rowHeight).fill(fill);
        if (i > 0) {
          doc
            .moveTo(x, y)
            .lineTo(x, y + rowHeight)
            .lineWidth(0.25)
            .strokeColor(COLORS.borderLight)
            .stroke();
        }

        const innerW = colWidths[i] - TABLE.cellPaddingX * 2;
        const raw = getCellText(col, row, rowIndex);
        setBodyFont(doc, raw, bodyFont);
        const display =
          col.serial || col.key === SERIAL_COLUMN_KEY
            ? raw
            : doc.widthOfString(raw) > innerW * 3
              ? truncateToWidth(doc, raw, innerW * 2.5, bodyFont)
              : raw;

        doc
          .fillColor(COLORS.metaText)
          .text(display, x + TABLE.cellPaddingX, y + TABLE.cellPaddingY, {
            width: innerW,
            height: rowHeight - TABLE.cellPaddingY * 2,
            align: col.serial ? "center" : "left",
            lineGap: 1,
            ellipsis: true
          });

        x += colWidths[i];
      });

      doc
        .rect(contentLeft, y, contentWidth, rowHeight)
        .lineWidth(0.35)
        .strokeColor(COLORS.borderLight)
        .stroke();

      return y + rowHeight;
    };

    const startNewPage = (colWidths, repeatTableHeader) => {
      doc.addPage({
        size: PAGE.size,
        layout: PAGE.layout,
        margins: {
          top: PAGE.margin,
          bottom: PAGE.margin,
          left: PAGE.margin,
          right: PAGE.margin
        }
      });
      pageNumber += 1;

      let y = PAGE.margin;

      doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .fillColor(COLORS.primary)
        .text(reportName, contentLeft, y, {
          width: contentWidth,
          lineBreak: false
        });
      y += 16;

      if (repeatTableHeader) {
        return drawTableHeaderRow(y, colWidths, headerFontSize);
      }
      return y;
    };

    // ── First page layout ─────────────────────────────────────
    pageNumber = 1;
    let cursorY = drawReportBanner();
    cursorY = drawFiltersBlock(cursorY);
    cursorY = drawSummaryLine(cursorY, rows.length);

    if (!columns.length) {
      doc
        .font("Helvetica")
        .fontSize(11)
        .fillColor(COLORS.muted)
        .text("No data found for the selected filters.", contentLeft, cursorY + 20, {
          width: contentWidth,
          align: "center"
        });
    } else {
      const colWidths = computeColumnWidths(
        doc,
        columns,
        rows,
        contentWidth,
        bodyFontSize
      );
      cursorY = drawTableHeaderRow(cursorY, colWidths, headerFontSize);

      rows.forEach((row, index) => {
        const needed = measureRowHeight(row, colWidths, bodyFontSize, index);
        if (cursorY + needed > contentBottom) {
          cursorY = startNewPage(colWidths, true);
        }
        cursorY = drawDataRow(cursorY, row, index, colWidths, bodyFontSize);
      });
    }

    // Footers on all pages
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      pageNumber = i - range.start + 1;
      drawPageFooter();
    }

    doc.end();
  });
};
