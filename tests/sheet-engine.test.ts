import { describe, it, expect } from 'vitest';
import {
  evaluateSheetFormula,
  shiftFormulaReferences,
  generateAutoFillMap,
  normalizeRange,
  SheetCellData,
} from '../apps/web/lib/sheet-engine';

describe('Spreadsheet Formula & Auto-Fill Engine', () => {
  const sampleData: Record<string, SheetCellData> = {
    A1: { v: 'Date' },
    B1: { v: 'Views' },
    C1: { v: 'Status' },
    A2: { v: '2026-12-01' },
    B2: { v: 1000 },
    C2: { v: 'Posted' },
    A3: { v: '2026-12-02' },
    B3: { v: 2500 },
    C3: { v: 'Posted' },
    A4: { v: '2026-12-03' },
    B4: { v: 1500 },
    C4: { v: 'Pending' },
    D2: { v: '=B2*2' },
  };

  it('evaluates SUM, AVERAGE, MIN, MAX, COUNT, COUNTA across ranges', () => {
    expect(evaluateSheetFormula('=SUM(B2:B4)', sampleData)).toBe(5000);
    expect(evaluateSheetFormula('=AVERAGE(B2:B4)', sampleData)).toBeCloseTo(1666.6667, 3);
    expect(evaluateSheetFormula('=MIN(B2:B4)', sampleData)).toBe(1000);
    expect(evaluateSheetFormula('=MAX(B2:B4)', sampleData)).toBe(2500);
    expect(evaluateSheetFormula('=COUNT(B2:B4)', sampleData)).toBe(3);
    expect(evaluateSheetFormula('=COUNTA(C2:C4)', sampleData)).toBe(3);
  });

  it('evaluates COUNTIF, SUMIF, IF, DAYNAME, CONCAT, and nested formulas', () => {
    expect(evaluateSheetFormula('=COUNTIF(C2:C4, "Posted")', sampleData)).toBe(2);
    expect(evaluateSheetFormula('=SUMIF(C2:C4, "Posted", B2:B4)', sampleData)).toBe(3500);
    expect(evaluateSheetFormula('=IF(SUM(B2:B4)>=5000, "Target Hit", "Pending")', sampleData)).toBe('Target Hit');
    expect(evaluateSheetFormula('=DAYNAME(A2)', sampleData)).toBe('Tuesday');
    expect(evaluateSheetFormula('=CONCAT(C2, " - ", B2)', sampleData)).toBe('Posted - 1000');
    expect(evaluateSheetFormula('=D2+500', sampleData)).toBe(2500);
  });

  it('handles circular references and division by zero safely', () => {
    const circData: Record<string, SheetCellData> = {
      A1: { v: '=B1+1' },
      B1: { v: '=A1+1' },
      C1: { v: '=10/0' },
    };
    expect(evaluateSheetFormula('=A1', circData)).toBe('#CIRC!');
    expect(evaluateSheetFormula('=C1', circData)).toBe('#DIV/0!');
  });

  it('shifts relative references while keeping $ anchors and quoted strings intact', () => {
    expect(shiftFormulaReferences('=SUM(B2:D2) + $A$1 + $B2 + C$1', 1, 3)).toBe(
      '=SUM(C5:E5) + $A$1 + $B5 + D$1'
    );
    expect(shiftFormulaReferences('=IF(C2="B2", B2*2, 0)', 0, 2)).toBe('=IF(C4="B2", B4*2, 0)');
  });

  it('auto-fills formulas, dates, weekdays, numbered labels, and numeric series on drag down', () => {
    const data: Record<string, SheetCellData> = {
      A2: { v: '2026-12-01', align: 'center' },
      B2: { v: 'Tuesday', align: 'center' },
      C2: { v: 'Reel 1' },
      D2: { v: 10 },
      D3: { v: 20 },
      E2: { v: '=D2*2', bold: true },
    };

    // Date drag-down A2 -> A2:A4
    const dateFill = generateAutoFillMap(data, normalizeRange('A2', 'A2'), normalizeRange('A2', 'A4'), 'down', 'auto');
    expect(dateFill.A3.v).toBe('2026-12-02');
    expect(dateFill.A4.v).toBe('2026-12-03');
    expect(dateFill.A3.align).toBe('center');

    // Weekday drag-down B2 -> B2:B4
    const dayFill = generateAutoFillMap(data, normalizeRange('B2', 'B2'), normalizeRange('B2', 'B4'), 'down', 'auto');
    expect(dayFill.B3.v).toBe('Wednesday');
    expect(dayFill.B4.v).toBe('Thursday');

    // Label drag-down C2 -> C2:C4
    const labelFill = generateAutoFillMap(data, normalizeRange('C2', 'C2'), normalizeRange('C2', 'C4'), 'down', 'auto');
    expect(labelFill.C3.v).toBe('Reel 2');
    expect(labelFill.C4.v).toBe('Reel 3');

    // 2-cell numeric series drag-down D2:D3 -> D2:D5
    const numFill = generateAutoFillMap(data, normalizeRange('D2', 'D3'), normalizeRange('D2', 'D5'), 'down', 'auto');
    expect(numFill.D4.v).toBe(30);
    expect(numFill.D5.v).toBe(40);

    // Formula drag-down E2 -> E2:E4
    const formulaFill = generateAutoFillMap(data, normalizeRange('E2', 'E2'), normalizeRange('E2', 'E4'), 'down', 'auto');
    expect(formulaFill.E3.v).toBe('=D3*2');
    expect(formulaFill.E4.v).toBe('=D4*2');
    expect(formulaFill.E3.bold).toBe(true);

    // Copy mode keeps exact formula/value
    const copyFill = generateAutoFillMap(data, normalizeRange('E2', 'E2'), normalizeRange('E2', 'E3'), 'down', 'copy');
    expect(copyFill.E3.v).toBe('=D2*2');
  });
});
