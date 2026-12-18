export interface SheetCellData {
  v?: string | number;
  f?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  bg?: string;
  align?: 'left' | 'center' | 'right';
  vAlign?: 'top' | 'middle' | 'bottom';
  format?: 'text' | 'currency' | 'inr' | 'percent' | 'number';
  fontSize?: number;
  wrap?: boolean;
  border?: 'none' | 'all' | 'bottom' | 'top-bottom';
}

export interface CellRange {
  startCol: number;
  startRow: number;
  endCol: number;
  endRow: number;
}

export function colLetter(idx: number): string {
  let letter = '';
  let n = idx;
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
}

export function colIndex(col: string): number {
  let index = 0;
  for (let i = 0; i < col.length; i++) {
    index = index * 26 + (col.charCodeAt(i) - 64);
  }
  return index - 1;
}

export function parseCellCoord(coord: string): { col: string; row: number } {
  const clean = coord.replace(/\$/g, '').toUpperCase().trim();
  const match = clean.match(/^([A-Z]+)(\d+)$/);
  if (!match) return { col: 'A', row: 1 };
  return { col: match[1], row: parseInt(match[2], 10) };
}

export function normalizeRange(a: string, b: string): CellRange {
  const pA = parseCellCoord(a);
  const pB = parseCellCoord(b);
  const c1 = colIndex(pA.col);
  const c2 = colIndex(pB.col);
  return {
    startCol: Math.min(c1, c2),
    endCol: Math.max(c1, c2),
    startRow: Math.min(pA.row, pB.row),
    endRow: Math.max(pA.row, pB.row),
  };
}

export function formatRangeRef(range: CellRange): string {
  const start = `${colLetter(range.startCol)}${range.startRow}`;
  const end = `${colLetter(range.endCol)}${range.endRow}`;
  return start === end ? start : `${start}:${end}`;
}

export function expandRangeCoords(a: string, b: string): string[] {
  const { startCol, endCol, startRow, endRow } = normalizeRange(a, b);
  const coords: string[] = [];
  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      coords.push(`${colLetter(c)}${r}`);
    }
  }
  return coords;
}

/**
 * Shift relative cell references in a formula by (dCol, dRow).
 * Respects $ anchoring ($A$1, $A1, A$1, A1) and leaves string literals untouched.
 */
export function shiftFormulaReferences(formula: string, dCol: number, dRow: number): string {
  if (!formula.startsWith('=')) return formula;
  let out = '';
  let i = 0;
  let inQuotes = false;

  while (i < formula.length) {
    const ch = formula[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      out += ch;
      i++;
      continue;
    }
    if (inQuotes) {
      out += ch;
      i++;
      continue;
    }

    const slice = formula.slice(i);
    const refMatch = slice.match(/^(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/);
    if (refMatch) {
      const prevChar = i > 0 ? formula[i - 1] : '';
      const isIdentifierPart = /[A-Za-z0-9_]/.test(prevChar);
      if (!isIdentifierPart) {
        const [, colAnchor, colStr, rowAnchor, rowStr] = refMatch;
        const origColIdx = colIndex(colStr.toUpperCase());
        const origRowNum = parseInt(rowStr, 10);
        const nextColIdx = colAnchor ? origColIdx : origColIdx + dCol;
        const nextRowNum = rowAnchor ? origRowNum : origRowNum + dRow;
        if (nextColIdx < 0 || nextRowNum < 1) {
          out += '#REF!';
        } else {
          out += `${colAnchor}${colLetter(nextColIdx)}${rowAnchor}${nextRowNum}`;
        }
        i += refMatch[0].length;
        continue;
      }
    }

    out += ch;
    i++;
  }

  return out;
}

// ---------------- Formula Engine ----------------

type Primitive = string | number | boolean;

class FormulaError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'string'; value: string }
  | { type: 'boolean'; value: boolean }
  | { type: 'cell'; value: string }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' }
  | { type: 'colon' };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (ch === '"') {
      let str = '';
      i++;
      while (i < expr.length) {
        if (expr[i] === '"') {
          if (expr[i + 1] === '"') {
            str += '"';
            i += 2;
          } else {
            i++;
            break;
          }
        } else {
          str += expr[i++];
        }
      }
      tokens.push({ type: 'string', value: str });
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    if (ch === ':') {
      tokens.push({ type: 'colon' });
      i++;
      continue;
    }

    // Two-char comparison operators
    const two = expr.slice(i, i + 2);
    if (two === '<>' || two === '!=' || two === '<=' || two === '>=' || two === '==') {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if ('+-*/^%&=<>'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(expr[i + 1] || ''))) {
      let numStr = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      const num = Number(numStr);
      if (isNaN(num)) throw new FormulaError('#VALUE!');
      tokens.push({ type: 'number', value: num });
      continue;
    }

    // Cell ref ($A$1, A1) or identifier (SUM, TRUE, etc.)
    const rest = expr.slice(i);
    const cellMatch = rest.match(/^\$?[A-Za-z]{1,3}\$?\d+(?![A-Za-z0-9_(])/);
    if (cellMatch) {
      tokens.push({ type: 'cell', value: cellMatch[0].replace(/\$/g, '').toUpperCase() });
      i += cellMatch[0].length;
      continue;
    }

    const identMatch = rest.match(/^[A-Za-z_][A-Za-z0-9_.]*/);
    if (identMatch) {
      const upper = identMatch[0].toUpperCase();
      if (upper === 'TRUE') tokens.push({ type: 'boolean', value: true });
      else if (upper === 'FALSE') tokens.push({ type: 'boolean', value: false });
      else tokens.push({ type: 'ident', value: upper });
      i += identMatch[0].length;
      continue;
    }

    throw new FormulaError('#ERR!');
  }

  return tokens;
}

