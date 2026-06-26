import {
  decodeHtmlEntities,
  normalizeReportCellText
} from "../../modules/reports/utils/reportTextNormalizer.js";

describe("report text normalizer", () => {
  it("decodes numeric and named HTML entities", () => {
    expect(decodeHtmlEntities("Financial &#124;Accounting")).toBe("Financial |Accounting");
    expect(decodeHtmlEntities("Tom &amp; Jerry &quot;Show&quot;")).toBe('Tom & Jerry "Show"');
    expect(decodeHtmlEntities("Hex &#x7C; value")).toBe("Hex | value");
  });

  it("preserves plain multilingual text", () => {
    const tamilTitle = "தமிழ் நூல்";
    expect(normalizeReportCellText(tamilTitle)).toBe(tamilTitle);
  });

  it("returns empty string for nullish values", () => {
    expect(normalizeReportCellText(null)).toBe("");
    expect(normalizeReportCellText(undefined)).toBe("");
  });
});