function toNumericValue(val: Primitive): number | null {
  if (typeof val === 'number') return isNaN(val) ? null : val;
  if (typeof val === 'boolean') return val ? 1 : 0;
  const trimmed = String(val).trim();
  if (!trimmed) return null;
  // Strip currency commas/symbols when purely numeric formatting
  const cleaned = trimmed.replace(/[$,\s]/g, '').replace(/%$/, '');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  const n = Number(cleaned);
  if (isNaN(n)) return null;
  return trimmed.endsWith('%') ? n / 100 : n;
}

function toStrictNumber(val: Primitive): number {
  const n = toNumericValue(val);
  if (n === null) {
    if (typeof val === 'string' && val.trim() === '') return 0;
    throw new FormulaError('#VALUE!');
  }
  return n;
}

function parseFlexibleDate(val: Primitive): Date | null {
  const s = String(val ?? '').trim();
  if (!s) return null;
  // ISO YYYY-MM-DD
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return isNaN(d.getTime()) ? null : d;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const yr = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
    const d = new Date(yr, Number(dmy[2]) - 1, Number(dmy[1]));
    return isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(s);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function matchesCriteria(cellVal: Primitive, criteria: Primitive): boolean {
  const critStr = String(criteria ?? '').trim();
  const cellStr = String(cellVal ?? '').trim();

  // Operator prefix: >=, <=, <>, !=, >, <, =
  const opMatch = critStr.match(/^(>=|<=|<>|!=|>|<|=)(.*)$/);
  if (opMatch) {
    const [, op, rawTarget] = opMatch;
    const target = rawTarget.trim();
    const nCell = toNumericValue(cellVal);
    const nTarget = toNumericValue(target);
    if (nCell !== null && nTarget !== null) {
      if (op === '>') return nCell > nTarget;
      if (op === '>=') return nCell >= nTarget;
      if (op === '<') return nCell < nTarget;
      if (op === '<=') return nCell <= nTarget;
      if (op === '=') return nCell === nTarget;
      if (op === '<>' || op === '!=') return nCell !== nTarget;
    }
    const cmp = cellStr.toLowerCase().localeCompare(target.toLowerCase());
    if (op === '=') return cmp === 0;
    if (op === '<>' || op === '!=') return cmp !== 0;
    if (op === '>') return cmp > 0;
    if (op === '>=') return cmp >= 0;
    if (op === '<') return cmp < 0;
    if (op === '<=') return cmp <= 0;
  }

  // Wildcard * or ?
  if (critStr.includes('*') || critStr.includes('?')) {
    const escaped = critStr
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    return new RegExp(`^${escaped}$`, 'i').test(cellStr);
  }

  const nCell = toNumericValue(cellVal);
  const nCrit = toNumericValue(criteria);
  if (nCell !== null && nCrit !== null) return nCell === nCrit;

  return cellStr.toLowerCase() === critStr.toLowerCase();
}

export function evaluateSheetFormula(
  expr: string,
  data: Record<string, SheetCellData>,
  visited = new Set<string>()
): string | number {
  if (!expr || !expr.startsWith('=')) return expr;
  const body = expr.slice(1).trim();
  if (!body) return '';

  const getCellPrimitive = (coord: string): Primitive => {
    const key = coord.replace(/\$/g, '').toUpperCase();
    if (visited.has(key)) throw new FormulaError('#CIRC!');
    const cell = data[key];
    if (!cell || cell.v === undefined || cell.v === null) return '';
    if (typeof cell.v === 'string' && cell.v.startsWith('=')) {
      const nextVisited = new Set(visited);
      nextVisited.add(key);
      const res = evaluateSheetFormula(cell.v, data, nextVisited);
      if (typeof res === 'string' && res.startsWith('#')) throw new FormulaError(res);
      return res;
    }
    return cell.v;
  };

  try {
    const tokens = tokenize(body);
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    type ArgItem = { kind: 'range'; coords: string[] } | { kind: 'scalar'; value: Primitive };

    const flattenArgsToPrimitives = (args: ArgItem[]): Primitive[] => {
      const out: Primitive[] = [];
      for (const arg of args) {
        if (arg.kind === 'range') {
          for (const c of arg.coords) out.push(getCellPrimitive(c));
        } else {
          out.push(arg.value);
        }
      }
      return out;
    };

    const parseFunctionArg = (): ArgItem => {
      const t0 = tokens[pos];
      const t1 = tokens[pos + 1];
      const t2 = tokens[pos + 2];
      const t3 = tokens[pos + 3];
      if (
        t0?.type === 'cell' &&
        t1?.type === 'colon' &&
        t2?.type === 'cell' &&
        (!t3 || t3.type === 'comma' || t3.type === 'rparen')
      ) {
        pos += 3;
        return { kind: 'range', coords: expandRangeCoords(t0.value, t2.value) };
      }
      return { kind: 'scalar', value: parseComparison() };
    };

    const callFunction = (name: string, args: ArgItem[]): Primitive => {
      const fn = name.toUpperCase();

      if (fn === 'SUM') {
        let sum = 0;
        for (const item of flattenArgsToPrimitives(args)) {
          const n = toNumericValue(item);
          if (n !== null) sum += n;
        }
        return sum;
      }

      if (fn === 'AVERAGE' || fn === 'AVG') {
        let sum = 0;
        let count = 0;
        for (const item of flattenArgsToPrimitives(args)) {
          if (item === '') continue;
          const n = toNumericValue(item);
          if (n !== null) {
            sum += n;
            count++;
          }
        }
        if (count === 0) throw new FormulaError('#DIV/0!');
        return Number((sum / count).toFixed(4));
      }

      if (fn === 'MIN') {
        const nums = flattenArgsToPrimitives(args)
          .map(toNumericValue)
          .filter((n): n is number => n !== null);
        return nums.length ? Math.min(...nums) : 0;
      }

      if (fn === 'MAX') {
        const nums = flattenArgsToPrimitives(args)
          .map(toNumericValue)
          .filter((n): n is number => n !== null);
        return nums.length ? Math.max(...nums) : 0;
      }

      if (fn === 'COUNT') {
        let count = 0;
        for (const item of flattenArgsToPrimitives(args)) {
          if (item !== '' && toNumericValue(item) !== null) count++;
        }
        return count;
      }

      if (fn === 'COUNTA') {
        let count = 0;
        for (const item of flattenArgsToPrimitives(args)) {
          if (String(item).trim() !== '') count++;
        }
        return count;
      }

      if (fn === 'COUNTIF') {
        if (args.length < 2) throw new FormulaError('#ERR!');
        const rangeVals =
          args[0].kind === 'range'
            ? args[0].coords.map((c) => getCellPrimitive(c))
            : [args[0].value];
        const crit = args[1].kind === 'scalar' ? args[1].value : '';
        return rangeVals.filter((v) => matchesCriteria(v, crit)).length;
      }

      if (fn === 'SUMIF') {
        if (args.length < 2) throw new FormulaError('#ERR!');
        const critCoords = args[0].kind === 'range' ? args[0].coords : null;
        const critVals = critCoords ? critCoords.map((c) => getCellPrimitive(c)) : [args[0].kind === 'scalar' ? args[0].value : ''];
        const crit = args[1].kind === 'scalar' ? args[1].value : '';
        const sumCoords = args[2]?.kind === 'range' ? args[2].coords : critCoords;
        const sumVals = sumCoords ? sumCoords.map((c) => getCellPrimitive(c)) : critVals;
        let total = 0;
        for (let idx = 0; idx < critVals.length; idx++) {
          if (matchesCriteria(critVals[idx], crit)) {
            const n = toNumericValue(sumVals[idx] ?? '');
            if (n !== null) total += n;
          }
        }
        return total;
      }

      if (fn === 'AVERAGEIF') {
        if (args.length < 2) throw new FormulaError('#ERR!');
        const critCoords = args[0].kind === 'range' ? args[0].coords : null;
        const critVals = critCoords ? critCoords.map((c) => getCellPrimitive(c)) : [args[0].kind === 'scalar' ? args[0].value : ''];
        const crit = args[1].kind === 'scalar' ? args[1].value : '';
        const sumCoords = args[2]?.kind === 'range' ? args[2].coords : critCoords;
        const sumVals = sumCoords ? sumCoords.map((c) => getCellPrimitive(c)) : critVals;
        let total = 0;
        let count = 0;
        for (let idx = 0; idx < critVals.length; idx++) {
          if (matchesCriteria(critVals[idx], crit)) {
            const n = toNumericValue(sumVals[idx] ?? '');
            if (n !== null) {
              total += n;
              count++;
            }
          }
        }
        if (count === 0) throw new FormulaError('#DIV/0!');
        return Number((total / count).toFixed(4));
      }

      if (fn === 'IF') {
        const cond = args[0]?.kind === 'scalar' ? args[0].value : false;
        const truthy =
          typeof cond === 'boolean'
            ? cond
            : typeof cond === 'number'
            ? cond !== 0
            : String(cond).trim().toLowerCase() === 'true';
        if (truthy) return args[1]?.kind === 'scalar' ? args[1].value : true;
        return args[2]?.kind === 'scalar' ? args[2].value : false;
      }

      if (fn === 'AND') {
        return flattenArgsToPrimitives(args).every((v) =>
          typeof v === 'boolean' ? v : typeof v === 'number' ? v !== 0 : String(v).toLowerCase() === 'true'
        );
      }

      if (fn === 'OR') {
        return flattenArgsToPrimitives(args).some((v) =>
          typeof v === 'boolean' ? v : typeof v === 'number' ? v !== 0 : String(v).toLowerCase() === 'true'
        );
      }

      if (fn === 'NOT') {
        const v = args[0]?.kind === 'scalar' ? args[0].value : false;
        return !(typeof v === 'boolean' ? v : typeof v === 'number' ? v !== 0 : String(v).toLowerCase() === 'true');
      }

      if (fn === 'ROUND' || fn === 'ROUNDUP' || fn === 'ROUNDDOWN') {
        const num = toStrictNumber(args[0]?.kind === 'scalar' ? args[0].value : 0);
        const digits = args[1]?.kind === 'scalar' ? toStrictNumber(args[1].value) : 0;
        const factor = Math.pow(10, digits);
        if (fn === 'ROUND') return Math.round(num * factor) / factor;
        if (fn === 'ROUNDUP') return (num >= 0 ? Math.ceil(num * factor) : Math.floor(num * factor)) / factor;
        return (num >= 0 ? Math.floor(num * factor) : Math.ceil(num * factor)) / factor;
      }

      if (fn === 'ABS') {
        return Math.abs(toStrictNumber(args[0]?.kind === 'scalar' ? args[0].value : 0));
      }

      if (fn === 'CONCAT' || fn === 'CONCATENATE') {
        return flattenArgsToPrimitives(args).map((v) => String(v ?? '')).join('');
      }

      if (fn === 'UPPER') {
        return String(args[0]?.kind === 'scalar' ? args[0].value : '').toUpperCase();
      }
      if (fn === 'LOWER') {
        return String(args[0]?.kind === 'scalar' ? args[0].value : '').toLowerCase();
      }
      if (fn === 'PROPER') {
        return String(args[0]?.kind === 'scalar' ? args[0].value : '').replace(/\b\w/g, (c) => c.toUpperCase());
      }
      if (fn === 'TRIM') {
        return String(args[0]?.kind === 'scalar' ? args[0].value : '').trim();
      }
      if (fn === 'LEN') {
        return String(args[0]?.kind === 'scalar' ? args[0].value : '').length;
      }
      if (fn === 'LEFT') {
        const s = String(args[0]?.kind === 'scalar' ? args[0].value : '');
        const n = args[1]?.kind === 'scalar' ? toStrictNumber(args[1].value) : 1;
        return s.slice(0, Math.max(0, n));
      }
      if (fn === 'RIGHT') {
        const s = String(args[0]?.kind === 'scalar' ? args[0].value : '');
        const n = args[1]?.kind === 'scalar' ? toStrictNumber(args[1].value) : 1;
        return n <= 0 ? '' : s.slice(-n);
      }

      if (fn === 'TODAY') {
        return new Date().toISOString().slice(0, 10);
      }
      if (fn === 'NOW') {
        return new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
      }
      if (fn === 'DAY' || fn === 'MONTH' || fn === 'YEAR' || fn === 'DAYNAME') {
        const d = parseFlexibleDate(args[0]?.kind === 'scalar' ? args[0].value : '');
        if (!d) throw new FormulaError('#VALUE!');
        if (fn === 'DAY') return d.getDate();
        if (fn === 'MONTH') return d.getMonth() + 1;
        if (fn === 'YEAR') return d.getFullYear();
        return new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(d);
      }
      if (fn === 'TEXT') {
        const val = args[0]?.kind === 'scalar' ? args[0].value : '';
        const fmt = String(args[1]?.kind === 'scalar' ? args[1].value : '').toLowerCase();
        const d = parseFlexibleDate(val);
        if (d) {
          if (fmt === 'dddd') return new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(d);
          if (fmt === 'ddd') return new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(d);
          if (fmt === 'mmmm') return new Intl.DateTimeFormat('en-US', { month: 'long' }).format(d);
          if (fmt === 'mmm') return new Intl.DateTimeFormat('en-US', { month: 'short' }).format(d);
          if (fmt.includes('dd') && fmt.includes('mm')) {
            const dd = String(d.getDate()).padStart(2, '0');
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const yyyy = d.getFullYear();
            return `${dd}/${mm}/${yyyy}`;
          }
        }
        const n = toNumericValue(val);
        if (n !== null && fmt.includes('.')) {
          const dec = (fmt.split('.')[1] || '').replace(/[^0#]/g, '').length;
          return n.toFixed(dec);
        }
        return String(val);
      }

      throw new FormulaError('#NAME?');
    };

    const parseComparison = (): Primitive => {
      let left = parseConcat();
      while (peek()?.type === 'op' && ['=', '==', '<>', '!=', '<', '<=', '>', '>='].includes((peek() as any).value)) {
        const op = (consume() as any).value;
        const right = parseConcat();
        const nL = toNumericValue(left);
        const nR = toNumericValue(right);
        const bothNum = nL !== null && nR !== null;
        const cmp = bothNum
          ? nL - nR
          : String(left).toLowerCase().localeCompare(String(right).toLowerCase());
        if (op === '=' || op === '==') left = cmp === 0;
        else if (op === '<>' || op === '!=') left = cmp !== 0;
        else if (op === '<') left = cmp < 0;
        else if (op === '<=') left = cmp <= 0;
        else if (op === '>') left = cmp > 0;
        else if (op === '>=') left = cmp >= 0;
      }
      return left;
    };

    const parseConcat = (): Primitive => {
      let left = parseAddSub();
      while (peek()?.type === 'op' && (peek() as any).value === '&') {
        consume();
        const right = parseAddSub();
        left = `${left}${right}`;
      }
      return left;
    };

    const parseAddSub = (): Primitive => {
      let left = parseMulDiv();
      while (peek()?.type === 'op' && ((peek() as any).value === '+' || (peek() as any).value === '-')) {
        const op = (consume() as any).value;
        const right = parseMulDiv();
        const l = toStrictNumber(left);
        const r = toStrictNumber(right);
        left = op === '+' ? l + r : l - r;
      }
      return left;
    };

    const parseMulDiv = (): Primitive => {
      let left = parsePower();
      while (peek()?.type === 'op' && ['*', '/', '%'].includes((peek() as any).value)) {
        const op = (consume() as any).value;
        const right = parsePower();
        const l = toStrictNumber(left);
        const r = toStrictNumber(right);
        if (op === '*') left = l * r;
        else if (op === '/') {
          if (r === 0) throw new FormulaError('#DIV/0!');
          left = l / r;
        } else {
          if (r === 0) throw new FormulaError('#DIV/0!');
          left = l % r;
        }
      }
      return left;
    };

    const parsePower = (): Primitive => {
      let left = parseUnary();
      if (peek()?.type === 'op' && (peek() as any).value === '^') {
        consume();
        const right = parsePower();
        left = Math.pow(toStrictNumber(left), toStrictNumber(right));
      }
      return left;
    };

    const parseUnary = (): Primitive => {
      if (peek()?.type === 'op' && ((peek() as any).value === '-' || (peek() as any).value === '+')) {
        const op = (consume() as any).value;
        const val = parseUnary();
        const n = toStrictNumber(val);
        return op === '-' ? -n : n;
      }
      return parsePrimary();
    };

    const parsePrimary = (): Primitive => {
      const tok = peek();
      if (!tok) throw new FormulaError('#ERR!');

      if (tok.type === 'number' || tok.type === 'string' || tok.type === 'boolean') {
        consume();
        return tok.value;
      }

      if (tok.type === 'cell') {
        consume();
        return getCellPrimitive(tok.value);
      }

      if (tok.type === 'ident') {
        consume();
        if (peek()?.type === 'lparen') {
          consume();
          const args: ArgItem[] = [];
          if (peek()?.type !== 'rparen') {
            args.push(parseFunctionArg());
            while (peek()?.type === 'comma') {
              consume();
              args.push(parseFunctionArg());
            }
          }
          if (peek()?.type !== 'rparen') throw new FormulaError('#ERR!');
          consume();
          return callFunction(tok.value, args);
        }
        throw new FormulaError('#NAME?');
      }

      if (tok.type === 'lparen') {
        consume();
        const val = parseComparison();
        if (peek()?.type !== 'rparen') throw new FormulaError('#ERR!');
        consume();
        return val;
      }

      throw new FormulaError('#ERR!');
    };

    const result = parseComparison();
    if (pos < tokens.length) throw new FormulaError('#ERR!');

    if (typeof result === 'boolean') return result ? 'TRUE' : 'FALSE';
    if (typeof result === 'number') {
      if (!isFinite(result)) return '#DIV/0!';
      return Number.isInteger(result) ? result : Number(result.toFixed(4));
    }
    return result;
  } catch (err) {
    if (err instanceof FormulaError) return err.code;
    return '#ERR!';
  }
}

// ---------------- Drag-Down / Auto-Fill Engine ----------------

const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function addDaysPreservingFormat(raw: string, deltaDays: number): string | null {
  const s = raw.trim();
  // YYYY-MM-DD
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const d = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]) + deltaDays));
    return d.toISOString().slice(0, 10);
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})([/-])(\d{1,2})\2(\d{4})$/);
  if (dmy) {
    const sep = dmy[2];
    const d = new Date(Date.UTC(Number(dmy[4]), Number(dmy[3]) - 1, Number(dmy[1]) + deltaDays));
    const dd = String(d.getUTCDate()).padStart(dmy[1].length, '0');
    const mm = String(d.getUTCMonth() + 1).padStart(dmy[3].length, '0');
    return `${dd}${sep}${mm}${sep}${d.getUTCFullYear()}`;
  }
  // "15 Dec" or "15 Dec 2026" or "Dec 15"
  const dayMonth = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})(?:\s+(\d{4}))?$/);
  if (dayMonth) {
    const mIdx = [...MONTHS_SHORT, ...MONTHS_LONG].findIndex(
      (m) => m.toLowerCase() === dayMonth[2].toLowerCase()
    );
    if (mIdx !== -1) {
      const month = mIdx % 12;
      const year = dayMonth[3] ? Number(dayMonth[3]) : new Date().getFullYear();
      const d = new Date(Date.UTC(year, month, Number(dayMonth[1]) + deltaDays));
      const useLong = dayMonth[2].length > 3;
      const monthName = (useLong ? MONTHS_LONG : MONTHS_SHORT)[d.getUTCMonth()];
      const outDay = dayMonth[1].length === 2 ? String(d.getUTCDate()).padStart(2, '0') : String(d.getUTCDate());
      return dayMonth[3] ? `${outDay} ${monthName} ${d.getUTCFullYear()}` : `${outDay} ${monthName}`;
    }
  }
  return null;
}

function stepSingleValue(raw: string | number, step: number, mode: 'auto' | 'copy' | 'series'): string | number {
  if (mode === 'copy') return raw;
  const s = String(raw);
  const trimmed = s.trim();
  if (!trimmed) return '';

  // 1. Weekday names
  const wlIdx = WEEKDAYS_LONG.findIndex((d) => d.toLowerCase() === trimmed.toLowerCase());
  if (wlIdx !== -1) {
    return WEEKDAYS_LONG[(((wlIdx + step) % 7) + 7) % 7];
  }
  const wsIdx = WEEKDAYS_SHORT.findIndex((d) => d.toLowerCase() === trimmed.toLowerCase());
  if (wsIdx !== -1) {
    return WEEKDAYS_SHORT[(((wsIdx + step) % 7) + 7) % 7];
  }

  // 2. Month names
  const mlIdx = MONTHS_LONG.findIndex((m) => m.toLowerCase() === trimmed.toLowerCase());
  if (mlIdx !== -1) {
    return MONTHS_LONG[(((mlIdx + step) % 12) + 12) % 12];
  }
  const msIdx = MONTHS_SHORT.findIndex((m) => m.toLowerCase() === trimmed.toLowerCase());
  if (msIdx !== -1) {
    return MONTHS_SHORT[(((msIdx + step) % 12) + 12) % 12];
  }

  // 3. Date formats
  const nextDate = addDaysPreservingFormat(trimmed, step);
  if (nextDate !== null) return nextDate;

  // 4. Pure number
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    if (mode === 'series') {
      const n = Number(trimmed) + step;
      return Number.isInteger(n) ? n : Number(n.toFixed(4));
    }
    return typeof raw === 'number' ? raw : trimmed;
  }

  // 5. Text with trailing integer (e.g., "Post 1", "Reel #02")
  const trailMatch = trimmed.match(/^(.*?)(\d+)$/);
  if (trailMatch && trailMatch[1].trim().length > 0) {
    const prefix = trailMatch[1];
    const numStr = trailMatch[2];
    const nextNum = Math.max(0, parseInt(numStr, 10) + step);
    const padded = String(nextNum).padStart(numStr.length, '0');
    return `${prefix}${padded}`;
  }

  return raw;
}

export type FillDirection = 'down' | 'up' | 'right' | 'left';
export type FillMode = 'auto' | 'copy' | 'series' | 'format';

export function generateAutoFillMap(
  data: Record<string, SheetCellData>,
  sourceRange: CellRange,
  targetRange: CellRange,
  direction: FillDirection,
  mode: FillMode = 'auto'
): Record<string, SheetCellData> {
  const updates: Record<string, SheetCellData> = {};
  const srcRows = sourceRange.endRow - sourceRange.startRow + 1;
  const srcCols = sourceRange.endCol - sourceRange.startCol + 1;

  if (direction === 'down' || direction === 'up') {
    for (let c = targetRange.startCol; c <= targetRange.endCol; c++) {
      const srcCol = sourceRange.startCol + ((c - sourceRange.startCol) % srcCols);
      const colL = colLetter(c);
      const srcColL = colLetter(srcCol);

      // Detect linear numeric series across source rows in this column
      const srcNums: number[] = [];
      let allNumeric = srcRows >= 2;
      for (let sr = sourceRange.startRow; sr <= sourceRange.endRow; sr++) {
        const cell = data[`${srcColL}${sr}`];
        const raw = cell?.v;
        if (raw === undefined || raw === null || typeof raw === 'string' && raw.startsWith('=')) {
          allNumeric = false;
          break;
        }
        const trimmed = String(raw).trim();
        if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
          allNumeric = false;
          break;
        }
        srcNums.push(Number(trimmed));
      }
      const numericStep = allNumeric ? srcNums[srcNums.length - 1] - srcNums[srcNums.length - 2] : null;

      const rowStart: number = direction === 'down' ? sourceRange.endRow + 1 : sourceRange.startRow - 1;
      const rowEnd: number = direction === 'down' ? targetRange.endRow : targetRange.startRow;
      const stepDir: number = direction === 'down' ? 1 : -1;

      for (let r: number = rowStart; direction === 'down' ? r <= rowEnd : r >= rowEnd; r += stepDir) {
        const distanceFromEdge = direction === 'down' ? r - sourceRange.endRow : sourceRange.startRow - r;
        const srcRowOffset =
          direction === 'down'
            ? (distanceFromEdge - 1) % srcRows
            : srcRows - 1 - ((distanceFromEdge - 1) % srcRows);
        const srcRow = sourceRange.startRow + srcRowOffset;
        const srcCell = data[`${srcColL}${srcRow}`] || {};
        const targetKey = `${colL}${r}`;
        const dRow = r - srcRow;

        const nextCell: SheetCellData = { ...srcCell };
        if (mode === 'format') {
          nextCell.v = data[targetKey]?.v;
        } else if (srcCell.v !== undefined && srcCell.v !== null && String(srcCell.v) !== '') {
          const rawStr = String(srcCell.v);
          if (rawStr.startsWith('=')) {
            nextCell.v = mode === 'copy' ? rawStr : shiftFormulaReferences(rawStr, 0, dRow);
          } else if (mode !== 'copy' && numericStep !== null) {
            const baseIdx = direction === 'down' ? srcNums.length - 1 : 0;
            const stepsFromBase = direction === 'down' ? distanceFromEdge : -distanceFromEdge;
            const computed = srcNums[baseIdx] + stepsFromBase * numericStep;
            nextCell.v = Number.isInteger(computed) ? computed : Number(computed.toFixed(4));
          } else {
            const cycleCount = Math.floor((distanceFromEdge - 1) / srcRows) + 1;
            const signedStep = direction === 'down' ? cycleCount : -cycleCount;
            nextCell.v = stepSingleValue(srcCell.v, signedStep, mode);
          }
        }
        updates[targetKey] = nextCell;
      }
    }
  } else {
    // Horizontal fill (right / left)
    for (let r = targetRange.startRow; r <= targetRange.endRow; r++) {
      const srcRow = sourceRange.startRow + ((r - sourceRange.startRow) % srcRows);
      const srcNums: number[] = [];
      let allNumeric = srcCols >= 2;
      for (let sc = sourceRange.startCol; sc <= sourceRange.endCol; sc++) {
        const cell = data[`${colLetter(sc)}${srcRow}`];
        const raw = cell?.v;
        if (raw === undefined || raw === null || (typeof raw === 'string' && raw.startsWith('='))) {
          allNumeric = false;
          break;
        }
        const trimmed = String(raw).trim();
        if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
          allNumeric = false;
          break;
        }
        srcNums.push(Number(trimmed));
      }
      const numericStep = allNumeric ? srcNums[srcNums.length - 1] - srcNums[srcNums.length - 2] : null;

      const colStart: number = direction === 'right' ? sourceRange.endCol + 1 : sourceRange.startCol - 1;
      const colEnd: number = direction === 'right' ? targetRange.endCol : targetRange.startCol;
      const stepDir: number = direction === 'right' ? 1 : -1;

      for (let c: number = colStart; direction === 'right' ? c <= colEnd : c >= colEnd; c += stepDir) {
        const distanceFromEdge = direction === 'right' ? c - sourceRange.endCol : sourceRange.startCol - c;
        const srcColOffset =
          direction === 'right'
            ? (distanceFromEdge - 1) % srcCols
            : srcCols - 1 - ((distanceFromEdge - 1) % srcCols);
        const srcCol = sourceRange.startCol + srcColOffset;
        const srcCell = data[`${colLetter(srcCol)}${srcRow}`] || {};
        const targetKey = `${colLetter(c)}${r}`;
        const dCol = c - srcCol;

        const nextCell: SheetCellData = { ...srcCell };
        if (mode === 'format') {
          nextCell.v = data[targetKey]?.v;
        } else if (srcCell.v !== undefined && srcCell.v !== null && String(srcCell.v) !== '') {
          const rawStr = String(srcCell.v);
          if (rawStr.startsWith('=')) {
            nextCell.v = mode === 'copy' ? rawStr : shiftFormulaReferences(rawStr, dCol, 0);
          } else if (mode !== 'copy' && numericStep !== null) {
            const baseIdx = direction === 'right' ? srcNums.length - 1 : 0;
            const stepsFromBase = direction === 'right' ? distanceFromEdge : -distanceFromBase(distanceFromEdge);
            const computed = srcNums[baseIdx] + stepsFromBase * numericStep;
            nextCell.v = Number.isInteger(computed) ? computed : Number(computed.toFixed(4));
          } else {
            const cycleCount = Math.floor((distanceFromEdge - 1) / srcCols) + 1;
            const signedStep = direction === 'right' ? cycleCount : -cycleCount;
            nextCell.v = stepSingleValue(srcCell.v, signedStep, mode);
          }
        }
        updates[targetKey] = nextCell;
      }
    }
  }

  return updates;
}

function distanceFromBase(n: number): number {
  return n;
}

export const FORMULA_CATALOG: Array<{
  name: string;
  syntax: string;
  desc: string;
  template: string;
}> = [
  { name: 'SUM', syntax: '=SUM(A2:A10)', desc: 'Adds all numbers in a range or list', template: '=SUM(' },
  { name: 'AVERAGE', syntax: '=AVERAGE(A2:A10)', desc: 'Calculates the arithmetic mean', template: '=AVERAGE(' },
  { name: 'COUNT', syntax: '=COUNT(A2:A10)', desc: 'Counts cells containing numbers', template: '=COUNT(' },
  { name: 'COUNTA', syntax: '=COUNTA(D2:D30)', desc: 'Counts all non-empty cells', template: '=COUNTA(' },
  { name: 'COUNTIF', syntax: '=COUNTIF(K2:K30, "Posted")', desc: 'Counts cells matching a status or condition', template: '=COUNTIF(' },
  { name: 'SUMIF', syntax: '=SUMIF(C2:C30, "Reel", D2:D30)', desc: 'Sums values matching a condition', template: '=SUMIF(' },
  { name: 'MIN', syntax: '=MIN(A2:A10)', desc: 'Returns the smallest number', template: '=MIN(' },
  { name: 'MAX', syntax: '=MAX(A2:A10)', desc: 'Returns the largest number', template: '=MAX(' },
  { name: 'IF', syntax: '=IF(K2="Posted", "Complete", "Pending")', desc: 'Returns one value if true, another if false', template: '=IF(' },
  { name: 'CONCAT', syntax: '=CONCAT(A2, " - ", D2)', desc: 'Joins text from multiple cells', template: '=CONCAT(' },
  { name: 'DAYNAME', syntax: '=DAYNAME(A2)', desc: 'Gets the weekday name from a date', template: '=DAYNAME(' },
  { name: 'TODAY', syntax: '=TODAY()', desc: 'Inserts today’s date (YYYY-MM-DD)', template: '=TODAY()' },
  { name: 'ROUND', syntax: '=ROUND(A2, 2)', desc: 'Rounds a number to specified decimals', template: '=ROUND(' },
];
