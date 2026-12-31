'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  FileSpreadsheet,
  Save,
  Download,
  Upload,
  Plus,
  Trash2,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  DollarSign,
  Percent,
  Search,
  Check,
  ChevronDown,
  ChevronUp,
  X,
  Palette,
  Columns,
  Rows,
  Sparkles,
  HelpCircle,
  Copy,
  RotateCcw,
  Maximize2,
  Minimize2,
  Lock,
  Unlock,
  ListFilter,
  SlidersHorizontal,
  ExternalLink,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Pencil,
  CopyPlus,
  Snowflake,
  ClipboardPaste,
  WrapText,
  Eraser,
  ArrowDownToLine,
  Settings2,
  Grid3x3,
  BarChart2,
  Scissors,
  ArrowLeft,
  ArrowRight,
  FolderInput,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useTheme } from './ThemeProvider';
import { toast } from 'sonner';
import {
  SheetCellData,
  CellRange,
  FillDirection,
  FillMode,
  colLetter,
  colIndex,
  parseCellCoord,
  normalizeRange,
  formatRangeRef,
  shiftFormulaReferences,
  evaluateSheetFormula,
  generateAutoFillMap,
  FORMULA_CATALOG,
} from '@/lib/sheet-engine';

type BadgeColor =
  | 'emerald'
  | 'amber'
  | 'sky'
  | 'violet'
  | 'rose'
  | 'indigo'
  | 'orange'
  | 'teal'
  | 'pink'
  | 'slate';

interface DropdownOption {
  label: string;
  color?: BadgeColor;
}

interface ColumnDropdownConfig {
  options: DropdownOption[];
  allowCustom?: boolean;
}

type CellFormat = SheetCellData & {
  format?: 'text' | 'currency' | 'inr' | 'percent' | 'number';
};

interface SheetTab {
  id: string;
  name: string;
  color?: string;
  rowCount: number;
  colCount: number;
  colWidths: Record<string, number>;
  rowHeights?: Record<string, number>;
  colDropdowns?: Record<string, ColumnDropdownConfig>;
  colWrap?: Record<string, boolean>;
  frozenHeader?: boolean;
  frozenFirstCol?: boolean;
  stripedRows?: boolean;
  showGridlines?: boolean;
  wrapAll?: boolean;
  rowDensity?: 'compact' | 'standard' | 'comfortable';
  defaultFontSize?: number;
  data: Record<string, CellFormat>;
  isLocked?: boolean;
}

interface WorkbookData {
  seedVersion?: number;
  activeTab: string;
  tabs: SheetTab[];
  isLocked?: boolean;
}

const BADGE_STYLE_MAP: Record<BadgeColor, { light: string; dark: string; dot: string }> = {
  emerald: {
    light: 'bg-emerald-500/15 text-emerald-800 border-emerald-500/30',
    dark: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
    dot: '#10b981',
  },
  amber: {
    light: 'bg-amber-500/15 text-amber-800 border-amber-500/30',
    dark: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
    dot: '#f59e0b',
  },
  sky: {
    light: 'bg-sky-500/15 text-sky-800 border-sky-500/30',
    dark: 'bg-sky-500/20 text-sky-300 border-sky-500/35',
    dot: '#0ea5e9',
  },
  violet: {
    light: 'bg-violet-500/15 text-violet-800 border-violet-500/30',
    dark: 'bg-violet-500/20 text-violet-300 border-violet-500/35',
    dot: '#8b5cf6',
  },
  rose: {
    light: 'bg-rose-500/15 text-rose-800 border-rose-500/30',
    dark: 'bg-rose-500/20 text-rose-300 border-rose-500/35',
    dot: '#f43f5e',
  },
  indigo: {
    light: 'bg-indigo-500/15 text-indigo-800 border-indigo-500/30',
    dark: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/35',
    dot: '#6366f1',
  },
  orange: {
    light: 'bg-orange-500/15 text-orange-800 border-orange-500/30',
    dark: 'bg-orange-500/20 text-orange-300 border-orange-500/35',
    dot: '#f97316',
  },
  teal: {
    light: 'bg-teal-500/15 text-teal-800 border-teal-500/30',
    dark: 'bg-teal-500/20 text-teal-300 border-teal-500/35',
    dot: '#14b8a6',
  },
  pink: {
    light: 'bg-pink-500/15 text-pink-800 border-pink-500/30',
    dark: 'bg-pink-500/20 text-pink-300 border-pink-500/35',
    dot: '#ec4899',
  },
  slate: {
    light: 'bg-stone-500/10 text-stone-600 border-stone-400/25',
    dark: 'bg-zinc-500/15 text-zinc-400 border-zinc-600/35',
    dot: '#64748b',
  },
};

const BADGE_COLORS: BadgeColor[] = [
  'emerald',
  'sky',
  'violet',
  'amber',
  'indigo',
  'rose',
  'orange',
  'teal',
  'pink',
  'slate',
];

const TAB_ACCENT_COLORS = [
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#ef4444',
  '#06b6d4',
  '#14b8a6',
  '#f97316',
  '#64748b',
];

const DROPDOWN_PRESETS: Record<string, { name: string; options: DropdownOption[] }> = {
  production: {
    name: 'Production Status',
    options: [
      { label: 'Done', color: 'emerald' },
      { label: 'Pending', color: 'amber' },
      { label: 'In progress', color: 'indigo' },
      { label: 'Approved', color: 'teal' },
      { label: 'Discart', color: 'rose' },
      { label: '-----', color: 'slate' },
    ],
  },
  posting: {
    name: 'Posting / Schedule Status',
    options: [
      { label: 'Posted', color: 'emerald' },
      { label: 'Scheduled', color: 'sky' },
      { label: 'Pending', color: 'amber' },
      { label: 'In Review', color: 'violet' },
      { label: '-------', color: 'slate' },
    ],
  },
  format: {
    name: 'Content Format',
    options: [
      { label: 'Reel', color: 'violet' },
      { label: 'Carousel', color: 'sky' },
      { label: 'Trial Reel', color: 'pink' },
      { label: 'Static Creative', color: 'orange' },
      { label: 'Statics', color: 'orange' },
      { label: 'Story', color: 'teal' },
      { label: 'None', color: 'slate' },
    ],
  },
  platform: {
    name: 'Social Platform',
    options: [
      { label: 'Instagram', color: 'pink' },
      { label: 'Facebook', color: 'sky' },
      { label: 'YouTube', color: 'rose' },
      { label: 'LinkedIn', color: 'indigo' },
      { label: 'TikTok', color: 'teal' },
      { label: 'Google Business', color: 'amber' },
    ],
  },
};

const QUICK_ADD_COLUMNS: Array<{
  title: string;
  width: number;
  wrap?: boolean;
  align?: 'left' | 'center' | 'right';
  dropdown?: ColumnDropdownConfig;
}> = [
  { title: 'Platform', width: 130, align: 'center', dropdown: { options: DROPDOWN_PRESETS.platform.options, allowCustom: true } },
  { title: 'Content Pillar', width: 150, align: 'left' },
  { title: 'Caption', width: 280, wrap: true, align: 'left' },
  { title: 'Hashtags', width: 220, wrap: true, align: 'left' },
  { title: 'Strategist / Owner', width: 150, align: 'center' },
  { title: 'Approval Status', width: 140, align: 'center', dropdown: { options: DROPDOWN_PRESETS.production.options, allowCustom: true } },
  { title: 'Post Link', width: 190, align: 'left' },
  { title: 'Reach / Views', width: 120, align: 'right' },
];

const TEMPLATES: Record<string, { title: string; desc: string; tabs: SheetTab[] }> = {
  schedule: {
    title: 'Client Posting Schedule',
    desc: 'Brand content calendar with Format, Shoot, Edit, and Posted dropdowns',
    tabs: [
      {
        id: 'tab_1',
        name: 'Posting Schedule',
        color: '#10b981',
        rowCount: 45,
        colCount: 14,
        frozenHeader: true,
        colWidths: {
          A: 112, B: 108, C: 132, D: 260, E: 270, F: 230,
          G: 118, H: 132, I: 132, J: 118, K: 124, L: 220,
        },
        colWrap: { D: true, E: true, L: true },
        colDropdowns: {
          C: { options: DROPDOWN_PRESETS.format.options, allowCustom: true },
          G: { options: DROPDOWN_PRESETS.production.options, allowCustom: true },
          H: { options: DROPDOWN_PRESETS.production.options, allowCustom: true },
          I: { options: DROPDOWN_PRESETS.production.options, allowCustom: true },
          J: { options: DROPDOWN_PRESETS.production.options, allowCustom: true },
          K: { options: DROPDOWN_PRESETS.posting.options, allowCustom: true },
        },
        data: {
          A1: { v: 'Date', bold: true, bg: '#f1f5f9', align: 'center' },
          B1: { v: 'Day', bold: true, bg: '#f1f5f9', align: 'center' },
          C1: { v: 'Format', bold: true, bg: '#f1f5f9', align: 'center' },
          D1: { v: 'Content Title', bold: true, bg: '#f1f5f9' },
          E1: { v: 'Scripts / Creative Direction', bold: true, bg: '#f1f5f9' },
          F1: { v: 'Reference', bold: true, bg: '#f1f5f9' },
          G1: { v: 'Shoot', bold: true, bg: '#f1f5f9', align: 'center' },
          H1: { v: 'Clips uploaded', bold: true, bg: '#f1f5f9', align: 'center' },
          I1: { v: 'Carousel Edit', bold: true, bg: '#f1f5f9', align: 'center' },
          J1: { v: 'Edit', bold: true, bg: '#f1f5f9', align: 'center' },
          K1: { v: 'Scheduled', bold: true, bg: '#f1f5f9', align: 'center' },
          L1: { v: 'Notes', bold: true, bg: '#f1f5f9' },
        },
      },
    ],
  },
  finance: {
    title: 'Agency Expenses & Invoices',
    desc: 'Keep track of software, creator payouts, and invoices',
    tabs: [
      {
        id: 'tab_1',
        name: 'Invoices & Expenses',
        color: '#8b5cf6',
        rowCount: 45,
        colCount: 12,
        frozenHeader: true,
        colWidths: { A: 110, B: 220, C: 150, D: 130, E: 130, F: 130, G: 220 },
        colDropdowns: {
          F: {
            options: [
              { label: 'Paid', color: 'emerald' },
              { label: 'Pending', color: 'amber' },
              { label: 'Overdue', color: 'rose' },
            ],
            allowCustom: true,
          },
        },
        data: {
          A1: { v: 'Inv #', bold: true, bg: '#f1f5f9', align: 'center' },
          B1: { v: 'Vendor / Description', bold: true, bg: '#f1f5f9' },
          C1: { v: 'Category', bold: true, bg: '#f1f5f9' },
          D1: { v: 'Amount ($)', bold: true, bg: '#f1f5f9', align: 'right' },
          E1: { v: 'Due Date', bold: true, bg: '#f1f5f9', align: 'center' },
          F1: { v: 'Status', bold: true, bg: '#f1f5f9', align: 'center' },
          G1: { v: 'Receipt Link', bold: true, bg: '#f1f5f9' },
        },
      },
    ],
  },
  blank: {
    title: 'Blank Spreadsheet',
    desc: 'Start fresh with an empty grid and customize your columns & dropdowns',
    tabs: [
      {
        id: 'tab_1',
        name: 'Sheet 1',
        color: '#10b981',
        rowCount: 45,
        colCount: 14,
        frozenHeader: true,
        colWidths: {},
        colDropdowns: {},
        data: {},
      },
    ],
  },
};

const COLOR_PALETTE = [
  '#000000', '#434343', '#666666', '#999999', '#b7b7b7', '#cccccc', '#d9d9d9', '#efefef', '#f3f3f3', '#ffffff',
  '#980000', '#ff0000', '#ff9900', '#ffff00', '#00ff00', '#00ffff', '#4a86e8', '#0000ff', '#9900ff', '#ff00ff',
  '#e6b8af', '#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#c9daf8', '#cfe2f3', '#d9d2e9', '#ead1dc',
  '#dd7e6b', '#ea9999', '#f9cb9c', '#ffe599', '#b6d7a8', '#a2c4c9', '#a4c2f4', '#9fc5e8', '#b4a7d6', '#d5a6bd',
  '#cc4125', '#e06666', '#f6b26b', '#ffd966', '#93c47d', '#76a5af', '#6d9eeb', '#6fa8dc', '#8e7cc3', '#c27ba0',
];

const PASTEL_BG_PALETTE = [
  { name: 'None', color: 'transparent' },
  { name: 'Soft Gray', color: '#f1f5f9' },
  { name: 'Soft Green', color: '#dcfce7' },
  { name: 'Soft Amber', color: '#fef3c7' },
  { name: 'Soft Blue', color: '#e0f2fe' },
  { name: 'Soft Purple', color: '#ede9fe' },
  { name: 'Soft Rose', color: '#ffe4e6' },
  { name: 'Soft Teal', color: '#ccfbf1' },
];

const THEME_COLOR_MAP: Record<
  string,
  { lightBg: string; lightText: string; darkBg: string; darkText: string }
> = {
  '#fef3c7': { lightBg: '#fef3c7', lightText: '#92400e', darkBg: 'rgba(245, 158, 11, 0.22)', darkText: '#fbbf24' },
  '#fff2cc': { lightBg: '#fff2cc', lightText: '#92400e', darkBg: 'rgba(245, 158, 11, 0.22)', darkText: '#fbbf24' },
  '#ffe599': { lightBg: '#ffe599', lightText: '#92400e', darkBg: 'rgba(245, 158, 11, 0.25)', darkText: '#fbbf24' },
  '#f9cb9c': { lightBg: '#f9cb9c', lightText: '#9a3412', darkBg: 'rgba(249, 115, 22, 0.22)', darkText: '#fdba74' },
  '#dcfce7': { lightBg: '#dcfce7', lightText: '#166534', darkBg: 'rgba(16, 185, 129, 0.22)', darkText: '#34d399' },
  '#d9ead3': { lightBg: '#d9ead3', lightText: '#166534', darkBg: 'rgba(16, 185, 129, 0.22)', darkText: '#34d399' },
  '#b6d7a8': { lightBg: '#b6d7a8', lightText: '#166534', darkBg: 'rgba(16, 185, 129, 0.25)', darkText: '#34d399' },
  '#ede9fe': { lightBg: '#ede9fe', lightText: '#5b21b6', darkBg: 'rgba(168, 85, 247, 0.22)', darkText: '#c084fc' },
  '#d9d2e9': { lightBg: '#d9d2e9', lightText: '#5b21b6', darkBg: 'rgba(168, 85, 247, 0.22)', darkText: '#c084fc' },
  '#b4a7d6': { lightBg: '#b4a7d6', lightText: '#5b21b6', darkBg: 'rgba(168, 85, 247, 0.25)', darkText: '#c084fc' },
  '#e0f2fe': { lightBg: '#e0f2fe', lightText: '#075985', darkBg: 'rgba(0, 180, 255, 0.20)', darkText: '#38bdf8' },
  '#cfe2f3': { lightBg: '#cfe2f3', lightText: '#075985', darkBg: 'rgba(0, 180, 255, 0.20)', darkText: '#38bdf8' },
  '#c9daf8': { lightBg: '#c9daf8', lightText: '#1e40af', darkBg: 'rgba(59, 130, 246, 0.22)', darkText: '#60a5fa' },
  '#d0e0e3': { lightBg: '#d0e0e3', lightText: '#155e75', darkBg: 'rgba(6, 182, 212, 0.20)', darkText: '#22d3ee' },
  '#ffe4e6': { lightBg: '#ffe4e6', lightText: '#9f1239', darkBg: 'rgba(225, 29, 72, 0.22)', darkText: '#fb7185' },
  '#f4cccc': { lightBg: '#f4cccc', lightText: '#991b1b', darkBg: 'rgba(239, 68, 68, 0.22)', darkText: '#f87171' },
  '#ea9999': { lightBg: '#ea9999', lightText: '#991b1b', darkBg: 'rgba(239, 68, 68, 0.25)', darkText: '#f87171' },
  '#ead1dc': { lightBg: '#ead1dc', lightText: '#831843', darkBg: 'rgba(236, 72, 153, 0.22)', darkText: '#f472b6' },
  '#ccfbf1': { lightBg: '#ccfbf1', lightText: '#115e59', darkBg: 'rgba(20, 184, 166, 0.22)', darkText: '#2dd4bf' },
  '#f1f5f9': { lightBg: '#f1f5f9', lightText: '#09090b', darkBg: '#1c2029', darkText: '#f4f4f5' },
  '#f8fafc': { lightBg: '#f8fafc', lightText: '#09090b', darkBg: '#1c2029', darkText: '#f4f4f5' },
  '#ffffff': { lightBg: '#ffffff', lightText: '#09090b', darkBg: '#1c2029', darkText: '#f4f4f5' },
  '#f3f3f3': { lightBg: '#f3f3f3', lightText: '#09090b', darkBg: '#1c2029', darkText: '#f4f4f5' },
  '#efefef': { lightBg: '#efefef', lightText: '#09090b', darkBg: '#1c2029', darkText: '#f4f4f5' },
};

function inferBadgeColor(val: string, colConfig?: ColumnDropdownConfig): BadgeColor | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (colConfig) {
    const found = colConfig.options.find((o) => o.label.toLowerCase() === trimmed.toLowerCase());
    if (found) return found.color || 'slate';
  }
  const lower = trimmed.toLowerCase();
  if (lower === 'done' || lower === 'posted') return 'emerald';
  if (lower === 'approved' || lower === 'paid') return 'teal';
  if (lower === 'pending') return 'amber';
  if (lower === 'in progress' || lower === 'scheduled') return 'sky';
  if (lower === 'in review') return 'violet';
  if (lower === 'discart' || lower === 'discard' || lower === 'cancelled' || lower === 'overdue') return 'rose';
  if (lower === 'reel') return 'violet';
  if (lower === 'carousel') return 'sky';
  if (lower === 'trial reel' || lower === 'trail reek' || lower === 'trail reel') return 'pink';
  if (lower === 'static creative' || lower === 'statics') return 'orange';
  if (lower === 'story') return 'teal';
  if (/^-{2,}$/.test(trimmed) || trimmed === '—' || lower === 'none') return 'slate';
  return null;
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;
  const text = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }
  return rows;
}

interface ClipboardRange {
  startCol: number;
  startRow: number;
  rows: number;
  cols: number;
  cells: Array<Array<CellFormat | undefined>>;
  isCut?: boolean;
  sourceRange?: CellRange;
}

export function SpreadsheetView() {
  const { isDark } = useTheme();
  const [docId] = useState<string>('sheet_master');
  const [title, setTitle] = useState<string>('Social Media Calendar');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'dirty'>('saved');
  const [loadingSheet, setLoadingSheet] = useState(true);
  const [workbook, setWorkbook] = useState<WorkbookData>({
    activeTab: 'tab_1',
    tabs: TEMPLATES.schedule.tabs,
  });

  // Selection, Range, Drag-Fill, Editing, Clipboard & History
  const [selectionAnchor, setSelectionAnchor] = useState<string>('A2');
  const [selectionFocus, setSelectionFocus] = useState<string>('A2');
  const selectedCell = selectionAnchor;
  const setSelectedCell = useCallback((coord: string) => {
    setSelectionAnchor(coord);
    setSelectionFocus(coord);
  }, []);

  const selectionRange = useMemo(
    () => normalizeRange(selectionAnchor, selectionFocus),
    [selectionAnchor, selectionFocus]
  );

  const [isSelectingRange, setIsSelectingRange] = useState(false);
  const [fillDrag, setFillDrag] = useState<{
    sourceRange: CellRange;
    targetRange: CellRange;
    direction: FillDirection;
  } | null>(null);
  const [lastAutoFill, setLastAutoFill] = useState<{
    sourceRange: CellRange;
    targetRange: CellRange;
    direction: FillDirection;
    mode: FillMode;
    beforeData: Record<string, CellFormat>;
  } | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editSource, setEditSource] = useState<'cell' | 'formula' | null>(null);
  const [editValue, setEditValue] = useState('');
  const [formulaValue, setFormulaValue] = useState('');
  const [copiedRange, setCopiedRange] = useState<ClipboardRange | null>(null);
  const [history, setHistory] = useState<WorkbookData[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Filters, Search & Small Laptop Compact Toggles
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'posted' | 'done' | 'pending' | 'in_progress'>('all');
  const [hideEmptyRows, setHideEmptyRows] = useState(false);
  const [showKpiBar, setShowKpiBar] = useState(true);

  // Popovers & Modals
  const [showFileMenu, setShowFileMenu] = useState(false);
  const [fileMenuAnchor, setFileMenuAnchor] = useState<{ top: number; left: number } | null>(null);
  const [showFxMenu, setShowFxMenu] = useState(false);
  const [fxMenuAnchor, setFxMenuAnchor] = useState<{ top: number; left: number } | null>(null);
  const [showColorPicker, setShowColorPicker] = useState<'text' | 'bg' | null>(null);
  const [colorPickerAnchor, setColorPickerAnchor] = useState<{ top: number; left: number } | null>(null);
  const [showCustomizeSheet, setShowCustomizeSheet] = useState(false);

  // Cell Dropdown Picker State
  const [cellPicker, setCellPicker] = useState<{
    cellKey: string;
    col: string;
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const [cellPickerCustom, setCellPickerCustom] = useState('');

  // Customize Dropdown Modal State
  const [dropdownEditorCol, setDropdownEditorCol] = useState<string | null>(null);
  const [newOptionLabel, setNewOptionLabel] = useState('');
  const [newOptionColor, setNewOptionColor] = useState<BadgeColor>('emerald');

  // Column Header Menu & Rename Column
  const [colMenu, setColMenu] = useState<{ col: string; top: number; left: number } | null>(null);
  const [renamingCol, setRenamingCol] = useState<string | null>(null);
  const [renameColValue, setRenameColValue] = useState('');

  // Right-click Context Menu
  const [contextMenu, setContextMenu] = useState<{
    cellKey: string;
    col: string;
    row: number;
    top: number;
    left: number;
  } | null>(null);

  // Tab Menu / Rename Tab
  const [tabMenu, setTabMenu] = useState<{ tabId: string; top: number; left: number } | null>(null);
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);
  const [renameTabValue, setRenameTabValue] = useState('');

  // Add Record Modal
  const [showAddRecord, setShowAddRecord] = useState(false);
  const [newRecordValues, setNewRecordValues] = useState<Record<string, string>>({});

  // Column & Row Resize State
  const [resizingCol, setResizingCol] = useState<string | null>(null);
  const [resizeStartX, setResizeStartX] = useState(0);
  const [resizeStartWidth, setResizeStartWidth] = useState(100);
  const [resizingRow, setResizingRow] = useState<number | null>(null);
  const [resizeStartY, setResizeStartY] = useState(0);
  const [resizeStartHeight, setResizeStartHeight] = useState(30);
  const [exportingXlsx, setExportingXlsx] = useState(false);

  const gridContainerRef = useRef<HTMLDivElement>(null);
  const cellInputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const formulaInputRef = useRef<HTMLInputElement>(null);
  const tabsScrollRef = useRef<HTMLDivElement>(null);
  const formulaInsertRangeRef = useRef<{ anchor: string; active: boolean }>({ anchor: '', active: false });

  // Close floating popovers on resize
  useEffect(() => {
    const closePopovers = () => {
      setShowColorPicker(null);
      setColorPickerAnchor(null);
      setShowFileMenu(false);
      setShowFxMenu(false);
      setCellPicker(null);
      setColMenu(null);
      setContextMenu(null);
      setTabMenu(null);
    };
    window.addEventListener('resize', closePopovers);
    return () => window.removeEventListener('resize', closePopovers);
  }, []);

  useEffect(() => {
    if (!showColorPicker) return;
    const handleClose = () => {
      setShowColorPicker(null);
      setColorPickerAnchor(null);
    };
    const timer = setTimeout(() => window.addEventListener('scroll', handleClose, true), 120);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', handleClose, true);
    };
  }, [showColorPicker]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCellPicker(null);
        setColMenu(null);
        setContextMenu(null);
        setTabMenu(null);
        setShowColorPicker(null);
        setShowFileMenu(false);
        setShowFxMenu(false);
        setLastAutoFill(null);
        if (showCustomizeSheet) {
          setShowCustomizeSheet(false);
          return;
        }
        if (dropdownEditorCol) {
          setDropdownEditorCol(null);
          return;
        }
        if (showAddRecord) {
          setShowAddRecord(false);
          return;
        }
        if (renamingCol) {
          setRenamingCol(null);
          return;
        }
        if (isFullscreen && !isEditing) {
          setIsFullscreen(false);
        }
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isFullscreen, isEditing, dropdownEditorCol, showAddRecord, renamingCol, showCustomizeSheet]);

  // Load workbook from backend API
  useEffect(() => {
    let mounted = true;
    setLoadingSheet(true);
    api<any>('/sheets/sheet_master')
      .then((res) => {
        if (!mounted || !res) return;
        if (res.title) setTitle(res.title);
        if (res.data && Array.isArray(res.data.tabs) && res.data.tabs.length > 0) {
          setWorkbook(res.data);
          setHistory([res.data]);
          setHistoryIdx(0);
        }
      })
      .catch(() => {
        setHistory([workbook]);
        setHistoryIdx(0);
      })
      .finally(() => {
        if (mounted) setLoadingSheet(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const currentTab = useMemo(() => {
    return workbook.tabs.find((t) => t.id === workbook.activeTab) || workbook.tabs[0] || TEMPLATES.schedule.tabs[0];
  }, [workbook]);

  const pushState = useCallback(
    (newWorkbook: WorkbookData) => {
      setWorkbook(newWorkbook);
      setSaveStatus('dirty');
      setHistory((prev) => [...prev.slice(0, historyIdx + 1), newWorkbook]);
      setHistoryIdx((prev) => prev + 1);
    },
    [historyIdx]
  );

  const handleUndo = useCallback(() => {
    if (historyIdx > 0) {
      const prev = history[historyIdx - 1];
      setHistoryIdx(historyIdx - 1);
      setWorkbook(prev);
      setSaveStatus('dirty');
      setLastAutoFill(null);
    }
  }, [historyIdx, history]);

  const handleRedo = useCallback(() => {
    if (historyIdx < history.length - 1) {
      const next = history[historyIdx + 1];
      setHistoryIdx(historyIdx + 1);
      setWorkbook(next);
      setSaveStatus('dirty');
      setLastAutoFill(null);
    }
  }, [historyIdx, history]);

  const handleSave = useCallback(
    async (wbToSave = workbook, docTitle = title, silent = false) => {
      setSaveStatus('saving');
      try {
        await api('/sheets/' + docId, {
          method: 'PUT',
          body: JSON.stringify({
            title: docTitle,
            data: wbToSave,
          }),
        });
        setSaveStatus('saved');
        if (!silent) toast.success('Spreadsheet saved to Agency OS');
      } catch {
        setSaveStatus('dirty');
        toast.error('Failed to save changes — check your connection and try again.');
      }
    },
    [docId, workbook, title]
  );

  useEffect(() => {
    if (saveStatus !== 'dirty') return;
    const timer = setTimeout(() => {
      handleSave(workbook, title, true);
    }, 2000);
    return () => clearTimeout(timer);
  }, [saveStatus, handleSave, workbook, title]);

  // Formula evaluation wrapper
  const evaluateFormula = useCallback(
    (expr: string): string | number => {
      return evaluateSheetFormula(expr, currentTab.data);
    },
    [currentTab.data]
  );

  const getCellDisplay = useCallback(
    (cell?: CellFormat): string => {
      if (!cell || cell.v === undefined || cell.v === null) return '';
      const raw = String(cell.v);
      if (raw.startsWith('=')) {
        const evaluated = evaluateFormula(raw);
        if (typeof evaluated === 'string' && evaluated.startsWith('#')) return evaluated;
        const num = Number(evaluated);
        if (!isNaN(num) && String(evaluated).trim() !== '') {
          if (cell.format === 'currency') return `$${num.toLocaleString()}`;
          if (cell.format === 'inr') return `₹${num.toLocaleString('en-IN')}`;
          if (cell.format === 'percent') return `${(num * 100).toFixed(1).replace(/\.0$/, '')}%`;
          if (cell.format === 'number') return num.toLocaleString();
        }
        return String(evaluated);
      }
      if (cell.format === 'currency') {
        const n = Number(raw.replace(/[^0-9.-]+/g, ''));
        return raw.trim() && !isNaN(n) ? `$${n.toLocaleString()}` : raw;
      }
      if (cell.format === 'inr') {
        const n = Number(raw.replace(/[^0-9.-]+/g, ''));
        return raw.trim() && !isNaN(n) ? `₹${n.toLocaleString('en-IN')}` : raw;
      }
      if (cell.format === 'percent') {
        const n = Number(raw.replace(/[^0-9.-]+/g, ''));
        return raw.trim() && !isNaN(n) ? `${n}%` : raw;
      }
      if (cell.format === 'number') {
        const n = Number(raw.replace(/[^0-9.-]+/g, ''));
        return raw.trim() && !isNaN(n) ? n.toLocaleString() : raw;
      }
      return raw;
    },
    [evaluateFormula]
  );

  const isCellWrapped = useCallback(
    (col: string, cell?: CellFormat): boolean => {
      if (cell?.wrap !== undefined) return cell.wrap;
      if (currentTab.wrapAll) return true;
      return Boolean(currentTab.colWrap?.[col]);
    },
    [currentTab.wrapAll, currentTab.colWrap]
  );

  const resolveCellStyles = useCallback(
    (cell: CellFormat | undefined, isMatch: boolean, isHeaderRow: boolean, rowNum: number) => {
      let bg = cell?.bg;
      let color = cell?.color;

      const normBg = (bg || '').toLowerCase();
      if (normBg && THEME_COLOR_MAP[normBg]) {
        const mapped = THEME_COLOR_MAP[normBg];
        if (isDark) {
          bg = mapped.darkBg;
          color = mapped.darkText;
        } else {
          bg = mapped.lightBg;
          color = mapped.lightText;
        }
      } else if (bg && bg !== 'transparent') {
        const clean = bg.replace('#', '');
        if (clean.length === 6) {
          const r = parseInt(clean.substring(0, 2), 16);
          const g = parseInt(clean.substring(2, 4), 16);
          const b = parseInt(clean.substring(4, 6), 16);
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (isDark && lum > 130 && (!color || color === '#ffffff' || color === '#f4f4f5')) {
            color = '#09090b';
          } else if (!isDark && lum < 100 && (!color || color === '#000000' || color === '#09090b')) {
            color = '#ffffff';
          }
        }
      }

      if (isHeaderRow && !bg) {
        bg = isDark ? '#1a1f29' : '#f1f5f9';
        color = isDark ? '#f4f4f5' : '#0f172a';
      } else if (!isHeaderRow && !bg && currentTab.stripedRows && rowNum % 2 === 1) {
        bg = isDark ? 'rgba(255,255,255,0.025)' : 'rgba(15,23,42,0.025)';
      }

      if (isMatch) {
        bg = isDark ? '#713f12' : '#fef08a';
        color = isDark ? '#fef08a' : '#854d0e';
      }

      const borderStyle: React.CSSProperties = {};
      if (cell?.border === 'all') {
        borderStyle.boxShadow = isDark ? 'inset 0 0 0 1px #71717a' : 'inset 0 0 0 1px #52525b';
      } else if (cell?.border === 'bottom') {
        borderStyle.borderBottom = isDark ? '2px solid #a1a1aa' : '2px solid #3f3f46';
      } else if (cell?.border === 'top-bottom') {
        borderStyle.borderTop = isDark ? '1px solid #a1a1aa' : '1px solid #3f3f46';
        borderStyle.borderBottom = isDark ? '2px solid #a1a1aa' : '2px solid #3f3f46';
      }

      const fontSize = cell?.fontSize || currentTab.defaultFontSize;

      return {
        backgroundColor: bg || undefined,
        color: color || undefined,
        fontWeight: cell?.bold || isHeaderRow ? '700' : undefined,
        fontStyle: cell?.italic ? 'italic' : undefined,
        textDecoration:
          [cell?.underline ? 'underline' : '', cell?.strike ? 'line-through' : '']
            .filter(Boolean)
            .join(' ') || undefined,
        textAlign: cell?.align || 'left',
        verticalAlign: cell?.vAlign || (cell?.wrap ? 'top' : 'middle'),
        fontSize: fontSize ? `${fontSize}px` : undefined,
        ...borderStyle,
      } as React.CSSProperties;
    },
    [isDark, currentTab.stripedRows, currentTab.defaultFontSize]
  );

  // Sync formula bar when selection changes (only when not actively editing)
  useEffect(() => {
    if (isEditing) return;
    const cell = currentTab.data[selectedCell];
    const val = cell?.v !== undefined ? String(cell.v) : '';
    setFormulaValue(val);
    setEditValue(val);
  }, [selectedCell, currentTab.data, isEditing]);

  // Update a single cell or an entire selected range
  const updateCellsBatch = useCallback(
    (updatesMap: Record<string, Partial<CellFormat> | null>) => {
      if (currentTab.isLocked) {
        toast.error('Sheet is locked', {
          description: 'Unlock this sheet tab from the top toolbar to make changes.',
        });
        return;
      }
      const newTabs = workbook.tabs.map((tab) => {
        if (tab.id !== currentTab.id) return tab;
        const nextData = { ...tab.data };
        Object.entries(updatesMap).forEach(([key, upd]) => {
          if (upd === null) {
            delete nextData[key];
          } else {
            nextData[key] = { ...(nextData[key] || {}), ...upd };
          }
        });
        return { ...tab, data: nextData };
      });
      pushState({ ...workbook, tabs: newTabs });
    },
    [workbook, currentTab.id, currentTab.isLocked, pushState]
  );

  const updateCell = useCallback(
    (cellKey: string, updates: Partial<CellFormat>) => {
      updateCellsBatch({ [cellKey]: updates });
    },
    [updateCellsBatch]
  );

  const updateSelectedRangeFormat = useCallback(
    (updates: Partial<CellFormat>) => {
      const batch: Record<string, Partial<CellFormat>> = {};
      for (let r = selectionRange.startRow; r <= selectionRange.endRow; r++) {
        for (let c = selectionRange.startCol; c <= selectionRange.endCol; c++) {
          batch[`${colLetter(c)}${r}`] = updates;
        }
      }
      updateCellsBatch(batch);
    },
    [selectionRange, updateCellsBatch]
  );

  const updateTabSettings = useCallback(
    (updates: Partial<SheetTab>) => {
      const newTabs = workbook.tabs.map((t) => (t.id === currentTab.id ? { ...t, ...updates } : t));
      pushState({ ...workbook, tabs: newTabs });
    },
    [workbook, currentTab.id, pushState]
  );

  const commitEdit = useCallback(
    (val: string) => {
      setIsEditing(false);
      setEditSource(null);
      formulaInsertRangeRef.current.active = false;
      if (currentTab.isLocked) return;
      const existing = currentTab.data[selectedCell]?.v;
      const prevStr = existing !== undefined && existing !== null ? String(existing) : '';
      if (val !== prevStr) {
        updateCell(selectedCell, { v: val });
      }
    },
    [selectedCell, updateCell, currentTab.isLocked, currentTab.data]
  );

  const isFormulaMode = useMemo(() => {
    if (!isEditing) return false;
    const activeText = editSource === 'formula' ? formulaValue : editValue;
    return activeText.startsWith('=');
  }, [isEditing, editSource, formulaValue, editValue]);

  const insertRefIntoActiveFormula = useCallback(
    (refText: string, replaceLastRef = false) => {
      const cur = editSource === 'formula' ? formulaValue : editValue;
      let next = cur;
      if (replaceLastRef) {
        next = cur.replace(/([A-Z]+\d+(?::[A-Z]+\d+)?)$/, refText);
      } else {
        const needsOp = cur.length > 1 && /[A-Z0-9)]$/i.test(cur);
        next = needsOp ? `${cur},${refText}` : `${cur}${refText}`;
      }
      setEditValue(next);
      setFormulaValue(next);
    },
    [editSource, formulaValue, editValue]
  );

  // Live sheet analytics (Row 2+)
  const tabStats = useMemo(() => {
    let totalContent = 0;
    let posted = 0;
    let done = 0;
    let pending = 0;
    let inProgress = 0;

    for (let r = 2; r <= currentTab.rowCount; r++) {
      const rowVals: string[] = [];
      let hasAny = false;
      for (let c = 0; c < currentTab.colCount; c++) {
        const val = String(currentTab.data[`${colLetter(c)}${r}`]?.v || '').trim();
        if (val) hasAny = true;
        rowVals.push(val.toLowerCase());
      }
      if (!hasAny) continue;

      const joined = rowVals.join(' ');
      const meaningfulContent = rowVals.slice(2).some((v) => v && !/^[-—]+$/.test(v) && v !== 'none');
      if (!meaningfulContent) continue;

      totalContent++;
      if (rowVals.includes('posted')) {
        posted++;
      } else if (rowVals.includes('in progress')) {
        inProgress++;
      } else if (rowVals.includes('pending')) {
        pending++;
      } else if (rowVals.includes('done') || rowVals.includes('approved')) {
        done++;
      } else if (joined.includes('pending')) {
        pending++;
      }
    }

    const completedPct = totalContent > 0 ? Math.round(((posted + done) / totalContent) * 100) : 0;
    return { totalContent, posted, done, pending, inProgress, completedPct };
  }, [currentTab]);

  // Selection live aggregation (Count, Sum, Avg for multi-cell selection)
  const selectionSummary = useMemo(() => {
    const totalCells =
      (selectionRange.endRow - selectionRange.startRow + 1) *
      (selectionRange.endCol - selectionRange.startCol + 1);
    if (totalCells <= 1) return null;
    let nonEmpty = 0;
    let numCount = 0;
    let sum = 0;
    for (let r = selectionRange.startRow; r <= selectionRange.endRow; r++) {
      for (let c = selectionRange.startCol; c <= selectionRange.endCol; c++) {
        const disp = getCellDisplay(currentTab.data[`${colLetter(c)}${r}`]).trim();
        if (!disp) continue;
        nonEmpty++;
        const cleaned = disp.replace(/[$,₹,\s]/g, '').replace(/%$/, '');
        if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
          const n = Number(cleaned);
          if (!isNaN(n)) {
            sum += n;
            numCount++;
          }
        }
      }
    }
    return {
      totalCells,
      nonEmpty,
      numCount,
      sum: Number(sum.toFixed(2)),
      avg: numCount > 0 ? Number((sum / numCount).toFixed(2)) : null,
    };
  }, [selectionRange, currentTab.data, getCellDisplay]);

  // Visible row indices (with Search + Status Filter + Hide Empty)
  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rows: number[] = [];

    for (let r = 1; r <= currentTab.rowCount; r++) {
      if (r === 1) {
        rows.push(1);
        continue;
      }

      const rowVals: string[] = [];
      let hasContent = false;
      for (let c = 0; c < currentTab.colCount; c++) {
        const key = `${colLetter(c)}${r}`;
        const disp = getCellDisplay(currentTab.data[key]).trim();
        if (disp) hasContent = true;
        rowVals.push(disp.toLowerCase());
      }

      if (hideEmptyRows && !hasContent) continue;

      if (statusFilter !== 'all') {
        if (!hasContent) continue;
        if (statusFilter === 'posted' && !rowVals.includes('posted')) continue;
        if (statusFilter === 'done' && !rowVals.includes('done') && !rowVals.includes('approved')) continue;
        if (statusFilter === 'pending' && !rowVals.some((v) => v.includes('pending'))) continue;
        if (statusFilter === 'in_progress' && !rowVals.includes('in progress')) continue;
      }

      if (q) {
        const matches = rowVals.some((v) => v.includes(q));
        if (!matches) continue;
      }

      rows.push(r);
    }

    return rows;
  }, [currentTab, searchQuery, statusFilter, hideEmptyRows, getCellDisplay]);

  // Column headers map
  const columnHeaders = useMemo(() => {
    const cols: Array<{ col: string; label: string }> = [];
    for (let c = 0; c < currentTab.colCount; c++) {
      const col = colLetter(c);
      const headerVal = String(currentTab.data[`${col}1`]?.v || '').trim();
      cols.push({ col, label: headerVal || `Column ${col}` });
    }
    return cols;
  }, [currentTab]);

  // Drag-Down / Fill Handle mouse lifecycle
  useEffect(() => {
    if (!isSelectingRange && !fillDrag) return;
    const handleMouseUp = () => {
      if (isSelectingRange) {
        setIsSelectingRange(false);
        formulaInsertRangeRef.current.active = false;
      }
      if (fillDrag) {
        if (currentTab.isLocked) {
          toast.error('Sheet is locked');
          setFillDrag(null);
          return;
        }
        const beforeData = JSON.parse(JSON.stringify(currentTab.data));
        const updates = generateAutoFillMap(
          currentTab.data,
          fillDrag.sourceRange,
          fillDrag.targetRange,
          fillDrag.direction,
          'auto'
        );
        if (Object.keys(updates).length > 0) {
          const newTabs = workbook.tabs.map((tab) =>
            tab.id === currentTab.id ? { ...tab, data: { ...tab.data, ...updates } } : tab
          );
          pushState({ ...workbook, tabs: newTabs });
          setSelectionAnchor(`${colLetter(fillDrag.targetRange.startCol)}${fillDrag.targetRange.startRow}`);
          setSelectionFocus(`${colLetter(fillDrag.targetRange.endCol)}${fillDrag.targetRange.endRow}`);
          setLastAutoFill({
            sourceRange: fillDrag.sourceRange,
            targetRange: fillDrag.targetRange,
            direction: fillDrag.direction,
            mode: 'auto',
            beforeData,
          });
        }
        setFillDrag(null);
      }
    };
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, [isSelectingRange, fillDrag, currentTab, workbook, pushState]);

  const handleReapplyAutoFillMode = (mode: FillMode) => {
    if (!lastAutoFill || currentTab.isLocked) return;
    const updates = generateAutoFillMap(
      lastAutoFill.beforeData,
      lastAutoFill.sourceRange,
      lastAutoFill.targetRange,
      lastAutoFill.direction,
      mode
    );
    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id
        ? { ...tab, data: { ...lastAutoFill.beforeData, ...updates } }
        : tab
    );
    pushState({ ...workbook, tabs: newTabs });
    setLastAutoFill({ ...lastAutoFill, mode });
  };

  // Double-click fill handle: auto-fill down to adjacent column's last populated row
  const handleFillHandleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    const checkCols = [selectionRange.startCol - 1, selectionRange.endCol + 1].filter(
      (c) => c >= 0 && c < currentTab.colCount
    );
    let maxTargetRow = selectionRange.endRow;
    for (const adjCol of checkCols) {
      const adjLetter = colLetter(adjCol);
      for (let r = selectionRange.endRow + 1; r <= currentTab.rowCount; r++) {
        const val = currentTab.data[`${adjLetter}${r}`]?.v;
        if (val !== undefined && String(val).trim() !== '') {
          maxTargetRow = Math.max(maxTargetRow, r);
        } else if (r > selectionRange.endRow + 1) {
          break;
        }
      }
      if (maxTargetRow > selectionRange.endRow) break;
    }
    if (maxTargetRow <= selectionRange.endRow) {
      toast.info('Drag the corner handle down across the cells you want to fill.');
      return;
    }
    const targetRange: CellRange = { ...selectionRange, endRow: maxTargetRow };
    const beforeData = JSON.parse(JSON.stringify(currentTab.data));
    const updates = generateAutoFillMap(currentTab.data, selectionRange, targetRange, 'down', 'auto');
    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id ? { ...tab, data: { ...tab.data, ...updates } } : tab
    );
    pushState({ ...workbook, tabs: newTabs });
    setSelectionFocus(`${colLetter(targetRange.endCol)}${targetRange.endRow}`);
    setLastAutoFill({ sourceRange: selectionRange, targetRange, direction: 'down', mode: 'auto', beforeData });
    toast.success(`Filled down to row ${maxTargetRow}`);
  };

  // Fill Down (Ctrl+D or Ribbon)
  const handleFillDown = useCallback(() => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    if (selectionRange.startRow === selectionRange.endRow) {
      // Single row selected: copy from row above if row > 2
      if (selectionRange.startRow <= 2) {
        toast.info('Select multiple rows or drag the bottom-right corner handle to fill down.');
        return;
      }
      const srcRange: CellRange = {
        startCol: selectionRange.startCol,
        endCol: selectionRange.endCol,
        startRow: selectionRange.startRow - 1,
        endRow: selectionRange.startRow - 1,
      };
      const targetRange: CellRange = {
        ...srcRange,
        endRow: selectionRange.endRow,
      };
      const updates = generateAutoFillMap(currentTab.data, srcRange, targetRange, 'down', 'auto');
      updateCellsBatch(updates);
      return;
    }
    const srcRange: CellRange = {
      startCol: selectionRange.startCol,
      endCol: selectionRange.endCol,
      startRow: selectionRange.startRow,
      endRow: selectionRange.startRow,
    };
    const updates = generateAutoFillMap(currentTab.data, srcRange, selectionRange, 'down', 'auto');
    updateCellsBatch(updates);
    toast.success(`Filled down ${selectionRange.endRow - selectionRange.startRow} rows`);
  }, [currentTab.isLocked, currentTab.data, selectionRange, updateCellsBatch]);

  // Multi-cell Copy / Cut / Paste (with System Clipboard TSV)
  const handleCopyRange = useCallback(
    async (isCut = false) => {
      if (isCut && currentTab.isLocked) {
        toast.error('Sheet is locked');
        return;
      }
      const rows = selectionRange.endRow - selectionRange.startRow + 1;
      const cols = selectionRange.endCol - selectionRange.startCol + 1;
      const cells: Array<Array<CellFormat | undefined>> = [];
      const tsvLines: string[] = [];

      for (let r = selectionRange.startRow; r <= selectionRange.endRow; r++) {
        const rowArr: Array<CellFormat | undefined> = [];
        const tsvCols: string[] = [];
        for (let c = selectionRange.startCol; c <= selectionRange.endCol; c++) {
          const cell = currentTab.data[`${colLetter(c)}${r}`];
          rowArr.push(cell ? { ...cell } : undefined);
          tsvCols.push(cell?.v !== undefined ? String(cell.v) : '');
        }
        cells.push(rowArr);
        tsvLines.push(tsvCols.join('\t'));
      }

      setCopiedRange({
        startCol: selectionRange.startCol,
        startRow: selectionRange.startRow,
        rows,
        cols,
        cells,
        isCut,
        sourceRange: { ...selectionRange },
      });

      try {
        await navigator.clipboard?.writeText(tsvLines.join('\n'));
      } catch {}

      toast.info(
        `${isCut ? 'Cut' : 'Copied'} ${formatRangeRef(selectionRange)}`,
        { duration: 1200 }
      );
    },
    [selectionRange, currentTab.data, currentTab.isLocked]
  );

  const handlePasteRange = useCallback(
    async (valuesOnly = false) => {
      if (currentTab.isLocked) {
        toast.error('Sheet is locked');
        return;
      }
      const destStartCol = selectionRange.startCol;
      const destStartRow = selectionRange.startRow;

      // Check system clipboard first if no internal copiedRange or if user copied externally
      let clip = copiedRange;
      try {
        const text = await navigator.clipboard?.readText();
        if (text) {
          const internalTsv = clip
            ? clip.cells.map((r) => r.map((c) => (c?.v !== undefined ? String(c.v) : '')).join('\t')).join('\n')
            : '';
          if (!clip || text.replace(/\r\n/g, '\n') !== internalTsv) {
            const parsedLines = text.replace(/\r\n/g, '\n').split('\n');
            if (parsedLines.length > 0 && parsedLines[parsedLines.length - 1] === '') parsedLines.pop();
            if (parsedLines.length > 0) {
              const grid = parsedLines.map((line) => line.split('\t'));
              const maxCols = Math.max(...grid.map((g) => g.length));
              clip = {
                startCol: destStartCol,
                startRow: destStartRow,
                rows: grid.length,
                cols: maxCols,
                cells: grid.map((rowArr) =>
                  Array.from({ length: maxCols }, (_, i) => ({ v: rowArr[i] ?? '' }))
                ),
              };
            }
          }
        }
      } catch {}

      if (!clip) return;

      const dCol = destStartCol - clip.startCol;
      const dRow = destStartRow - clip.startRow;
      const batch: Record<string, Partial<CellFormat> | null> = {};

      if (clip.isCut && clip.sourceRange) {
        for (let r = clip.sourceRange.startRow; r <= clip.sourceRange.endRow; r++) {
          for (let c = clip.sourceRange.startCol; c <= clip.sourceRange.endCol; c++) {
            batch[`${colLetter(c)}${r}`] = { v: '' };
          }
        }
      }

      // Tile paste if user selected a multiple of the copied range, else paste starting at destStart
      const selRows = selectionRange.endRow - selectionRange.startRow + 1;
      const selCols = selectionRange.endCol - selectionRange.startCol + 1;
      const repeatRows = selRows > clip.rows && selRows % clip.rows === 0 ? selRows / clip.rows : 1;
      const repeatCols = selCols > clip.cols && selCols % clip.cols === 0 ? selCols / clip.cols : 1;

      for (let rr = 0; rr < repeatRows; rr++) {
        for (let cc = 0; cc < repeatCols; cc++) {
          for (let r = 0; r < clip.rows; r++) {
            for (let c = 0; c < clip.cols; c++) {
              const targetR = destStartRow + rr * clip.rows + r;
              const targetC = destStartCol + cc * clip.cols + c;
              if (targetR > currentTab.rowCount || targetC >= currentTab.colCount) continue;
              const key = `${colLetter(targetC)}${targetR}`;
              const srcCell = clip.cells[r]?.[c];
              if (!srcCell) {
                batch[key] = valuesOnly ? { v: '' } : null;
                continue;
              }
              const nextVal =
                typeof srcCell.v === 'string' && srcCell.v.startsWith('=') && !clip.isCut
                  ? shiftFormulaReferences(srcCell.v, dCol + cc * clip.cols, dRow + rr * clip.rows)
                  : srcCell.v;

              if (valuesOnly) {
                batch[key] = { v: typeof nextVal === 'string' && nextVal.startsWith('=') ? evaluateFormula(nextVal) : nextVal };
              } else {
                batch[key] = { ...srcCell, v: nextVal };
              }
            }
          }
        }
      }

      updateCellsBatch(batch);
      if (clip.isCut) setCopiedRange(null);
    },
    [copiedRange, selectionRange, currentTab.isLocked, currentTab.rowCount, currentTab.colCount, updateCellsBatch, evaluateFormula]
  );

  // Open cell dropdown picker
  const openCellPicker = useCallback(
    (cellKey: string, col: string, el: HTMLElement) => {
      if (currentTab.isLocked) {
        toast.error('Sheet is locked', { description: 'Unlock this sheet tab to edit.' });
        return;
      }
      const rect = el.getBoundingClientRect();
      const pickerWidth = Math.min(window.innerWidth - 16, Math.max(210, rect.width));
      const pickerHeight = 290;
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - pickerWidth - 10));
      const top =
        rect.bottom + pickerHeight > window.innerHeight
          ? Math.max(8, rect.top - pickerHeight - 4)
          : rect.bottom + 4;
      setCellPickerCustom('');
      setCellPicker({ cellKey, col, top, left, width: pickerWidth });
    },
    [currentTab.isLocked]
  );

  // Toggle color picker
  const toggleColorPicker = (type: 'text' | 'bg', e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (showColorPicker === type) {
      setShowColorPicker(null);
      setColorPickerAnchor(null);
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const popupWidth = 256;
      const popupHeight = type === 'text' ? 240 : 290;
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - popupWidth - 10));
      const top =
        rect.bottom + popupHeight > window.innerHeight
          ? Math.max(8, rect.top - popupHeight - 6)
          : rect.bottom + 6;
      setColorPickerAnchor({ top, left });
      setShowColorPicker(type);
    }
  };

  // Row operations
  const handleAddRows = (count = 10) => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    updateTabSettings({ rowCount: currentTab.rowCount + count });
    toast.success(`Added ${count} rows`);
  };

  const handleInsertRow = (above = true, targetRowNum?: number) => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    const row = targetRowNum ?? parseCellCoord(selectedCell).row;
    const targetRow = above ? row : row + 1;
    const newData: Record<string, CellFormat> = {};
    Object.entries(currentTab.data).forEach(([key, val]) => {
      const p = parseCellCoord(key);
      if (p.row < targetRow) {
        newData[key] = val;
      } else {
        newData[`${p.col}${p.row + 1}`] = val;
      }
    });
    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id ? { ...tab, rowCount: tab.rowCount + 1, data: newData } : tab
    );
    pushState({ ...workbook, tabs: newTabs });
    toast.success(`Inserted row at line ${targetRow}`);
  };

  const handleDuplicateRow = (targetRowNum?: number) => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    const row = targetRowNum ?? parseCellCoord(selectedCell).row;
    const newData: Record<string, CellFormat> = {};
    Object.entries(currentTab.data).forEach(([key, val]) => {
      const p = parseCellCoord(key);
      if (p.row <= row) {
        newData[key] = val;
        if (p.row === row) {
          const v =
            typeof val.v === 'string' && val.v.startsWith('=')
              ? shiftFormulaReferences(val.v, 0, 1)
              : val.v;
          newData[`${p.col}${row + 1}`] = { ...val, v };
        }
      } else {
        newData[`${p.col}${p.row + 1}`] = val;
      }
    });
    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id ? { ...tab, rowCount: tab.rowCount + 1, data: newData } : tab
    );
    pushState({ ...workbook, tabs: newTabs });
    toast.success(`Duplicated row ${row}`);
  };

  const handleDeleteRows = (startRow: number, endRow: number) => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    const lo = Math.max(2, Math.min(startRow, endRow));
    const hi = Math.min(currentTab.rowCount, Math.max(startRow, endRow));
    const removeCount = hi - lo + 1;
    if (removeCount <= 0) {
      toast.error('Cannot delete header row');
      return;
    }

    const newData: Record<string, CellFormat> = {};
    Object.entries(currentTab.data).forEach(([key, val]) => {
      const p = parseCellCoord(key);
      if (p.row < lo) {
        newData[key] = val;
      } else if (p.row > hi) {
        newData[`${p.col}${p.row - removeCount}`] = val;
      }
    });
    const nextRowCount = Math.max(10, currentTab.rowCount - removeCount);
    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id
        ? { ...tab, rowCount: nextRowCount, data: newData }
        : tab
    );
    const nextWb = { ...workbook, tabs: newTabs };
    pushState(nextWb);
    handleSave(nextWb, title, true);
    const safeRow = Math.min(lo, nextRowCount);
    setSelectedCell(`A${safeRow}`);
    toast.success(
      removeCount === 1
        ? `Row ${lo} deleted`
        : `Deleted ${removeCount} rows (${lo}–${hi})`
    );
  };

  const handleDeleteRow = (targetRowNum?: number) => {
    if (
      selectionRange.endRow > selectionRange.startRow &&
      (targetRowNum === undefined ||
        (targetRowNum >= selectionRange.startRow && targetRowNum <= selectionRange.endRow))
    ) {
      handleDeleteRows(selectionRange.startRow, selectionRange.endRow);
      return;
    }
    const row = targetRowNum ?? parseCellCoord(selectedCell).row;
    handleDeleteRows(row, row);
  };

  // Column operations (Insert, Delete, Sort, AutoFit, Wrap)
  const handleInsertColumn = (
    atCol: string,
    after = true,
    preset?: { title: string; width: number; wrap?: boolean; align?: 'left' | 'center' | 'right'; dropdown?: ColumnDropdownConfig }
  ) => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    const insertIdx = colIndex(atCol) + (after ? 1 : 0);
    const newData: Record<string, CellFormat> = {};
    Object.entries(currentTab.data).forEach(([key, val]) => {
      const p = parseCellCoord(key);
      const cIdx = colIndex(p.col);
      const newCol = cIdx >= insertIdx ? colLetter(cIdx + 1) : p.col;
      newData[`${newCol}${p.row}`] = val;
    });
    const insertedCol = colLetter(insertIdx);
    newData[`${insertedCol}1`] = {
      v: preset?.title || 'New Column',
      bold: true,
      bg: '#f1f5f9',
      align: preset?.align || 'center',
    };

    const newWidths: Record<string, number> = {};
    Object.entries(currentTab.colWidths || {}).forEach(([c, w]) => {
      const cIdx = colIndex(c);
      newWidths[cIdx >= insertIdx ? colLetter(cIdx + 1) : c] = w;
    });
    newWidths[insertedCol] = preset?.width || 140;

    const newDropdowns: Record<string, ColumnDropdownConfig> = {};
    Object.entries(currentTab.colDropdowns || {}).forEach(([c, cfg]) => {
      const cIdx = colIndex(c);
      newDropdowns[cIdx >= insertIdx ? colLetter(cIdx + 1) : c] = cfg;
    });
    if (preset?.dropdown) newDropdowns[insertedCol] = preset.dropdown;

    const newWrap: Record<string, boolean> = {};
    Object.entries(currentTab.colWrap || {}).forEach(([c, w]) => {
      const cIdx = colIndex(c);
      newWrap[cIdx >= insertIdx ? colLetter(cIdx + 1) : c] = w;
    });
    if (preset?.wrap) newWrap[insertedCol] = true;

    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id
        ? {
            ...tab,
            colCount: tab.colCount + 1,
            colWidths: newWidths,
            colDropdowns: newDropdowns,
            colWrap: newWrap,
            data: newData,
          }
        : tab
    );
    pushState({ ...workbook, tabs: newTabs });
    toast.success(`Inserted column ${insertedCol}${preset ? ` (${preset.title})` : ''}`);
  };

  const handleDeleteColumns = (startColIdx: number, endColIdx: number) => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    const lo = Math.max(0, Math.min(startColIdx, endColIdx));
    const hi = Math.min(currentTab.colCount - 1, Math.max(startColIdx, endColIdx));
    const removeCount = hi - lo + 1;
    if (currentTab.colCount - removeCount < 1) {
      toast.error('Sheet must have at least 1 column');
      return;
    }

    const newData: Record<string, CellFormat> = {};
    Object.entries(currentTab.data).forEach(([key, val]) => {
      const p = parseCellCoord(key);
      const cIdx = colIndex(p.col);
      if (cIdx < lo) {
        newData[key] = val;
      } else if (cIdx > hi) {
        newData[`${colLetter(cIdx - removeCount)}${p.row}`] = val;
      }
      // Columns inside [lo, hi] are completely dropped (headers, values & formulas)
    });

    const newWidths: Record<string, number> = {};
    Object.entries(currentTab.colWidths || {}).forEach(([c, w]) => {
      const cIdx = colIndex(c);
      if (cIdx < lo) newWidths[c] = w;
      else if (cIdx > hi) newWidths[colLetter(cIdx - removeCount)] = w;
    });

    const newDropdowns: Record<string, ColumnDropdownConfig> = {};
    Object.entries(currentTab.colDropdowns || {}).forEach(([c, cfg]) => {
      const cIdx = colIndex(c);
      if (cIdx < lo) newDropdowns[c] = cfg;
      else if (cIdx > hi) newDropdowns[colLetter(cIdx - removeCount)] = cfg;
    });

    const newWrap: Record<string, boolean> = {};
    Object.entries(currentTab.colWrap || {}).forEach(([c, w]) => {
      const cIdx = colIndex(c);
      if (cIdx < lo) newWrap[c] = w;
      else if (cIdx > hi) newWrap[colLetter(cIdx - removeCount)] = w;
    });

    const nextColCount = currentTab.colCount - removeCount;
    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id
        ? {
            ...tab,
            colCount: nextColCount,
            colWidths: newWidths,
            colDropdowns: newDropdowns,
            colWrap: newWrap,
            data: newData,
          }
        : tab
    );
    const nextWb = { ...workbook, tabs: newTabs };
    pushState(nextWb);
    handleSave(nextWb, title, true);
    const safeCol = colLetter(Math.min(lo, nextColCount - 1));
    setSelectedCell(`${safeCol}1`);
    toast.success(
      removeCount === 1
        ? `Deleted column ${colLetter(lo)}`
        : `Deleted columns ${colLetter(lo)}:${colLetter(hi)}`
    );
  };

  const handleDeleteColumn = (targetCol: string) => {
    const targetIdx = colIndex(targetCol);
    // If multiple columns are selected and target is inside selection, delete all selected columns
    if (
      selectionRange.endCol > selectionRange.startCol &&
      targetIdx >= selectionRange.startCol &&
      targetIdx <= selectionRange.endCol
    ) {
      handleDeleteColumns(selectionRange.startCol, selectionRange.endCol);
      return;
    }
    handleDeleteColumns(targetIdx, targetIdx);
  };

  const handleClearColumnsData = (startColIdx: number, endColIdx: number) => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    const lo = Math.max(0, Math.min(startColIdx, endColIdx));
    const hi = Math.min(currentTab.colCount - 1, Math.max(startColIdx, endColIdx));
    const newData = { ...currentTab.data };
    Object.keys(newData).forEach((key) => {
      const p = parseCellCoord(key);
      const cIdx = colIndex(p.col);
      if (cIdx >= lo && cIdx <= hi && p.row >= 2) {
        delete newData[key];
      }
    });
    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id ? { ...tab, data: newData } : tab
    );
    const nextWb = { ...workbook, tabs: newTabs };
    pushState(nextWb);
    handleSave(nextWb, title, true);
    toast.success(
      lo === hi
        ? `Cleared data in column ${colLetter(lo)}`
        : `Cleared data in columns ${colLetter(lo)}:${colLetter(hi)}`
    );
  };

  const handleSortColumn = (col: string, direction: 'asc' | 'desc') => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    const populatedRows: number[] = [];
    for (let r = 2; r <= currentTab.rowCount; r++) {
      let hasAny = false;
      for (let c = 0; c < currentTab.colCount; c++) {
        if (String(currentTab.data[`${colLetter(c)}${r}`]?.v || '').trim()) {
          hasAny = true;
          break;
        }
      }
      if (hasAny) populatedRows.push(r);
    }

    populatedRows.sort((rA, rB) => {
      const vA = getCellDisplay(currentTab.data[`${col}${rA}`]).trim().toLowerCase();
      const vB = getCellDisplay(currentTab.data[`${col}${rB}`]).trim().toLowerCase();
      if (!vA && !vB) return 0;
      if (!vA) return 1;
      if (!vB) return -1;
      const cmp = vA.localeCompare(vB, undefined, { numeric: true });
      return direction === 'asc' ? cmp : -cmp;
    });

    const newData: Record<string, CellFormat> = {};
    for (let c = 0; c < currentTab.colCount; c++) {
      const key = `${colLetter(c)}1`;
      if (currentTab.data[key]) newData[key] = currentTab.data[key];
    }

    populatedRows.forEach((oldRow, idx) => {
      const targetRow = idx + 2;
      for (let c = 0; c < currentTab.colCount; c++) {
        const cl = colLetter(c);
        const cell = currentTab.data[`${cl}${oldRow}`];
        if (cell) newData[`${cl}${targetRow}`] = cell;
      }
    });

    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id ? { ...tab, data: newData } : tab
    );
    pushState({ ...workbook, tabs: newTabs });
    toast.success(`Sorted column ${col} (${direction === 'asc' ? 'A → Z' : 'Z → A'})`);
  };

  const handleAutoFitColumn = (col: string) => {
    let maxLen = 6;
    for (let r = 1; r <= currentTab.rowCount; r++) {
      const disp = getCellDisplay(currentTab.data[`${col}${r}`]);
      if (!disp) continue;
      const lines = disp.split('\n');
      for (const l of lines) maxLen = Math.max(maxLen, l.length);
    }
    const fitted = Math.min(420, Math.max(90, maxLen * 7.5 + 32));
    updateTabSettings({ colWidths: { ...currentTab.colWidths, [col]: Math.round(fitted) } });
    toast.success(`Auto-fit Column ${col}`);
  };

  const handleToggleColumnWrap = (col: string) => {
    const nextColWrap = !(currentTab.colWrap?.[col]);
    updateTabSettings({
      colWrap: { ...(currentTab.colWrap || {}), [col]: nextColWrap },
    });
    toast.success(`Text wrap ${nextColWrap ? 'enabled' : 'disabled'} for Column ${col}`);
  };

  const handleToggleSelectionWrap = () => {
    const firstCell = currentTab.data[selectedCell];
    const firstCol = parseCellCoord(selectedCell).col;
    const currentlyWrapped = isCellWrapped(firstCol, firstCell);
    updateSelectedRangeFormat({ wrap: !currentlyWrapped });
  };

  // Dropdown configuration updates
  const updateColumnDropdown = (col: string, config: ColumnDropdownConfig | null) => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    const newTabs = workbook.tabs.map((tab) => {
      if (tab.id !== currentTab.id) return tab;
      const nextDropdowns = { ...(tab.colDropdowns || {}) };
      if (!config) {
        delete nextDropdowns[col];
      } else {
        nextDropdowns[col] = config;
      }
      return { ...tab, colDropdowns: nextDropdowns };
    });
    pushState({ ...workbook, tabs: newTabs });
  };

  // Add Record Modal submit
  const handleOpenAddRecord = () => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    const initial: Record<string, string> = {};
    const todayIso = new Date().toISOString().slice(0, 10);
    columnHeaders.forEach(({ col, label }) => {
      if (label.toLowerCase().includes('date')) {
        initial[col] = todayIso;
      } else if (label.toLowerCase() === 'day' || label.toLowerCase() === 'days') {
        initial[col] = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date());
      } else {
        initial[col] = '';
      }
    });
    setNewRecordValues(initial);
    setShowAddRecord(true);
  };

  const handleSaveNewRecord = (e: React.FormEvent) => {
    e.preventDefault();
    let targetRow = 2;
    for (let r = 2; r <= currentTab.rowCount; r++) {
      let rowEmpty = true;
      for (let c = 0; c < currentTab.colCount; c++) {
        if (String(currentTab.data[`${colLetter(c)}${r}`]?.v || '').trim()) {
          rowEmpty = false;
          break;
        }
      }
      if (rowEmpty) {
        targetRow = r;
        break;
      }
      targetRow = r + 1;
    }

    const nextData = { ...currentTab.data };
    Object.entries(newRecordValues).forEach(([col, val]) => {
      if (val.trim()) {
        nextData[`${col}${targetRow}`] = {
          v: val.trim(),
          align: currentTab.colDropdowns?.[col] ? 'center' : 'left',
        };
      }
    });

    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id
        ? {
            ...tab,
            rowCount: Math.max(tab.rowCount, targetRow + 5),
            data: nextData,
          }
        : tab
    );
    pushState({ ...workbook, tabs: newTabs });
    setSelectedCell(`A${targetRow}`);
    setShowAddRecord(false);
    toast.success(`Added record at row ${targetRow}`);
  };

  // Tab operations (Add, Rename, Color, Duplicate, Move, Lock, Delete)
  const handleAddTab = () => {
    const tabCount = workbook.tabs.length + 1;
    const newTabId = `tab_${Date.now()}`;
    const newTab: SheetTab = {
      id: newTabId,
      name: `Sheet ${tabCount}`,
      color: TAB_ACCENT_COLORS[tabCount % TAB_ACCENT_COLORS.length],
      rowCount: 45,
      colCount: 14,
      frozenHeader: true,
      colWidths: { A: 112, B: 108, C: 132, D: 260, E: 240, F: 140 },
      colDropdowns: {},
      data: {
        A1: { v: 'Date', bold: true, bg: '#f1f5f9', align: 'center' },
        B1: { v: 'Day', bold: true, bg: '#f1f5f9', align: 'center' },
        C1: { v: 'Format', bold: true, bg: '#f1f5f9', align: 'center' },
        D1: { v: 'Content Title', bold: true, bg: '#f1f5f9' },
        E1: { v: 'Notes / Direction', bold: true, bg: '#f1f5f9' },
        F1: { v: 'Status', bold: true, bg: '#f1f5f9', align: 'center' },
      },
    };
    pushState({
      ...workbook,
      activeTab: newTabId,
      tabs: [...workbook.tabs, newTab],
    });
    setSelectedCell('A2');
  };

  const handleDuplicateTab = (tabId: string) => {
    const srcIdx = workbook.tabs.findIndex((t) => t.id === tabId);
    if (srcIdx === -1) return;
    const src = workbook.tabs[srcIdx];
    const existingNames = new Set(workbook.tabs.map((t) => t.name.toLowerCase()));
    const baseName = src.name.replace(/\s*\(Copy(?:\s+\d+)?\)$/i, '').trim();
    let copyName = `${baseName} (Copy)`;
    let counter = 2;
    while (existingNames.has(copyName.toLowerCase())) {
      copyName = `${baseName} (Copy ${counter++})`;
    }
    const copy: SheetTab = {
      ...JSON.parse(JSON.stringify(src)),
      id: `tab_${Date.now()}`,
      name: copyName,
      isLocked: false,
    };
    const nextTabs = [...workbook.tabs];
    nextTabs.splice(srcIdx + 1, 0, copy);
    pushState({
      ...workbook,
      activeTab: copy.id,
      tabs: nextTabs,
    });
    setSelectedCell('A2');
    toast.success(`Duplicated "${src.name}" as "${copyName}"`);
  };

  const handleMoveTab = (tabId: string, dir: -1 | 1) => {
    const idx = workbook.tabs.findIndex((t) => t.id === tabId);
    const nextIdx = idx + dir;
    if (idx === -1 || nextIdx < 0 || nextIdx >= workbook.tabs.length) return;
    const nextTabs = [...workbook.tabs];
    [nextTabs[idx], nextTabs[nextIdx]] = [nextTabs[nextIdx], nextTabs[idx]];
    pushState({ ...workbook, tabs: nextTabs });
  };

  const handleRenameTab = (tabId: string, nextName: string) => {
    const clean = nextName.trim();
    if (!clean) return;
    const newTabs = workbook.tabs.map((t) => (t.id === tabId ? { ...t, name: clean } : t));
    pushState({ ...workbook, tabs: newTabs });
    setRenamingTabId(null);
  };

  const handleSetTabColor = (tabId: string, color: string) => {
    const newTabs = workbook.tabs.map((t) => (t.id === tabId ? { ...t, color } : t));
    pushState({ ...workbook, tabs: newTabs });
  };

  const handleToggleLock = useCallback(
    (tabId?: string) => {
      const target = workbook.tabs.find((t) => t.id === (tabId || currentTab.id)) || currentTab;
      const nextLocked = !target.isLocked;
      const newTabs = workbook.tabs.map((tab) =>
        tab.id === target.id ? { ...tab, isLocked: nextLocked } : tab
      );
      const updated = { ...workbook, tabs: newTabs };
      pushState(updated);
      handleSave(updated, title, true);
      if (nextLocked) {
        setIsEditing(false);
        setCellPicker(null);
        toast.success(`"${target.name}" locked`);
      } else {
        toast.success(`"${target.name}" unlocked`);
      }
    },
    [currentTab, workbook, pushState, handleSave, title]
  );

  const handleDeleteTab = (tabId: string) => {
    if (workbook.tabs.length <= 1) {
      toast.error('Spreadsheet must contain at least one sheet tab');
      return;
    }
    const targetTab = workbook.tabs.find((t) => t.id === tabId);
    if (targetTab?.isLocked) {
      toast.error('Unlock this sheet tab before deleting.');
      return;
    }
    const filtered = workbook.tabs.filter((t) => t.id !== tabId);
    pushState({
      ...workbook,
      activeTab: workbook.activeTab === tabId ? filtered[0].id : workbook.activeTab,
      tabs: filtered,
    });
    toast.success('Sheet tab deleted');
  };

  // Templates & Reset Master
  const handleLoadTemplate = (key: string) => {
    const tmpl = TEMPLATES[key];
    if (!tmpl) return;
    const newTab: SheetTab = {
      ...JSON.parse(JSON.stringify(tmpl.tabs[0])),
      id: `tab_${Date.now()}`,
      name: `${tmpl.title.split(' ')[0]} ${workbook.tabs.length + 1}`,
    };
    pushState({
      ...workbook,
      activeTab: newTab.id,
      tabs: [...workbook.tabs, newTab],
    });
    setShowFileMenu(false);
    toast.success(`Added new tab from template: ${tmpl.title}`);
  };

  const handleRestoreMasterSchedule = async () => {
    setShowFileMenu(false);
    try {
      const res = await api<any>(`/sheets/${docId}/reset-master`, { method: 'POST' });
      if (res?.data?.tabs) {
        setWorkbook(res.data);
        setHistory([res.data]);
        setHistoryIdx(0);
        setSaveStatus('saved');
        toast.success('Social Media Calendar workbook restored');
      }
    } catch {
      toast.error('Could not restore Master Schedule');
    }
  };

  // Multi-tab Excel (.xlsx) Export
  const handleExportXlsx = async () => {
    setExportingXlsx(true);
    const toastId = toast.loading('Generating multi-sheet Excel workbook...');
    try {
      if (saveStatus === 'dirty') {
        await handleSave(workbook, title, true);
      }
      const res = await fetch(`/api/sheets/${docId}/export`, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'X-Agency-Request': '1' },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || `Export failed (HTTP ${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${title.replace(/\s+/g, '_')}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast.success('Excel workbook downloaded', { id: toastId });
    } catch (err: any) {
      toast.error('Excel export failed', { id: toastId, description: err?.message });
    } finally {
      setExportingXlsx(false);
    }
  };

  // Export CSV (current tab)
  const handleExportCsv = () => {
    const rows: string[][] = [];
    const maxCols = Math.min(currentTab.colCount, 26);
    for (let r = 1; r <= currentTab.rowCount; r++) {
      const rowData: string[] = [];
      let hasData = false;
      for (let c = 0; c < maxCols; c++) {
        const val = getCellDisplay(currentTab.data[`${colLetter(c)}${r}`]);
        if (val) hasData = true;
        rowData.push(`"${val.replace(/"/g, '""')}"`);
      }
      if (hasData || r <= 5) rows.push(rowData);
    }
    const blob = new Blob([rows.map((e) => e.join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${title.replace(/\s+/g, '_')}_${currentTab.name.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Exported current sheet to CSV');
  };

  // Import CSV
  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (currentTab.isLocked) {
      toast.error('Unlock this sheet tab before importing CSV.');
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (!content) return;
      const parsed = parseCsvRows(content);
      const newData: Record<string, CellFormat> = {};
      let maxColCount = currentTab.colCount;

      parsed.forEach((cells, rIdx) => {
        maxColCount = Math.max(maxColCount, cells.length);
        cells.forEach((cleanVal, cIdx) => {
          if (!cleanVal) return;
          const key = `${colLetter(cIdx)}${rIdx + 1}`;
          newData[key] = {
            v: cleanVal,
            bold: rIdx === 0,
            bg: rIdx === 0 ? '#f1f5f9' : undefined,
          };
        });
      });

      const newTabs = workbook.tabs.map((tab) =>
        tab.id === currentTab.id
          ? {
              ...tab,
              rowCount: Math.max(currentTab.rowCount, parsed.length + 10),
              colCount: Math.max(currentTab.colCount, maxColCount + 2),
              data: newData,
            }
          : tab
      );
      pushState({ ...workbook, tabs: newTabs });
      toast.success(`Imported ${parsed.length} rows from CSV`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Keyboard navigation & Shortcuts
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('input, textarea, select, [role="dialog"], [data-modal]'))
      ) {
        if (target !== cellInputRef.current && target !== formulaInputRef.current) {
          return;
        }
      }

      if (showFileMenu || showSearch || dropdownEditorCol || showAddRecord || showCustomizeSheet) {
        if (e.key === 'Escape') {
          setShowFileMenu(false);
          setShowSearch(false);
        }
        return;
      }

      const { col, row } = parseCellCoord(selectionFocus);
      const cIdx = colIndex(col);

      if (isEditing) {
        if (e.key === 'Enter' && (e.altKey || e.shiftKey)) {
          // Insert newline when editing inline textarea
          if (target && target === cellInputRef.current && target.tagName === 'TEXTAREA') {
            return;
          }
          e.preventDefault();
          const next = `${editValue}\n`;
          setEditValue(next);
          setFormulaValue(next);
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          commitEdit(editSource === 'formula' ? formulaValue : editValue);
          const { col: aCol, row: aRow } = parseCellCoord(selectionAnchor);
          setSelectedCell(`${aCol}${Math.min(aRow + 1, currentTab.rowCount)}`);
        } else if (e.key === 'Tab') {
          e.preventDefault();
          commitEdit(editSource === 'formula' ? formulaValue : editValue);
          const { col: aCol, row: aRow } = parseCellCoord(selectionAnchor);
          setSelectedCell(`${colLetter(Math.min(colIndex(aCol) + 1, currentTab.colCount - 1))}${aRow}`);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setIsEditing(false);
          setEditSource(null);
          const cell = currentTab.data[selectedCell];
          const orig = cell?.v !== undefined ? String(cell.v) : '';
          setEditValue(orig);
          setFormulaValue(orig);
        }
        return;
      }

      const moveSelection = (nextCoord: string) => {
        if (e.shiftKey) {
          setSelectionFocus(nextCoord);
        } else {
          setSelectedCell(nextCoord);
        }
      };

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveSelection(`${col}${Math.min(row + 1, currentTab.rowCount)}`);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveSelection(`${col}${Math.max(row - 1, 1)}`);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        moveSelection(`${colLetter(Math.min(cIdx + 1, currentTab.colCount - 1))}${row}`);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        moveSelection(`${colLetter(Math.max(cIdx - 1, 0))}${row}`);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setSelectedCell(`${colLetter(Math.min(cIdx + (e.shiftKey ? -1 : 1), currentTab.colCount - 1))}${row}`);
      } else if (e.key === 'Enter' || e.key === 'F2') {
        e.preventDefault();
        if (currentTab.isLocked) {
          toast.error('Sheet is locked');
          return;
        }
        setEditSource('cell');
        setIsEditing(true);
        setTimeout(() => cellInputRef.current?.focus({ preventScroll: true }), 10);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (currentTab.isLocked) return;
        updateSelectedRangeFormat({ v: '', f: undefined });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleFillDown();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCopyRange(false);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        handleCopyRange(true);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handlePasteRange(e.shiftKey);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        updateSelectedRangeFormat({ bold: !currentTab.data[selectedCell]?.bold });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        updateSelectedRangeFormat({ italic: !currentTab.data[selectedCell]?.italic });
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (currentTab.isLocked) return;
        setEditSource('cell');
        setIsEditing(true);
        setEditValue(e.key);
        setFormulaValue(e.key);
        setTimeout(() => cellInputRef.current?.focus({ preventScroll: true }), 10);
      }
    },
    [
      selectedCell,
      selectionAnchor,
      selectionFocus,
      isEditing,
      editSource,
      editValue,
      formulaValue,
      currentTab,
      commitEdit,
      handleUndo,
      handleRedo,
      handleFillDown,
      handleCopyRange,
      handlePasteRange,
      updateSelectedRangeFormat,
      setSelectedCell,
      showFileMenu,
      showSearch,
      dropdownEditorCol,
      showAddRecord,
      showCustomizeSheet,
    ]
  );

  // Column resizing handlers
  const handleResizeStart = (e: React.MouseEvent | React.TouchEvent, col: string) => {
    e.stopPropagation();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    setResizingCol(col);
    setResizeStartX(clientX);
    setResizeStartWidth(currentTab.colWidths[col] || 130);
  };

  useEffect(() => {
    if (!resizingCol) return;
    const handleMove = (e: MouseEvent | TouchEvent) => {
      const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      const newWidth = Math.max(60, resizeStartWidth + (clientX - resizeStartX));
      setWorkbook((prev) => ({
        ...prev,
        tabs: prev.tabs.map((tab) =>
          tab.id === currentTab.id
            ? { ...tab, colWidths: { ...tab.colWidths, [resizingCol]: newWidth } }
            : tab
        ),
      }));
    };
    const handleEnd = () => {
      setResizingCol(null);
      setSaveStatus('dirty');
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleEnd);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [resizingCol, resizeStartX, resizeStartWidth, currentTab.id]);

  // Row resizing handlers
  const handleRowResizeStart = (e: React.MouseEvent | React.TouchEvent, rowNum: number) => {
    e.stopPropagation();
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    setResizingRow(rowNum);
    setResizeStartY(clientY);
    setResizeStartHeight(currentTab.rowHeights?.[String(rowNum)] || 30);
  };

  useEffect(() => {
    if (resizingRow === null) return;
    const handleMove = (e: MouseEvent | TouchEvent) => {
      const clientY = 'touches' in e ? e.touches[0].clientY : (e as MouseEvent).clientY;
      const newHeight = Math.max(24, Math.min(260, resizeStartHeight + (clientY - resizeStartY)));
      setWorkbook((prev) => ({
        ...prev,
        tabs: prev.tabs.map((tab) =>
          tab.id === currentTab.id
            ? { ...tab, rowHeights: { ...(tab.rowHeights || {}), [String(resizingRow)]: newHeight } }
            : tab
        ),
      }));
    };
    const handleEnd = () => {
      setResizingRow(null);
      setSaveStatus('dirty');
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleEnd);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [resizingRow, resizeStartY, resizeStartHeight, currentTab.id]);

  const activeCellFormat = currentTab.data[selectedCell] || {};
  const activeColConfig = dropdownEditorCol ? currentTab.colDropdowns?.[dropdownEditorCol] : undefined;
  const activeCellIsWrapped = isCellWrapped(parseCellCoord(selectedCell).col, activeCellFormat);

  const selectionLabel = useMemo(() => {
    return formatRangeRef(selectionRange);
  }, [selectionRange]);

  const formulaLivePreview = useMemo(() => {
    const expr = isEditing ? (editSource === 'formula' ? formulaValue : editValue) : formulaValue;
    if (!expr.startsWith('=') || expr.length < 2) return null;
    return String(evaluateFormula(expr));
  }, [isEditing, editSource, formulaValue, editValue, evaluateFormula]);

  const defaultRowMinHeightClass =
    currentTab.rowDensity === 'comfortable'
      ? 'min-h-[46px]'
      : currentTab.rowDensity === 'compact'
      ? 'min-h-[30px]'
      : 'min-h-[36px]';

  const defaultRowHeightPx =
    currentTab.rowDensity === 'comfortable' ? 46 : currentTab.rowDensity === 'compact' ? 30 : 36;

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onClick={() => {
        setCellPicker(null);
        setColMenu(null);
        setContextMenu(null);
        setTabMenu(null);
      }}
      className={`spreadsheet-container outline-hidden flex flex-col w-full max-w-full overflow-hidden shadow-sm transition-all duration-200 select-none ${
        isFullscreen
          ? 'fixed inset-0 z-[9999] h-screen w-screen rounded-none border-0'
          : 'h-full max-h-full min-h-0 flex-1 rounded-xl sm:rounded-2xl border'
      } ${
        isDark ? 'bg-[#0d1016] border-zinc-800 text-zinc-100' : 'bg-white border-stone-200 text-stone-900'
      }`}
    >
      {/* 1. TOP HEADER & ACTION BAR (Laptop & Mobile Friendly) */}
      <div
        className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-2 border-b shrink-0 ${
          isDark ? 'bg-[#12161f] border-zinc-800' : 'bg-gradient-to-r from-stone-50 via-white to-emerald-50/40 border-stone-200'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="flex items-center justify-center h-8 w-8 rounded-lg shadow-xs shrink-0 text-white"
            style={{
              background: `linear-gradient(135deg, ${currentTab.color || '#10b981'}, #0f172a)`,
            }}
          >
            <FileSpreadsheet size={16} />
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              {isEditingTitle ? (
                <input
                  type="text"
                  value={title}
                  autoFocus
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={() => {
                    setIsEditingTitle(false);
                    handleSave(workbook, title);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setIsEditingTitle(false);
                      handleSave(workbook, title);
                    }
                  }}
                  className={`text-xs sm:text-sm font-bold px-2 py-0.5 rounded-md outline-hidden border max-w-[180px] ${
                    isDark ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-white border-stone-300'
                  }`}
                />
              ) : (
                <h1
                  onClick={() => setIsEditingTitle(true)}
                  title="Click to rename workbook"
                  className="text-xs sm:text-sm font-bold tracking-tight hover:opacity-80 cursor-pointer flex items-center gap-1 min-w-0"
                >
                  <span className="truncate max-w-[150px] sm:max-w-[230px]">{title}</span>
                  <Pencil size={10} className="text-zinc-400 shrink-0" />
                </h1>
              )}

              <span
                className={`text-[10px] font-semibold flex items-center gap-1 px-1.5 py-0.5 rounded-full shrink-0 ${
                  saveStatus === 'saved'
                    ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                    : saveStatus === 'saving'
                    ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10 animate-pulse'
                    : 'text-zinc-500 bg-zinc-500/10'
                }`}
              >
                {saveStatus === 'saved' && <Check size={10} />}
                <span>{saveStatus === 'saved' ? 'Saved' : saveStatus === 'saving' ? 'Saving…' : 'Unsaved'}</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[10.5px] text-zinc-500 dark:text-zinc-400 truncate">
              <span
                className="inline-block w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: currentTab.color || '#10b981' }}
              />
              <span className="font-semibold text-stone-700 dark:text-zinc-200 truncate max-w-[120px] sm:max-w-[180px]">
                {currentTab.name}
              </span>
              {currentTab.isLocked && (
                <span className="inline-flex items-center gap-0.5 px-1 py-0 rounded text-[9.5px] font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30 shrink-0">
                  <Lock size={9} /> Locked
                </span>
              )}
              <span className="shrink-0">•</span>
              <span className="shrink-0">{workbook.tabs.length} sheets</span>
            </div>
          </div>
        </div>

        {/* Action Controls (Cleanly wraps/adapts for small 1024-1366px laptops & mobile) */}
        <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap justify-end">
          {/* Primary "+ Add Record" CTA */}
          <button
            type="button"
            onClick={handleOpenAddRecord}
            disabled={currentTab.isLocked}
            className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition-all active:scale-95 disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Plus size={13} />
            <span>Add</span>
            <span className="hidden sm:inline">Record</span>
          </button>

          {/* Duplicate Current Sheet */}
          <button
            type="button"
            onClick={() => handleDuplicateTab(currentTab.id)}
            title="Duplicate current sheet tab"
            className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg border transition-all cursor-pointer shrink-0 ${
              isDark
                ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
                : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-700'
            }`}
          >
            <CopyPlus size={12} className="text-sky-500 shrink-0" />
            <span className="hidden sm:inline">Duplicate</span>
          </button>

          {/* Customize Sheet Modal */}
          <button
            type="button"
            onClick={() => setShowCustomizeSheet(true)}
            title="Customize sheet appearance, freeze panes, wrap, density & quick columns"
            className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg border transition-all cursor-pointer shrink-0 ${
              isDark
                ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
                : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-700'
            }`}
          >
            <Settings2 size={12} className="text-emerald-500 shrink-0" />
            <span className="hidden md:inline">Customize</span>
          </button>

          {/* Customize Dropdowns Button */}
          <button
            type="button"
            onClick={() => setDropdownEditorCol(parseCellCoord(selectedCell).col)}
            title="Add, edit, or customize column dropdowns"
            className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg border transition-all cursor-pointer shrink-0 ${
              isDark
                ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
                : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-700'
            }`}
          >
            <SlidersHorizontal size={12} className="text-violet-500 shrink-0" />
            <span className="hidden lg:inline">Dropdowns</span>
          </button>

          {/* Search Toggle */}
          <div className="relative shrink-0">
            {showSearch ? (
              <div
                className={`flex items-center gap-1 rounded-lg px-2 py-0.5 border ${
                  isDark ? 'bg-zinc-800 border-zinc-700 text-zinc-100' : 'bg-white border-stone-300 text-stone-900'
                }`}
              >
                <Search size={12} className="text-zinc-400" />
                <input
                  type="text"
                  placeholder="Find…"
                  value={searchQuery}
                  autoFocus
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="text-[11px] bg-transparent outline-hidden w-20 sm:w-28"
                />
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setShowSearch(false);
                  }}
                  className="text-zinc-400 hover:text-zinc-200"
                >
                  <X size={11} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowSearch(true)}
                title="Search sheet"
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  isDark
                    ? 'border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
                    : 'border-stone-300 bg-white hover:bg-stone-100 text-stone-600'
                }`}
              >
                <Search size={13} />
              </button>
            )}
          </div>

          {/* File, Import/Export & Templates Dropdown (keeps laptop top bar crisp!) */}
          <div className="relative shrink-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (showFileMenu) {
                  setShowFileMenu(false);
                  setFileMenuAnchor(null);
                } else {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const menuW = 280;
                  setFileMenuAnchor({
                    top: rect.bottom + 6,
                    left: Math.max(8, Math.min(rect.right - menuW, window.innerWidth - menuW - 8)),
                  });
                  setShowFileMenu(true);
                }
              }}
              title="Templates, Import CSV, Export Excel/CSV & Reset"
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg border transition-all cursor-pointer shrink-0 ${
                isDark
                  ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
                  : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-700'
              }`}
            >
              <Sparkles size={12} className="text-emerald-500 shrink-0" />
              <span className="hidden sm:inline">File &amp; Templates</span>
              <ChevronDown size={11} />
            </button>
          </div>

          {/* Quick .xlsx Download on wider screens */}
          <button
            onClick={handleExportXlsx}
            disabled={exportingXlsx}
            title="Download all sheets as Excel (.xlsx)"
            className={`hidden xl:flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg border transition-all cursor-pointer disabled:opacity-50 shrink-0 ${
              isDark
                ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-emerald-400'
                : 'bg-white hover:bg-emerald-50 border-stone-300 text-emerald-700'
            }`}
          >
            <Download size={12} />
            <span>.xlsx</span>
          </button>

          {/* Toggle KPI Stats Bar (Saves vertical space on small laptops) */}
          <button
            type="button"
            onClick={() => setShowKpiBar((v) => !v)}
            title={showKpiBar ? 'Hide summary strip for more grid space' : 'Show summary strip'}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer shrink-0 ${
              showKpiBar
                ? isDark
                  ? 'bg-zinc-800 border-zinc-700 text-sky-400'
                  : 'bg-white border-stone-300 text-sky-600'
                : isDark
                ? 'bg-zinc-800 border-zinc-700 text-zinc-400'
                : 'bg-white border-stone-300 text-stone-500'
            }`}
          >
            <BarChart2 size={13} />
          </button>

          {/* Lock Toggle */}
          <button
            onClick={() => handleToggleLock()}
            title={currentTab.isLocked ? 'Unlock sheet' : 'Lock sheet'}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer shrink-0 ${
              currentTab.isLocked
                ? 'bg-amber-500/15 text-amber-500 border-amber-500/40'
                : isDark
                ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-300'
                : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-600'
            }`}
          >
            {currentTab.isLocked ? <Lock size={13} /> : <Unlock size={13} />}
          </button>

          {/* Fullscreen Toggle */}
          <button
            onClick={() => setIsFullscreen((p) => !p)}
            title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer shrink-0 ${
              isFullscreen
                ? 'bg-emerald-500/20 text-emerald-500 border-emerald-500/40'
                : isDark
                ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-300'
                : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-600'
            }`}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>

          {/* Save */}
          <button
            onClick={() => handleSave()}
            disabled={saveStatus === 'saving'}
            className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all active:scale-95 cursor-pointer shrink-0"
          >
            <Save size={12} />
            <span>Save</span>
          </button>
        </div>
      </div>

      {/* 1B. CREATIVE PROGRESS KPI & QUICK FILTER STRIP (Collapsible for Small Laptops) */}
      {showKpiBar && (
        <div
          className={`px-2.5 sm:px-3.5 py-1 flex items-center justify-between gap-2 border-b shrink-0 text-[11px] overflow-x-auto scrollbar-none ${
            isDark ? 'bg-[#10131b] border-zinc-800/90' : 'bg-stone-50/60 border-stone-200/80'
          }`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-2 py-0.5 rounded-full font-semibold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
                statusFilter === 'all'
                  ? 'bg-stone-900 text-white border-stone-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                  : 'bg-white/70 dark:bg-zinc-800/70 text-stone-600 dark:text-zinc-300 border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800'
              }`}
            >
              All ({tabStats.totalContent})
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'posted' ? 'all' : 'posted')}
              className={`px-2 py-0.5 rounded-full font-semibold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
                statusFilter === 'posted'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25 hover:bg-emerald-500/20'
              }`}
            >
              Posted: {tabStats.posted}
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'done' ? 'all' : 'done')}
              className={`px-2 py-0.5 rounded-full font-semibold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
                statusFilter === 'done'
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/25 hover:bg-teal-500/20'
              }`}
            >
              Done: {tabStats.done}
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'in_progress' ? 'all' : 'in_progress')}
              className={`px-2 py-0.5 rounded-full font-semibold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
                statusFilter === 'in_progress'
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/25 hover:bg-sky-500/20'
              }`}
            >
              In Progress: {tabStats.inProgress}
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending')}
              className={`px-2 py-0.5 rounded-full font-semibold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
                statusFilter === 'pending'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25 hover:bg-amber-500/20'
              }`}
            >
              Pending: {tabStats.pending}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden lg:flex items-center gap-1.5">
              <span className="text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
                {tabStats.completedPct}%
              </span>
              <div className="w-20 h-1.5 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${tabStats.completedPct}%`,
                    background: `linear-gradient(90deg, ${currentTab.color || '#10b981'}, #06b6d4)`,
                  }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setHideEmptyRows((v) => !v)}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                hideEmptyRows
                  ? 'bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/35'
                  : isDark
                  ? 'bg-zinc-800/80 border-zinc-700 text-zinc-400 hover:text-zinc-200'
                  : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-100'
              }`}
            >
              <ListFilter size={11} />
              <span>{hideEmptyRows ? 'Filled Only' : 'Hide Blank'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. FORMATTING & CUSTOMIZATION RIBBON (Wraps cleanly on small laptops so nothing clips!) */}
      <div
        className={`px-2 sm:px-3 py-1 flex items-center gap-0.5 overflow-x-auto md:overflow-visible md:flex-wrap scrollbar-none border-b shrink-0 text-xs select-none ${
          isDark ? 'bg-[#161a23] border-zinc-800 text-zinc-300' : 'bg-stone-100/80 border-stone-200 text-stone-700'
        }`}
      >
        <button
          onClick={handleUndo}
          title="Undo (Ctrl+Z)"
          disabled={historyIdx <= 0 || currentTab.isLocked}
          className="p-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 disabled:opacity-30 shrink-0"
        >
          <Undo2 size={13} />
        </button>
        <button
          onClick={handleRedo}
          title="Redo (Ctrl+Y)"
          disabled={historyIdx >= history.length - 1 || currentTab.isLocked}
          className="p-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 disabled:opacity-30 shrink-0"
        >
          <Redo2 size={13} />
        </button>

        <div className="h-4 w-px bg-stone-300 dark:bg-zinc-700 mx-1 shrink-0" />

        {/* Font Size */}
        <select
          title="Font Size"
          aria-label="Font size"
          value={activeCellFormat.fontSize || currentTab.defaultFontSize || 14}
          onChange={(e) => updateSelectedRangeFormat({ fontSize: Number(e.target.value) })}
          className={`text-[11px] font-medium px-1 py-0.5 rounded border outline-hidden cursor-pointer shrink-0 ${
            isDark ? 'bg-zinc-800 border-zinc-700 text-zinc-200' : 'bg-white border-stone-300 text-stone-700'
          }`}
        >
          {[10, 11, 12, 13, 14, 16, 18].map((sz) => (
            <option key={sz} value={sz}>
              {sz}px
            </option>
          ))}
        </select>

        <button
          onClick={() => updateSelectedRangeFormat({ bold: !activeCellFormat.bold })}
          title="Bold (Ctrl+B)"
          className={`p-1 rounded shrink-0 ${activeCellFormat.bold ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <Bold size={13} />
        </button>
        <button
          onClick={() => updateSelectedRangeFormat({ italic: !activeCellFormat.italic })}
          title="Italic (Ctrl+I)"
          className={`p-1 rounded shrink-0 ${activeCellFormat.italic ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <Italic size={13} />
        </button>
        <button
          onClick={() => updateSelectedRangeFormat({ underline: !activeCellFormat.underline })}
          title="Underline"
          className={`p-1 rounded shrink-0 ${activeCellFormat.underline ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <Underline size={13} />
        </button>
        <button
          onClick={() => updateSelectedRangeFormat({ strike: !activeCellFormat.strike })}
          title="Strikethrough"
          className={`p-1 rounded shrink-0 ${activeCellFormat.strike ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <Strikethrough size={13} />
        </button>

        <div className="h-4 w-px bg-stone-300 dark:bg-zinc-700 mx-1 shrink-0" />

        {/* Text Wrap Toggle */}
        <button
          onClick={handleToggleSelectionWrap}
          title="Text Wrap (wrap long lines inside selected cells)"
          className={`px-1.5 py-1 rounded flex items-center gap-1 text-[11px] font-medium shrink-0 ${
            activeCellIsWrapped
              ? 'bg-emerald-600/20 text-emerald-600 dark:text-emerald-400'
              : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'
          }`}
        >
          <WrapText size={13} />
          <span className="hidden lg:inline">Wrap</span>
        </button>

        {/* Horizontal Align */}
        <button
          onClick={() => updateSelectedRangeFormat({ align: 'left' })}
          title="Align Left"
          className={`p-1 rounded shrink-0 ${!activeCellFormat.align || activeCellFormat.align === 'left' ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <AlignLeft size={13} />
        </button>
        <button
          onClick={() => updateSelectedRangeFormat({ align: 'center' })}
          title="Align Center"
          className={`p-1 rounded shrink-0 ${activeCellFormat.align === 'center' ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <AlignCenter size={13} />
        </button>
        <button
          onClick={() => updateSelectedRangeFormat({ align: 'right' })}
          title="Align Right"
          className={`p-1 rounded shrink-0 ${activeCellFormat.align === 'right' ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <AlignRight size={13} />
        </button>

        {/* Vertical Align Cycle */}
        <button
          onClick={() => {
            const order: Array<'top' | 'middle' | 'bottom'> = ['top', 'middle', 'bottom'];
            const cur = activeCellFormat.vAlign || 'middle';
            const next = order[(order.indexOf(cur) + 1) % order.length];
            updateSelectedRangeFormat({ vAlign: next });
          }}
          title={`Vertical Align (${activeCellFormat.vAlign || 'middle'}) — click to cycle`}
          className="p-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 shrink-0"
        >
          {activeCellFormat.vAlign === 'top' ? (
            <AlignVerticalJustifyStart size={13} />
          ) : activeCellFormat.vAlign === 'bottom' ? (
            <AlignVerticalJustifyEnd size={13} />
          ) : (
            <AlignVerticalJustifyCenter size={13} />
          )}
        </button>

        <div className="h-4 w-px bg-stone-300 dark:bg-zinc-700 mx-1 shrink-0" />

        {/* Number Formats */}
        <button
          onClick={() => updateSelectedRangeFormat({ format: activeCellFormat.format === 'currency' ? 'text' : 'currency' })}
          title="Currency ($)"
          className={`p-1 rounded shrink-0 ${activeCellFormat.format === 'currency' ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <DollarSign size={13} />
        </button>
        <button
          onClick={() => updateSelectedRangeFormat({ format: activeCellFormat.format === 'inr' ? 'text' : 'inr' })}
          title="Currency (₹)"
          className={`px-1.5 py-0.5 rounded text-[11px] font-bold shrink-0 ${activeCellFormat.format === 'inr' ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          ₹
        </button>
        <button
          onClick={() => updateSelectedRangeFormat({ format: activeCellFormat.format === 'percent' ? 'text' : 'percent' })}
          title="Percent (%)"
          className={`p-1 rounded shrink-0 ${activeCellFormat.format === 'percent' ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <Percent size={13} />
        </button>

        {/* Fill Color, Text Color, Borders, Clear Format */}
        <button
          onClick={(e) => toggleColorPicker('bg', e)}
          title="Cell fill color"
          className="flex items-center gap-0.5 p-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 shrink-0"
        >
          <div className="w-3 h-3 rounded-xs border border-zinc-400" style={{ backgroundColor: activeCellFormat.bg || 'transparent' }} />
          <Palette size={11} />
        </button>
        <button
          onClick={(e) => toggleColorPicker('text', e)}
          title="Text color"
          className="p-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 shrink-0"
        >
          <span className="text-[11px] font-bold underline" style={{ color: activeCellFormat.color || 'currentColor' }}>A</span>
        </button>
        <button
          onClick={() => {
            const order: Array<'none' | 'all' | 'bottom' | 'top-bottom'> = ['none', 'all', 'bottom', 'top-bottom'];
            const cur = activeCellFormat.border || 'none';
            const next = order[(order.indexOf(cur) + 1) % order.length];
            updateSelectedRangeFormat({ border: next });
            toast.info(`Cell border: ${next}`, { duration: 1000 });
          }}
          title={`Borders (${activeCellFormat.border || 'none'}) — click to cycle`}
          className={`p-1 rounded shrink-0 ${activeCellFormat.border && activeCellFormat.border !== 'none' ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <Grid3x3 size={13} />
        </button>
        <button
          onClick={() =>
            updateSelectedRangeFormat({
              bold: false,
              italic: false,
              underline: false,
              strike: false,
              color: undefined,
              bg: undefined,
              border: 'none',
              wrap: undefined,
              fontSize: undefined,
              format: 'text',
            })
          }
          title="Clear Formatting on Selection"
          className="p-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 shrink-0"
        >
          <Eraser size={13} />
        </button>

        <div className="h-4 w-px bg-stone-300 dark:bg-zinc-700 mx-1 shrink-0" />

        {/* Fill Down & Row/Col Controls */}
        <button
          onClick={handleFillDown}
          title="Fill Down (Ctrl+D) — copies/extends top row or above cell down"
          className="px-1.5 py-0.5 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 flex items-center gap-1 text-[11px] font-medium shrink-0"
        >
          <ArrowDownToLine size={12} className="text-emerald-500" />
          <span className="hidden xl:inline">Fill Down</span>
        </button>

        <button
          onClick={() => handleInsertRow(true)}
          title="Insert Row Above"
          className="px-1.5 py-0.5 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 flex items-center gap-1 text-[11px] font-medium shrink-0"
        >
          <Rows size={12} />
          <span>+Row</span>
        </button>
        <button
          onClick={() => handleDuplicateRow()}
          title="Duplicate Selected Row"
          className="px-1.5 py-0.5 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 flex items-center gap-1 text-[11px] font-medium shrink-0"
        >
          <CopyPlus size={12} />
          <span className="hidden sm:inline">Dup Row</span>
        </button>
        <button
          onClick={() => handleDeleteRow()}
          title="Delete Selected Row"
          className="px-1.5 py-0.5 rounded hover:bg-rose-500/15 text-rose-500 flex items-center gap-1 text-[11px] font-medium shrink-0"
        >
          <Trash2 size={12} />
          <span className="hidden sm:inline">Del Row</span>
        </button>

        <div className="h-4 w-px bg-stone-300 dark:bg-zinc-700 mx-0.5 shrink-0" />

        <button
          onClick={() => handleInsertColumn(parseCellCoord(selectedCell).col, true)}
          title="Insert Column Right"
          className="px-1.5 py-0.5 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 flex items-center gap-1 text-[11px] font-medium shrink-0"
        >
          <Columns size={12} />
          <span>+Col</span>
        </button>
        <button
          onClick={() => handleDeleteColumn(parseCellCoord(selectedCell).col)}
          title="Delete Selected Column"
          className="px-1.5 py-0.5 rounded hover:bg-rose-500/15 text-rose-500 flex items-center gap-1 text-[11px] font-medium shrink-0"
        >
          <Trash2 size={12} />
          <span className="hidden sm:inline">Del Col</span>
        </button>

        <button
          onClick={() => updateTabSettings({ frozenHeader: currentTab.frozenHeader === false })}
          title="Freeze / Unfreeze Header Row"
          className={`px-1.5 py-0.5 rounded flex items-center gap-1 text-[11px] font-medium shrink-0 ${
            currentTab.frozenHeader !== false ? 'bg-sky-500/15 text-sky-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'
          }`}
        >
          <Snowflake size={12} />
          <span className="hidden lg:inline">Freeze</span>
        </button>

        <div className="grow" />

        <div className="text-[10.5px] text-zinc-400 hidden 2xl:flex items-center gap-1 pr-2">
          <HelpCircle size={11} />
          <span>Drag corner dot to auto-fill • Right-click cell or tab</span>
        </div>
      </div>

      {/* 3. FORMULA BAR (`fx`) */}
      <div
        className={`px-2.5 sm:px-3 py-1 flex items-center gap-2 border-b shrink-0 text-xs font-mono ${
          isDark ? 'bg-[#11141c] border-zinc-800' : 'bg-white border-stone-200'
        }`}
      >
        <div
          title="Active cell or selected range"
          className={`flex items-center justify-center font-semibold text-center min-w-[54px] px-1.5 py-0.5 rounded border text-[11px] shrink-0 ${
            isDark ? 'bg-zinc-800 border-zinc-700 text-emerald-400' : 'bg-stone-50 border-stone-300 text-emerald-700'
          }`}
        >
          {selectionLabel}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (showFxMenu) {
              setShowFxMenu(false);
              setFxMenuAnchor(null);
            } else {
              const rect = e.currentTarget.getBoundingClientRect();
              const menuW = 300;
              setFxMenuAnchor({
                top: rect.bottom + 6,
                left: Math.max(8, Math.min(rect.left, window.innerWidth - menuW - 8)),
              });
              setShowFxMenu(true);
            }
          }}
          title="Insert Formula (=SUM, =COUNTIF, =AVERAGE, =IF, =DAYNAME...)"
          className={`px-1.5 py-0.5 rounded border font-serif font-bold text-xs italic select-none shrink-0 flex items-center gap-0.5 cursor-pointer transition-colors ${
            isDark
              ? 'border-zinc-700 bg-zinc-800/80 text-emerald-400 hover:bg-zinc-700'
              : 'border-stone-300 bg-stone-50 text-emerald-700 hover:bg-stone-100'
          }`}
        >
          <span>fx</span>
          <ChevronDown size={10} className="not-italic opacity-70" />
        </button>

        <input
          ref={formulaInputRef}
          type="text"
          value={formulaValue}
          disabled={currentTab.isLocked}
          onChange={(e) => {
            if (currentTab.isLocked) return;
            setEditSource('formula');
            setIsEditing(true);
            setFormulaValue(e.target.value);
            setEditValue(e.target.value);
          }}
          onFocus={() => {
            if (!currentTab.isLocked) {
              setEditSource('formula');
              setIsEditing(true);
            }
          }}
          onBlur={() => {
            if (isEditing && editSource === 'formula') {
              commitEdit(formulaValue);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitEdit(formulaValue);
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              const orig = currentTab.data[selectedCell]?.v !== undefined ? String(currentTab.data[selectedCell]?.v) : '';
              setFormulaValue(orig);
              setEditValue(orig);
              setIsEditing(false);
              setEditSource(null);
              e.currentTarget.blur();
            }
          }}
          placeholder={
            currentTab.isLocked
              ? 'Sheet is locked (read-only)'
              : 'Enter value or formula (=SUM(A2:A10), =COUNTIF(K2:K30,"Posted"), =IF(...))'
          }
          className="grow min-w-0 bg-transparent outline-hidden px-1.5 py-0.5 font-sans text-xs placeholder:text-zinc-500"
        />

        {formulaLivePreview !== null && (
          <span
            title="Live formula result"
            className={`px-2 py-0.5 rounded text-[11px] font-sans font-semibold shrink-0 max-w-[140px] truncate ${
              formulaLivePreview.startsWith('#')
                ? 'bg-rose-500/15 text-rose-500'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            = {formulaLivePreview}
          </span>
        )}

        {isEditing && (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              commitEdit(editSource === 'formula' ? formulaValue : editValue);
            }}
            className="flex items-center justify-center h-6 w-6 rounded bg-emerald-600 hover:bg-emerald-500 text-white shrink-0"
          >
            <Check size={12} />
          </button>
        )}
      </div>

      {/* 3b. MULTI-ROW / MULTI-COLUMN / RANGE SELECTION ACTION BAR */}
      {(selectionRange.endRow > selectionRange.startRow || selectionRange.endCol > selectionRange.startCol) && (() => {
        const isFullRows =
          selectionRange.startCol === 0 && selectionRange.endCol === currentTab.colCount - 1;
        const isFullCols =
          selectionRange.startRow === 1 && selectionRange.endRow === currentTab.rowCount;
        const rowCountSel = selectionRange.endRow - selectionRange.startRow + 1;
        const colCountSel = selectionRange.endCol - selectionRange.startCol + 1;
        const colRangeLabel = `${colLetter(selectionRange.startCol)}:${colLetter(selectionRange.endCol)}`;
        return (
          <div
            className={`px-3 py-1.5 border-b shrink-0 flex items-center justify-between gap-2 flex-wrap ${
              isDark
                ? 'bg-emerald-950/35 border-emerald-500/30 text-emerald-200'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Grid3x3 size={13} className="text-emerald-400" />
              <span>
                {isFullRows && !isFullCols
                  ? `${rowCountSel} row${rowCountSel > 1 ? 's' : ''} selected (${selectionRange.startRow}–${selectionRange.endRow})`
                  : isFullCols && !isFullRows
                  ? `${colCountSel} column${colCountSel > 1 ? 's' : ''} selected (${colRangeLabel})`
                  : `Range ${formatRangeRef(selectionRange)} selected (${rowCountSel}×${colCountSel})`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => handleCopyRange(false)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                  isDark
                    ? 'border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200'
                    : 'border-emerald-300 bg-white hover:bg-emerald-100 text-emerald-800'
                }`}
                title="Copy selection (Ctrl+C)"
              >
                <Copy size={12} /> Copy
              </button>
              <button
                type="button"
                onClick={() => handleCopyRange(true)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                  isDark
                    ? 'border-zinc-600 bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                    : 'border-stone-300 bg-white hover:bg-stone-100 text-stone-700'
                }`}
                title="Cut selection (Ctrl+X)"
              >
                <Scissors size={12} /> Cut
              </button>
              <button
                type="button"
                onClick={() => updateSelectedRangeFormat({ v: '', f: undefined })}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                  isDark
                    ? 'border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200'
                    : 'border-amber-300 bg-white hover:bg-amber-100 text-amber-800'
                }`}
                title="Clear cell values (Delete)"
              >
                <X size={12} /> Clear Data
              </button>
              {isFullRows && !isFullCols && (
                <button
                  type="button"
                  onClick={() => handleDeleteRows(selectionRange.startRow, selectionRange.endRow)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                    isDark
                      ? 'border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200'
                      : 'border-rose-300 bg-white hover:bg-rose-100 text-rose-700'
                  }`}
                  title="Delete selected rows"
                >
                  <Trash2 size={12} /> Delete Row{rowCountSel > 1 ? 's' : ''}
                </button>
              )}
              {isFullCols && !isFullRows && (
                <button
                  type="button"
                  onClick={() => handleDeleteColumns(selectionRange.startCol, selectionRange.endCol)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                    isDark
                      ? 'border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200'
                      : 'border-rose-300 bg-white hover:bg-rose-100 text-rose-700'
                  }`}
                  title="Delete selected columns"
                >
                  <Trash2 size={12} /> Delete Col{colCountSel > 1 ? 's' : ''}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedCell(`${colLetter(selectionRange.startCol)}${Math.max(1, selectionRange.startRow)}`)}
                className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                title="Collapse selection"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        );
      })()}

      {/* 4. THE SPREADSHEET GRID */}
      <div
        ref={gridContainerRef}
        className="grow min-h-0 overflow-x-auto overflow-y-auto relative select-none scrollbar-thin"
        style={{ scrollbarGutter: 'stable', WebkitOverflowScrolling: 'touch' }}
      >
        {loadingSheet ? (
          <div className="p-12 text-center text-xs text-zinc-400">Loading Social Media Calendar workbook...</div>
        ) : (
          <table className="sheet-table border-collapse table-fixed w-max text-[13.5px]">
            <thead>
              <tr className={`sticky top-0 z-30 ${isDark ? 'bg-[#171b24]' : 'bg-stone-100'}`}>
                <th
                  style={{ width: 44, minWidth: 44, maxWidth: 44 }}
                  onClick={() => {
                    setSelectionAnchor('A1');
                    setSelectionFocus(`${colLetter(currentTab.colCount - 1)}${currentTab.rowCount}`);
                  }}
                  title="Select all cells"
                  className={`sticky top-0 left-0 z-40 h-8 border text-center font-semibold cursor-pointer ${
                    isDark ? 'border-zinc-800 bg-[#151821] text-zinc-500' : 'border-stone-300 bg-stone-200 text-stone-500'
                  }`}
                >
                  #
                </th>

                {Array.from({ length: currentTab.colCount }).map((_, cIdx) => {
                  const col = colLetter(cIdx);
                  const width = currentTab.colWidths[col] || 130;
                  const isColSelected = cIdx >= selectionRange.startCol && cIdx <= selectionRange.endCol;
                  const hasDropdown = Boolean(currentTab.colDropdowns?.[col]?.options?.length);
                  const isColWrapped = Boolean(currentTab.colWrap?.[col]);
                  const isFrozenCol = cIdx === 0 && currentTab.frozenFirstCol;

                  return (
                    <th
                      key={col}
                      style={{
                        width,
                        minWidth: width,
                        maxWidth: width,
                        ...(isFrozenCol ? { left: 44 } : {}),
                      }}
                      onMouseDown={(e) => {
                        if (e.shiftKey) e.preventDefault();
                      }}
                      onClick={(e) => {
                        window.getSelection()?.removeAllRanges();
                        if (e.shiftKey) {
                          const anchorCol = parseCellCoord(selectionAnchor).col;
                          setSelectionAnchor(`${anchorCol}1`);
                          setSelectionFocus(`${col}${currentTab.rowCount}`);
                        } else {
                          setSelectionAnchor(`${col}1`);
                          setSelectionFocus(`${col}${currentTab.rowCount}`);
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const clickedIdx = colIndex(col);
                        const insideMulti =
                          selectionRange.endCol > selectionRange.startCol &&
                          clickedIdx >= selectionRange.startCol &&
                          clickedIdx <= selectionRange.endCol;
                        if (!insideMulti) {
                          setSelectionAnchor(`${col}1`);
                          setSelectionFocus(`${col}${currentTab.rowCount}`);
                        }
                        const menuH = 340;
                        const top = Math.min(e.clientY, window.innerHeight - menuH - 12);
                        const left = Math.min(e.clientX, window.innerWidth - 230);
                        setColMenu({ col, top: Math.max(8, top), left: Math.max(8, left) });
                      }}
                      className={`group relative h-8 px-1.5 border text-center font-bold text-xs tracking-wider ${
                        isFrozenCol ? 'sticky z-35' : ''
                      } ${
                        isDark
                          ? `border-zinc-800 ${isColSelected ? 'bg-emerald-950/50 text-emerald-400' : 'bg-[#151821] text-zinc-400'}`
                          : `border-stone-300 ${isColSelected ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'}`
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>{col}</span>
                        {hasDropdown && (
                          <span
                            title="Dropdown enabled on this column"
                            className="inline-block w-1.5 h-1.5 rounded-full bg-violet-500"
                          />
                        )}
                        {isColWrapped && (
                          <span
                            title="Text wrap enabled on this column"
                            className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500"
                          />
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const rect = e.currentTarget.getBoundingClientRect();
                            const menuH = 290;
                            setColMenu({
                              col,
                              top: Math.min(rect.bottom + 4, window.innerHeight - menuH - 8),
                              left: Math.max(8, Math.min(rect.left, window.innerWidth - 220)),
                            });
                          }}
                          className="opacity-50 group-hover:opacity-100 p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10"
                        >
                          <ChevronDown size={11} />
                        </button>
                      </div>

                      <div
                        onMouseDown={(e) => handleResizeStart(e, col)}
                        onTouchStart={(e) => handleResizeStart(e, col)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          handleAutoFitColumn(col);
                        }}
                        title="Drag to resize • Double-click to auto-fit"
                        className="absolute right-0 top-0 bottom-0 w-2.5 sm:w-1.5 cursor-col-resize hover:bg-emerald-500 active:bg-emerald-500 z-10 touch-none"
                      />
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {visibleRows.map((row) => {
                const isRowSelected = row >= selectionRange.startRow && row <= selectionRange.endRow;
                const isFrozenHeaderRow = row === 1 && currentTab.frozenHeader !== false;
                const customRowH = currentTab.rowHeights?.[String(row)];

                return (
                  <tr
                    key={row}
                    style={customRowH ? { height: `${customRowH}px` } : undefined}
                    className={isFrozenHeaderRow ? 'sticky top-7 z-20 shadow-xs' : ''}
                  >
                    {/* Row Number with Row Height Resizer */}
                    <td
                      style={{ width: 44, minWidth: 44, maxWidth: 44 }}
                      onMouseDown={(e) => {
                        if (e.shiftKey) e.preventDefault();
                      }}
                      onClick={(e) => {
                        window.getSelection()?.removeAllRanges();
                        if (e.shiftKey) {
                          const anchorRow = parseCellCoord(selectionAnchor).row;
                          setSelectionAnchor(`A${anchorRow}`);
                          setSelectionFocus(`${colLetter(currentTab.colCount - 1)}${row}`);
                        } else {
                          setSelectionAnchor(`A${row}`);
                          setSelectionFocus(`${colLetter(currentTab.colCount - 1)}${row}`);
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const insideMulti =
                          selectionRange.endRow > selectionRange.startRow &&
                          row >= selectionRange.startRow &&
                          row <= selectionRange.endRow;
                        if (!insideMulti) {
                          setSelectionAnchor(`A${row}`);
                          setSelectionFocus(`${colLetter(currentTab.colCount - 1)}${row}`);
                        }
                        setContextMenu({
                          cellKey: `A${row}`,
                          col: 'A',
                          row,
                          top: Math.min(e.clientY, window.innerHeight - 340),
                          left: Math.min(e.clientX, window.innerWidth - 220),
                        });
                      }}
                      className={`relative sticky left-0 ${isFrozenHeaderRow ? 'z-30' : 'z-20'} ${defaultRowMinHeightClass} border text-center font-mono text-[11px] cursor-pointer transition-colors ${
                        isDark
                          ? `border-zinc-800 ${isRowSelected ? 'bg-[#10261e] text-emerald-300 font-bold' : 'bg-[#151821] text-zinc-400'}`
                          : `border-stone-300 ${isRowSelected ? 'bg-emerald-100 text-emerald-800 font-bold' : 'bg-stone-100 text-stone-600'}`
                      }`}
                    >
                      {row}
                      <div
                        onMouseDown={(e) => handleRowResizeStart(e, row)}
                        onTouchStart={(e) => handleRowResizeStart(e, row)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          const nextHeights = { ...(currentTab.rowHeights || {}) };
                          delete nextHeights[String(row)];
                          updateTabSettings({ rowHeights: nextHeights });
                        }}
                        title="Drag to resize row height • Double-click to reset"
                        className="absolute left-0 right-0 bottom-0 h-1.5 cursor-row-resize hover:bg-emerald-500 active:bg-emerald-500 z-10 touch-none"
                      />
                    </td>

                    {/* Cells */}
                    {Array.from({ length: currentTab.colCount }).map((_, cIdx) => {
                      const col = colLetter(cIdx);
                      const cellKey = `${col}${row}`;
                      const cell = currentTab.data[cellKey];
                      const isPrimary = selectedCell === cellKey;
                      const isInSelection =
                        cIdx >= selectionRange.startCol &&
                        cIdx <= selectionRange.endCol &&
                        row >= selectionRange.startRow &&
                        row <= selectionRange.endRow;
                      const isSelectionBottomRight =
                        cIdx === selectionRange.endCol && row === selectionRange.endRow;
                      const isInFillPreview =
                        fillDrag &&
                        cIdx >= fillDrag.targetRange.startCol &&
                        cIdx <= fillDrag.targetRange.endCol &&
                        row >= fillDrag.targetRange.startRow &&
                        row <= fillDrag.targetRange.endRow &&
                        !isInSelection;

                      const displayVal = getCellDisplay(cell);
                      const isFormulaErr =
                        typeof cell?.v === 'string' &&
                        cell.v.startsWith('=') &&
                        displayVal.startsWith('#');
                      const isMatch = Boolean(
                        searchQuery && displayVal.toLowerCase().includes(searchQuery.toLowerCase())
                      );
                      const colDropdown = currentTab.colDropdowns?.[col];
                      const showDropdownAffordance = row >= 2 && Boolean(colDropdown?.options?.length);
                      const badgeColor =
                        row >= 2 && !cell?.bg && displayVal
                          ? inferBadgeColor(displayVal, colDropdown)
                          : null;
                      const isUrl = /^https?:\/\/\S+$/i.test(displayVal.trim());
                      const wrapped = isCellWrapped(col, cell);
                      const isFrozenCol = cIdx === 0 && currentTab.frozenFirstCol;
                      const showGrid = currentTab.showGridlines !== false;

                      return (
                        <td
                          key={cellKey}
                          data-cell-coord={cellKey}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            if (!isInSelection) setSelectedCell(cellKey);
                            setContextMenu({
                              cellKey,
                              col,
                              row,
                              top: Math.min(e.clientY, window.innerHeight - 340),
                              left: Math.min(e.clientX, window.innerWidth - 220),
                            });
                          }}
                          onMouseDown={(e) => {
                            if (e.button !== 0) return;
                            // If user is typing a formula (=...), clicking cells inserts references instead of leaving edit mode!
                            if (isEditing && isFormulaMode) {
                              e.preventDefault();
                              formulaInsertRangeRef.current = { anchor: cellKey, active: true };
                              insertRefIntoActiveFormula(cellKey, false);
                              return;
                            }
                            if (isEditing && selectedCell === cellKey) {
                              return;
                            }
                            if (isEditing) {
                              commitEdit(editSource === 'formula' ? formulaValue : editValue);
                            }
                            setContextMenu(null);
                            setColMenu(null);
                            setLastAutoFill(null);
                            if (e.shiftKey) {
                              setSelectionFocus(cellKey);
                            } else {
                              setSelectionAnchor(cellKey);
                              setSelectionFocus(cellKey);
                              setIsSelectingRange(true);
                            }
                          }}
                          onMouseEnter={() => {
                            if (formulaInsertRangeRef.current.active && isEditing && isFormulaMode) {
                              const r = normalizeRange(formulaInsertRangeRef.current.anchor, cellKey);
                              insertRefIntoActiveFormula(formatRangeRef(r), true);
                              return;
                            }
                            if (fillDrag) {
                              const sr = fillDrag.sourceRange;
                              const dRowDown = row - sr.endRow;
                              const dRowUp = sr.startRow - row;
                              const dColRight = cIdx - sr.endCol;
                              const dColLeft = sr.startCol - cIdx;
                              const maxVertical = Math.max(dRowDown, dRowUp, 0);
                              const maxHorizontal = Math.max(dColRight, dColLeft, 0);

                              if (maxVertical >= maxHorizontal && maxVertical > 0) {
                                if (dRowDown >= dRowUp) {
                                  setFillDrag({
                                    ...fillDrag,
                                    direction: 'down',
                                    targetRange: { ...sr, endRow: Math.max(sr.endRow, row) },
                                  });
                                } else {
                                  setFillDrag({
                                    ...fillDrag,
                                    direction: 'up',
                                    targetRange: { ...sr, startRow: Math.min(sr.startRow, row) },
                                  });
                                }
                              } else if (maxHorizontal > 0) {
                                if (dColRight >= dColLeft) {
                                  setFillDrag({
                                    ...fillDrag,
                                    direction: 'right',
                                    targetRange: { ...sr, endCol: Math.max(sr.endCol, cIdx) },
                                  });
                                } else {
                                  setFillDrag({
                                    ...fillDrag,
                                    direction: 'left',
                                    targetRange: { ...sr, startCol: Math.min(sr.startCol, cIdx) },
                                  });
                                }
                              } else {
                                setFillDrag({
                                  ...fillDrag,
                                  targetRange: sr,
                                });
                              }
                              return;
                            }
                            if (isSelectingRange) {
                              setSelectionFocus(cellKey);
                            }
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isEditing && isFormulaMode) return;
                            if (isPrimary && !isEditing && showDropdownAffordance && selectionRange.startRow === selectionRange.endRow && selectionRange.startCol === selectionRange.endCol) {
                              openCellPicker(cellKey, col, e.currentTarget);
                            }
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            setSelectedCell(cellKey);
                            setCellPicker(null);
                            if (currentTab.isLocked) {
                              toast.error('Sheet is locked');
                              return;
                            }
                            setEditSource('cell');
                            setIsEditing(true);
                            setTimeout(() => cellInputRef.current?.focus({ preventScroll: true }), 10);
                          }}
                          style={{
                            ...resolveCellStyles(cell, isMatch, row === 1, row),
                            ...(isFrozenCol ? { left: 44 } : {}),
                            ...(isFormulaErr ? { color: '#f43f5e' } : {}),
                          }}
                          className={`group/cell relative ${defaultRowMinHeightClass} px-2 ${
                            showGrid ? 'border' : 'border border-transparent'
                          } ${
                            wrapped
                              ? 'whitespace-pre-wrap break-words leading-snug py-1'
                              : 'truncate whitespace-nowrap overflow-hidden'
                          } text-[13.5px] leading-snug transition-colors ${
                            isFrozenCol ? 'sticky z-10' : ''
                          } ${
                            isDark ? (showGrid ? 'border-zinc-800/80' : '') : showGrid ? 'border-stone-200' : ''
                          } ${
                            isPrimary
                              ? 'ring-2 ring-emerald-500 ring-inset z-[15]'
                              : isInSelection
                              ? isDark
                                ? 'bg-emerald-500/15 ring-1 ring-emerald-500/40 ring-inset'
                                : 'bg-emerald-500/10 ring-1 ring-emerald-500/40 ring-inset'
                              : isInFillPreview
                              ? 'bg-indigo-500/15 ring-1 ring-dashed ring-indigo-500 ring-inset'
                              : isDark
                              ? 'hover:bg-zinc-800/40'
                              : 'hover:bg-stone-100/70'
                          }`}
                        >
                          {isPrimary && isEditing && editSource === 'cell' ? (
                            wrapped || editValue.includes('\n') ? (
                              <textarea
                                ref={cellInputRef as React.RefObject<HTMLTextAreaElement>}
                                value={editValue}
                                autoFocus
                                rows={Math.min(6, Math.max(2, editValue.split('\n').length + 1))}
                                onChange={(e) => {
                                  setEditValue(e.target.value);
                                  setFormulaValue(e.target.value);
                                }}
                                onBlur={() => commitEdit(editValue)}
                                className="w-full min-h-[52px] px-2 py-1.5 bg-white dark:bg-zinc-900 text-foreground outline-hidden border border-emerald-500 text-[13.5px] leading-snug font-sans z-30 resize-y rounded-xs"
                              />
                            ) : (
                              <input
                                ref={cellInputRef as React.RefObject<HTMLInputElement>}
                                type="text"
                                value={editValue}
                                autoFocus
                                onChange={(e) => {
                                  setEditValue(e.target.value);
                                  setFormulaValue(e.target.value);
                                }}
                                onBlur={() => commitEdit(editValue)}
                                className="absolute inset-0 w-full h-full px-2 bg-white dark:bg-zinc-900 text-foreground outline-hidden border border-emerald-500 text-[13.5px] font-sans z-30"
                              />
                            )
                          ) : isUrl ? (
                            <div className="flex items-center justify-between gap-1.5 min-w-0">
                              <span className={`${wrapped ? 'break-all' : 'truncate'} text-sky-600 dark:text-sky-400 underline decoration-sky-500/40`}>
                                {displayVal.replace(/^https?:\/\/(www\.)?/, '')}
                              </span>
                              <a
                                href={displayVal}
                                target="_blank"
                                rel="noreferrer"
                                onMouseDown={(e) => e.stopPropagation()}
                                onClick={(e) => e.stopPropagation()}
                                title="Open link in new tab"
                                className="p-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-500/25 shrink-0"
                              >
                                <ExternalLink size={11} />
                              </a>
                            </div>
                          ) : badgeColor ? (
                            <div className="flex items-center justify-between gap-1 w-full">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border leading-tight ${
                                  isDark ? BADGE_STYLE_MAP[badgeColor].dark : BADGE_STYLE_MAP[badgeColor].light
                                }`}
                              >
                                {displayVal}
                              </span>
                              {showDropdownAffordance && (
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedCell(cellKey);
                                    openCellPicker(cellKey, col, e.currentTarget.closest('td') as HTMLElement);
                                  }}
                                  className="opacity-0 group-hover/cell:opacity-100 data-[selected=true]:opacity-100 p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
                                  data-selected={isPrimary}
                                >
                                  <ChevronDown size={11} />
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className={`flex items-center justify-between gap-1 w-full ${wrapped ? 'items-start' : ''}`}>
                              <span className={wrapped ? 'whitespace-pre-wrap break-words w-full' : 'truncate'}>
                                {displayVal}
                              </span>
                              {showDropdownAffordance && (
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedCell(cellKey);
                                    openCellPicker(cellKey, col, e.currentTarget.closest('td') as HTMLElement);
                                  }}
                                  className="opacity-0 group-hover/cell:opacity-100 data-[selected=true]:opacity-100 p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 shrink-0 text-zinc-400"
                                  data-selected={isPrimary}
                                >
                                  <ChevronDown size={11} />
                                </button>
                              )}
                            </div>
                          )}

                          {/* Drag-Down / Auto-Fill Corner Handle */}
                          {isSelectionBottomRight && !isEditing && !currentTab.isLocked && (
                            <div
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                e.preventDefault();
                                setLastAutoFill(null);
                                setFillDrag({
                                  sourceRange: { ...selectionRange },
                                  targetRange: { ...selectionRange },
                                  direction: 'down',
                                });
                              }}
                              onDoubleClick={handleFillHandleDoubleClick}
                              title="Drag down/across to auto-fill values & formulas • Double-click to fill to bottom"
                              className="absolute -bottom-[3px] -right-[3px] w-2.5 h-2.5 bg-emerald-500 border border-white dark:border-zinc-950 rounded-[2px] cursor-crosshair z-25 shadow-xs hover:scale-125 transition-transform"
                            />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Bottom Row Controls + Floating AutoFill Options Pill */}
        <div className="p-2.5 sm:p-3 flex items-center gap-2 flex-wrap">
          <button
            onClick={() => handleAddRows(10)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
              isDark ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200' : 'bg-stone-100 hover:bg-stone-200 border-stone-300 text-stone-700'
            }`}
          >
            <Plus size={12} />
            <span>+10 Rows</span>
          </button>
          <button
            onClick={() => handleAddRows(50)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
              isDark ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200' : 'bg-stone-100 hover:bg-stone-200 border-stone-300 text-stone-700'
            }`}
          >
            <Plus size={12} />
            <span>+50 Rows</span>
          </button>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Showing {visibleRows.length} of {currentTab.rowCount} rows
          </span>

          {lastAutoFill && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`ml-auto flex items-center gap-1 px-2 py-1 rounded-lg border shadow-sm text-[11px] ${
                isDark ? 'bg-zinc-900 border-emerald-500/40 text-zinc-200' : 'bg-emerald-50 border-emerald-300 text-stone-800'
              }`}
            >
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 mr-1">AutoFill:</span>
              {([
                ['auto', 'Smart'],
                ['copy', 'Copy Cells'],
                ['series', 'Fill Series'],
                ['format', 'Format Only'],
              ] as Array<[FillMode, string]>).map(([m, lbl]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleReapplyAutoFillMode(m)}
                  className={`px-1.5 py-0.5 rounded font-medium cursor-pointer ${
                    lastAutoFill.mode === m
                      ? 'bg-emerald-600 text-white'
                      : 'hover:bg-black/10 dark:hover:bg-white/10'
                  }`}
                >
                  {lbl}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setLastAutoFill(null)}
                className="p-0.5 text-zinc-400 hover:text-zinc-200 ml-0.5"
              >
                <X size={11} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 5. MULTI-SHEET TABS BAR + SELECTION SUMMARY */}
      <div
        className={`px-2 sm:px-3 py-1.5 flex items-center justify-between gap-2 border-t shrink-0 min-h-[40px] ${
          isDark ? 'bg-[#12161f] border-zinc-800' : 'bg-stone-100 border-stone-300'
        }`}
        style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="flex items-center gap-1 min-w-0 grow">
          <button
            onClick={handleAddTab}
            title="Add new sheet tab"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
              isDark ? 'hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100' : 'hover:bg-stone-200 text-stone-700'
            }`}
          >
            <Plus size={14} />
          </button>

          <button
            onClick={() => handleDuplicateTab(currentTab.id)}
            title="Duplicate active sheet tab"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
              isDark ? 'hover:bg-zinc-800 text-sky-400 hover:text-sky-300' : 'hover:bg-stone-200 text-sky-600'
            }`}
          >
            <CopyPlus size={14} />
          </button>

          <button
            type="button"
            onClick={() => tabsScrollRef.current?.scrollBy({ left: -200, behavior: 'smooth' })}
            title="Scroll tabs left"
            className="px-1 py-0.5 rounded text-xs text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/40 shrink-0 cursor-pointer"
          >
            ‹
          </button>

          <div ref={tabsScrollRef} className="flex items-center gap-1 overflow-x-auto scrollbar-none min-w-0">
            {workbook.tabs.map((tab) => {
              const isActive = tab.id === currentTab.id;
              return (
                <div
                  key={tab.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setWorkbook((prev) => ({ ...prev, activeTab: tab.id }));
                    setSelectedCell('A2');
                    setCellPicker(null);
                    setStatusFilter('all');
                    setLastAutoFill(null);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setTabMenu({
                      tabId: tab.id,
                      top: Math.max(8, e.clientY - 270),
                      left: Math.max(8, Math.min(e.clientX, window.innerWidth - 220)),
                    });
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setRenamingTabId(tab.id);
                    setRenameTabValue(tab.name);
                  }}
                  className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-medium cursor-pointer transition-all border shrink-0 ${
                    isActive
                      ? isDark
                        ? 'bg-zinc-900 border-emerald-500/60 text-white shadow-xs font-semibold'
                        : 'bg-white border-emerald-600/50 text-stone-900 shadow-xs font-semibold'
                      : isDark
                      ? 'bg-transparent border-transparent hover:bg-zinc-800/80 text-zinc-400 hover:text-white'
                      : 'bg-transparent border-transparent hover:bg-stone-200/80 text-stone-600 hover:text-stone-950'
                  }`}
                >
                  <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: tab.color || '#10b981' }} />
                  {renamingTabId === tab.id ? (
                    <input
                      type="text"
                      value={renameTabValue}
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setRenameTabValue(e.target.value)}
                      onBlur={() => handleRenameTab(tab.id, renameTabValue)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRenameTab(tab.id, renameTabValue);
                        if (e.key === 'Escape') setRenamingTabId(null);
                      }}
                      className="w-28 px-1 py-0 text-xs bg-white dark:bg-zinc-800 border border-emerald-500 rounded outline-hidden"
                    />
                  ) : (
                    <span className="truncate max-w-[140px]">{tab.name}</span>
                  )}
                  {tab.isLocked && <Lock size={10} className="text-amber-500 shrink-0" />}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      setTabMenu({
                        tabId: tab.id,
                        top: Math.max(8, rect.top - 270),
                        left: Math.max(8, Math.min(rect.left, window.innerWidth - 220)),
                      });
                    }}
                    className={`p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 ${
                      isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    <ChevronDown size={11} />
                  </button>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => tabsScrollRef.current?.scrollBy({ left: 200, behavior: 'smooth' })}
            title="Scroll tabs right"
            className="px-1 py-0.5 rounded text-xs text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/40 shrink-0 cursor-pointer"
          >
            ›
          </button>
        </div>

        {/* Live Selection Summary or Brand Badge */}
        <div className="text-[11px] flex items-center gap-2 text-zinc-500 dark:text-zinc-400 shrink-0 pl-2">
          {selectionSummary ? (
            <div className="flex items-center gap-2 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold">
              <span>Count: {selectionSummary.nonEmpty}</span>
              {selectionSummary.numCount > 0 && (
                <>
                  <span>•</span>
                  <span>Sum: {selectionSummary.sum.toLocaleString()}</span>
                  {selectionSummary.avg !== null && (
                    <span className="hidden sm:inline">• Avg: {selectionSummary.avg.toLocaleString()}</span>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="hidden xl:flex items-center gap-2">
              <span>Right-click tab to duplicate</span>
              <span>•</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Agency OS Sheets</span>
            </div>
          )}
        </div>
      </div>

      {/* ==================== PORTAL MENUS & MODALS ==================== */}

      {/* Formula Picker Portal Menu */}
      {typeof document !== 'undefined' &&
        showFxMenu &&
        fxMenuAnchor &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[99998]"
              onClick={() => {
                setShowFxMenu(false);
                setFxMenuAnchor(null);
              }}
            />
            <div
              style={{ position: 'fixed', top: `${fxMenuAnchor.top}px`, left: `${fxMenuAnchor.left}px` }}
              onClick={(e) => e.stopPropagation()}
              className={`fixed w-76 max-h-[65vh] overflow-y-auto rounded-xl border shadow-2xl z-[99999] p-2 ${
                isDark ? 'bg-[#181b22] border-zinc-700 text-zinc-100' : 'bg-white border-stone-200 text-stone-900'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 text-zinc-400 flex items-center justify-between">
                <span>Insert Formula into {selectedCell}</span>
                <span className="text-emerald-500 font-normal normal-case">Click cells to add refs</span>
              </div>
              {FORMULA_CATALOG.map((fn) => (
                <button
                  key={fn.name}
                  type="button"
                  onClick={() => {
                    setShowFxMenu(false);
                    setFxMenuAnchor(null);
                    if (currentTab.isLocked) {
                      toast.error('Sheet is locked');
                      return;
                    }
                    setEditSource('formula');
                    setIsEditing(true);
                    setFormulaValue(fn.template);
                    setEditValue(fn.template);
                    setTimeout(() => formulaInputRef.current?.focus(), 20);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors group ${
                    isDark ? 'hover:bg-zinc-800' : 'hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{fn.name}</span>
                    <code className="text-[10px] text-zinc-400">{fn.syntax}</code>
                  </div>
                  <div className="text-[10.5px] text-zinc-500 dark:text-zinc-400">{fn.desc}</div>
                </button>
              ))}
            </div>
          </>,
          document.body
        )}

      {/* File, Import/Export & Templates Portal Menu */}
      {typeof document !== 'undefined' &&
        showFileMenu &&
        fileMenuAnchor &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[99998]"
              onClick={() => {
                setShowFileMenu(false);
                setFileMenuAnchor(null);
              }}
            />
            <div
              style={{ position: 'fixed', top: `${fileMenuAnchor.top}px`, left: `${fileMenuAnchor.left}px` }}
              onClick={(e) => e.stopPropagation()}
              className={`fixed w-72 max-h-[80vh] overflow-y-auto rounded-xl border shadow-2xl z-[99999] p-2 ${
                isDark ? 'bg-[#181b22] border-zinc-700 text-zinc-100' : 'bg-white border-stone-200 text-stone-900'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 text-zinc-400">
                Sheet Actions
              </div>
              <button
                onClick={() => {
                  handleDuplicateTab(currentTab.id);
                  setShowFileMenu(false);
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                  isDark ? 'hover:bg-zinc-800' : 'hover:bg-stone-100'
                }`}
              >
                <CopyPlus size={13} className="text-sky-500" />
                <span>Duplicate Current Sheet</span>
              </button>
              <button
                onClick={() => {
                  handleExportXlsx();
                  setShowFileMenu(false);
                }}
                disabled={exportingXlsx}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                  isDark ? 'hover:bg-zinc-800 text-emerald-400' : 'hover:bg-stone-100 text-emerald-700'
                }`}
              >
                <Download size={13} />
                <span>Export All Sheets (.xlsx)</span>
              </button>
              <button
                onClick={() => {
                  handleExportCsv();
                  setShowFileMenu(false);
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                  isDark ? 'hover:bg-zinc-800' : 'hover:bg-stone-100'
                }`}
              >
                <Download size={13} />
                <span>Export Current Sheet (.csv)</span>
              </button>
              <label
                className={`cursor-pointer w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                  isDark ? 'hover:bg-zinc-800' : 'hover:bg-stone-100'
                }`}
              >
                <Upload size={13} />
                <span>Import CSV into Current Tab</span>
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => {
                    handleImportCsv(e);
                    setShowFileMenu(false);
                  }}
                  className="hidden"
                />
              </label>

              <div className="h-px bg-stone-200 dark:bg-zinc-800 my-1.5" />
              <div className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 text-zinc-400">
                Add Tab From Template
              </div>
              {Object.entries(TEMPLATES).map(([k, t]) => (
                <button
                  key={k}
                  onClick={() => handleLoadTemplate(k)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors group ${
                    isDark ? 'hover:bg-zinc-800' : 'hover:bg-stone-100'
                  }`}
                >
                  <div className="text-xs font-semibold group-hover:text-emerald-500">{t.title}</div>
                  <div className="text-[10px] text-zinc-400 line-clamp-1">{t.desc}</div>
                </button>
              ))}
              <div className="h-px bg-stone-200 dark:bg-zinc-800 my-1.5" />
              <button
                onClick={handleRestoreMasterSchedule}
                className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-amber-500/10 text-amber-600 dark:text-amber-400 transition-colors flex items-center gap-2 text-xs font-semibold"
              >
                <RotateCcw size={13} />
                <span>Restore Default Social Media Calendar</span>
              </button>
            </div>
          </>,
          document.body
        )}

      {/* Cell Color Pickers */}
      {typeof document !== 'undefined' &&
        showColorPicker === 'bg' &&
        colorPickerAnchor &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[99998]" onClick={() => setShowColorPicker(null)} />
            <div
              style={{ position: 'fixed', top: `${colorPickerAnchor.top}px`, left: `${colorPickerAnchor.left}px` }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-[99999] p-3 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#1a1d24] shadow-2xl w-64"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold">Fill Color ({selectionLabel})</span>
                <button
                  type="button"
                  onClick={() => {
                    updateSelectedRangeFormat({ bg: undefined });
                    setShowColorPicker(null);
                  }}
                  className="text-[11px] text-rose-500 hover:underline"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5 mb-2">
                {PASTEL_BG_PALETTE.map((p) => (
                  <button
                    key={p.name}
                    onClick={() => {
                      updateSelectedRangeFormat({ bg: p.color === 'transparent' ? undefined : p.color });
                      setShowColorPicker(null);
                    }}
                    title={p.name}
                    className="h-6 rounded border border-zinc-300 dark:border-zinc-600"
                    style={{ backgroundColor: p.color }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-10 gap-1">
                {COLOR_PALETTE.map((c, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      updateSelectedRangeFormat({ bg: c });
                      setShowColorPicker(null);
                    }}
                    className="h-4.5 w-4.5 rounded-xs border border-zinc-400/40"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </>,
          document.body
        )}

      {typeof document !== 'undefined' &&
        showColorPicker === 'text' &&
        colorPickerAnchor &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[99998]" onClick={() => setShowColorPicker(null)} />
            <div
              style={{ position: 'fixed', top: `${colorPickerAnchor.top}px`, left: `${colorPickerAnchor.left}px` }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-[99999] p-3 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#1a1d24] shadow-2xl w-64"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold">Text Color ({selectionLabel})</span>
                <button
                  type="button"
                  onClick={() => {
                    updateSelectedRangeFormat({ color: undefined });
                    setShowColorPicker(null);
                  }}
                  className="text-[11px] text-rose-500 hover:underline"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-10 gap-1">
                {COLOR_PALETTE.map((c, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      updateSelectedRangeFormat({ color: c });
                      setShowColorPicker(null);
                    }}
                    className="h-4.5 w-4.5 rounded-xs border border-zinc-400/40"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </>,
          document.body
        )}

      {/* Cell Dropdown Picker Portal */}
      {typeof document !== 'undefined' &&
        cellPicker &&
        currentTab.colDropdowns?.[cellPicker.col] &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[99998]" onClick={() => setCellPicker(null)} />
            <div
              style={{
                position: 'fixed',
                top: `${cellPicker.top}px`,
                left: `${cellPicker.left}px`,
                width: `${cellPicker.width}px`,
              }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-[99999] rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#181c25] shadow-2xl p-2 space-y-1.5"
            >
              <div className="flex items-center justify-between px-1 pb-1 border-b border-stone-100 dark:border-zinc-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Select Option ({cellPicker.cellKey})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const col = cellPicker.col;
                    setCellPicker(null);
                    setDropdownEditorCol(col);
                  }}
                  className="text-[10px] font-semibold text-violet-600 dark:text-violet-400 hover:underline flex items-center gap-0.5"
                >
                  <SlidersHorizontal size={10} /> Customize
                </button>
              </div>

              <div className="max-h-44 overflow-y-auto space-y-1 pr-0.5">
                {currentTab.colDropdowns[cellPicker.col].options.map((opt) => {
                  const clr = opt.color || 'slate';
                  const active = String(currentTab.data[cellPicker.cellKey]?.v || '').toLowerCase() === opt.label.toLowerCase();
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        updateCell(cellPicker.cellKey, { v: opt.label });
                        setCellPicker(null);
                      }}
                      className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-left transition-colors ${
                        active ? 'bg-emerald-500/10' : 'hover:bg-stone-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          isDark ? BADGE_STYLE_MAP[clr].dark : BADGE_STYLE_MAP[clr].light
                        }`}
                      >
                        {opt.label}
                      </span>
                      {active && <Check size={12} className="text-emerald-500" />}
                    </button>
                  );
                })}
              </div>

              {currentTab.colDropdowns[cellPicker.col].allowCustom !== false && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!cellPickerCustom.trim()) return;
                    updateCell(cellPicker.cellKey, { v: cellPickerCustom.trim() });
                    setCellPicker(null);
                  }}
                  className="pt-1 border-t border-stone-100 dark:border-zinc-800 flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={cellPickerCustom}
                    onChange={(e) => setCellPickerCustom(e.target.value)}
                    placeholder="Custom value…"
                    className="grow min-w-0 px-2 py-1 text-xs rounded-md border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 outline-hidden"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-semibold"
                  >
                    Set
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => {
                  updateCell(cellPicker.cellKey, { v: '' });
                  setCellPicker(null);
                }}
                className="w-full text-center text-[11px] text-zinc-400 hover:text-rose-500 py-0.5"
              >
                Clear cell
              </button>
            </div>
          </>,
          document.body
        )}

      {/* Column Header Action Menu */}
      {typeof document !== 'undefined' &&
        colMenu &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[99998]" onClick={() => setColMenu(null)} />
            <div
              style={{ position: 'fixed', top: `${colMenu.top}px`, left: `${colMenu.left}px` }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-[99999] w-56 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#181c25] shadow-2xl p-1.5 text-xs space-y-0.5"
            >
              <button
                onClick={() => {
                  const col = colMenu.col;
                  setRenameColValue(String(currentTab.data[`${col}1`]?.v || ''));
                  setRenamingCol(col);
                  setColMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <Pencil size={13} /> Rename Column ({colMenu.col})
              </button>
              <button
                onClick={() => {
                  const col = colMenu.col;
                  setColMenu(null);
                  setDropdownEditorCol(col);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left text-violet-600 dark:text-violet-400 font-medium"
              >
                <SlidersHorizontal size={13} /> Customize Dropdown
              </button>
              <button
                onClick={() => {
                  handleToggleColumnWrap(colMenu.col);
                  setColMenu(null);
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <span className="flex items-center gap-2">
                  <WrapText size={13} className="text-emerald-500" /> Wrap Column Text
                </span>
                {currentTab.colWrap?.[colMenu.col] && <Check size={12} className="text-emerald-500" />}
              </button>
              <button
                onClick={() => {
                  handleAutoFitColumn(colMenu.col);
                  setColMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <Maximize2 size={13} /> Auto-Fit Width
              </button>
              <div className="h-px bg-stone-200 dark:bg-zinc-800 my-1" />
              <button
                onClick={() => {
                  handleSortColumn(colMenu.col, 'asc');
                  setColMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <ArrowUpDown size={13} /> Sort A → Z
              </button>
              <button
                onClick={() => {
                  handleSortColumn(colMenu.col, 'desc');
                  setColMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <ArrowUpDown size={13} /> Sort Z → A
              </button>
              <div className="h-px bg-stone-200 dark:bg-zinc-800 my-1" />
              <button
                onClick={() => {
                  handleInsertColumn(colMenu.col, false);
                  setColMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <Plus size={13} /> Insert Column Left
              </button>
              <button
                onClick={() => {
                  handleInsertColumn(colMenu.col, true);
                  setColMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <Plus size={13} /> Insert Column Right
              </button>
              {(() => {
                const targetIdx = colIndex(colMenu.col);
                const isMultiCols =
                  selectionRange.endCol > selectionRange.startCol &&
                  targetIdx >= selectionRange.startCol &&
                  targetIdx <= selectionRange.endCol;
                const loCol = isMultiCols ? colLetter(selectionRange.startCol) : colMenu.col;
                const hiCol = isMultiCols ? colLetter(selectionRange.endCol) : colMenu.col;
                const colRangeLabel = isMultiCols ? `${loCol}:${hiCol}` : colMenu.col;
                const loIdx = isMultiCols ? selectionRange.startCol : targetIdx;
                const hiIdx = isMultiCols ? selectionRange.endCol : targetIdx;
                return (
                  <>
                    <button
                      onClick={async () => {
                        const tsvLines: string[] = [];
                        for (let r = 1; r <= currentTab.rowCount; r++) {
                          const colsArr: string[] = [];
                          for (let c = loIdx; c <= hiIdx; c++) {
                            const cell = currentTab.data[`${colLetter(c)}${r}`];
                            colsArr.push(cell?.v !== undefined && cell?.v !== null ? String(cell.v) : '');
                          }
                          tsvLines.push(colsArr.join('\t'));
                        }
                        try {
                          await navigator.clipboard?.writeText(tsvLines.join('\n'));
                        } catch {}
                        setSelectionAnchor(`${colLetter(loIdx)}1`);
                        setSelectionFocus(`${colLetter(hiIdx)}${currentTab.rowCount}`);
                        toast.info(`Copied column${isMultiCols ? 's' : ''} ${colRangeLabel}`);
                        setColMenu(null);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
                    >
                      <span className="flex items-center gap-2">
                        <Copy size={13} /> Copy Column{isMultiCols ? 's' : ''} {colRangeLabel}
                      </span>
                      <kbd className="text-[10px] text-zinc-400">Ctrl+C</kbd>
                    </button>
                    <button
                      onClick={() => {
                        handleClearColumnsData(loIdx, hiIdx);
                        setColMenu(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-amber-500/15 text-amber-600 dark:text-amber-400 text-left"
                    >
                      <X size={13} /> Clear Data ({colRangeLabel})
                    </button>
                    <button
                      onClick={() => {
                        handleDeleteColumns(loIdx, hiIdx);
                        setColMenu(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 text-left font-medium"
                    >
                      <Trash2 size={13} /> Delete Column{isMultiCols ? 's' : ''} {colRangeLabel}
                    </button>
                  </>
                );
              })()}
            </div>
          </>,
          document.body
        )}

      {/* Right-Click Context Menu */}
      {typeof document !== 'undefined' &&
        contextMenu &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[99998]" onClick={() => setContextMenu(null)} />
            <div
              style={{ position: 'fixed', top: `${contextMenu.top}px`, left: `${contextMenu.left}px` }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-[99999] w-56 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#181c25] shadow-2xl p-1.5 text-xs space-y-0.5"
            >
              <button
                onClick={() => {
                  handleCopyRange(false);
                  setContextMenu(null);
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <span className="flex items-center gap-2">
                  <Copy size={13} /> Copy ({selectionLabel})
                </span>
                <kbd className="text-[10px] text-zinc-400">Ctrl+C</kbd>
              </button>
              <button
                onClick={() => {
                  handleCopyRange(true);
                  setContextMenu(null);
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <span className="flex items-center gap-2">
                  <Scissors size={13} /> Cut
                </span>
                <kbd className="text-[10px] text-zinc-400">Ctrl+X</kbd>
              </button>
              <button
                onClick={() => {
                  handlePasteRange(false);
                  setContextMenu(null);
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <span className="flex items-center gap-2">
                  <ClipboardPaste size={13} /> Paste
                </span>
                <kbd className="text-[10px] text-zinc-400">Ctrl+V</kbd>
              </button>
              <button
                onClick={() => {
                  handlePasteRange(true);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <ClipboardPaste size={13} /> Paste Values Only
              </button>
              <button
                onClick={() => {
                  handleFillDown();
                  setContextMenu(null);
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left text-emerald-600 dark:text-emerald-400"
              >
                <span className="flex items-center gap-2">
                  <ArrowDownToLine size={13} /> Fill Down
                </span>
                <kbd className="text-[10px] text-zinc-400">Ctrl+D</kbd>
              </button>
              <button
                onClick={() => {
                  handleToggleSelectionWrap();
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <WrapText size={13} /> Toggle Text Wrap
              </button>
              <button
                onClick={() => {
                  updateSelectedRangeFormat({ v: '', f: undefined });
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <X size={13} /> Clear Contents
              </button>
              <div className="h-px bg-stone-200 dark:bg-zinc-800 my-1" />
              <button
                onClick={() => {
                  handleInsertRow(true, contextMenu.row);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <Plus size={13} /> Insert Row Above
              </button>
              <button
                onClick={() => {
                  handleInsertRow(false, contextMenu.row);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <Plus size={13} /> Insert Row Below
              </button>
              <button
                onClick={() => {
                  handleDuplicateRow(contextMenu.row);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <CopyPlus size={13} /> Duplicate Row {contextMenu.row}
              </button>
              <button
                onClick={() => {
                  handleDeleteRow(contextMenu.row);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 text-left"
              >
                <Trash2 size={13} />{' '}
                {selectionRange.endRow > selectionRange.startRow &&
                contextMenu.row >= selectionRange.startRow &&
                contextMenu.row <= selectionRange.endRow
                  ? `Delete Rows ${selectionRange.startRow}–${selectionRange.endRow}`
                  : `Delete Row ${contextMenu.row}`}
              </button>
              <div className="h-px bg-stone-200 dark:bg-zinc-800 my-1" />
              <button
                onClick={() => {
                  const col = contextMenu.col;
                  setContextMenu(null);
                  setDropdownEditorCol(col);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left text-violet-600 dark:text-violet-400 font-medium"
              >
                <SlidersHorizontal size={13} /> Customize Col {contextMenu.col} Dropdown
              </button>
            </div>
          </>,
          document.body
        )}

      {/* Tab Options Menu */}
      {typeof document !== 'undefined' &&
        tabMenu &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[99998]" onClick={() => setTabMenu(null)} />
            <div
              style={{ position: 'fixed', top: `${tabMenu.top}px`, left: `${tabMenu.left}px` }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-[99999] w-56 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#181c25] shadow-2xl p-2 text-xs space-y-1"
            >
              <button
                onClick={() => {
                  const t = workbook.tabs.find((x) => x.id === tabMenu.tabId);
                  if (t) {
                    setRenamingTabId(t.id);
                    setRenameTabValue(t.name);
                  }
                  setTabMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <Pencil size={13} /> Rename Sheet
              </button>
              <button
                onClick={() => {
                  handleDuplicateTab(tabMenu.tabId);
                  setTabMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left text-sky-600 dark:text-sky-400 font-medium"
              >
                <CopyPlus size={13} /> Duplicate Sheet
              </button>
              <div className="flex gap-1">
                <button
                  onClick={() => {
                    handleMoveTab(tabMenu.tabId, -1);
                    setTabMenu(null);
                  }}
                  className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800"
                >
                  <ArrowLeft size={12} /> Move Left
                </button>
                <button
                  onClick={() => {
                    handleMoveTab(tabMenu.tabId, 1);
                    setTabMenu(null);
                  }}
                  className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800"
                >
                  Move Right <ArrowRight size={12} />
                </button>
              </div>
              <button
                onClick={() => {
                  handleToggleLock(tabMenu.tabId);
                  setTabMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <Lock size={13} /> Toggle Lock
              </button>
              <div className="px-2 py-1">
                <div className="text-[10px] font-semibold text-zinc-400 mb-1.5">Tab Accent Color</div>
                <div className="flex flex-wrap gap-1.5">
                  {TAB_ACCENT_COLORS.map((clr) => (
                    <button
                      key={clr}
                      onClick={() => {
                        handleSetTabColor(tabMenu.tabId, clr);
                        setTabMenu(null);
                      }}
                      className="w-4 h-4 rounded-full border border-white/20 hover:scale-110 transition-transform"
                      style={{ backgroundColor: clr }}
                    />
                  ))}
                </div>
              </div>
              {workbook.tabs.length > 1 && (
                <>
                  <div className="h-px bg-stone-200 dark:bg-zinc-800 my-1" />
                  <button
                    onClick={() => {
                      handleDeleteTab(tabMenu.tabId);
                      setTabMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 text-left"
                  >
                    <Trash2 size={13} /> Delete Sheet
                  </button>
                </>
              )}
            </div>
          </>,
          document.body
        )}

      {/* Customize Sheet Modal (More Customization Options) */}
      {typeof document !== 'undefined' &&
        showCustomizeSheet &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/55 p-3 sm:p-4"
            onClick={() => setShowCustomizeSheet(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              data-modal="true"
              className="w-full max-w-xl rounded-2xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#161a23] p-4 sm:p-5 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold flex items-center gap-2">
                    <Settings2 size={16} className="text-emerald-500" />
                    Customize "{currentTab.name}"
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Adjust layout density, text wrapping, freeze panes, gridlines, and add calendar columns.
                  </p>
                </div>
                <button
                  onClick={() => setShowCustomizeSheet(false)}
                  className="p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Display & Layout Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <label className="flex items-center justify-between p-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 cursor-pointer">
                  <span>
                    <strong className="block">Wrap All Text in Sheet</strong>
                    <small className="text-zinc-400">Auto-expand rows for multi-line cells</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(currentTab.wrapAll)}
                    onChange={(e) => updateTabSettings({ wrapAll: e.target.checked })}
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 cursor-pointer">
                  <span>
                    <strong className="block">Alternating Row Colors</strong>
                    <small className="text-zinc-400">Subtle zebra striping for readability</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(currentTab.stripedRows)}
                    onChange={(e) => updateTabSettings({ stripedRows: e.target.checked })}
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 cursor-pointer">
                  <span>
                    <strong className="block">Freeze Header Row (Row 1)</strong>
                    <small className="text-zinc-400">Keep column titles visible on scroll</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={currentTab.frozenHeader !== false}
                    onChange={(e) => updateTabSettings({ frozenHeader: e.target.checked })}
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 cursor-pointer">
                  <span>
                    <strong className="block">Freeze First Column (Col A)</strong>
                    <small className="text-zinc-400">Pin Date column on horizontal scroll</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(currentTab.frozenFirstCol)}
                    onChange={(e) => updateTabSettings({ frozenFirstCol: e.target.checked })}
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 cursor-pointer">
                  <span>
                    <strong className="block">Show Cell Gridlines</strong>
                    <small className="text-zinc-400">Toggle grid borders across sheet</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={currentTab.showGridlines !== false}
                    onChange={(e) => updateTabSettings({ showGridlines: e.target.checked })}
                  />
                </label>

                <div className="flex items-center justify-between p-2.5 rounded-xl border border-stone-200 dark:border-zinc-700">
                  <span>
                    <strong className="block">Default Font Size</strong>
                    <small className="text-zinc-400">Base text size for cells</small>
                  </span>
                  <select
                    value={currentTab.defaultFontSize || 14}
                    onChange={(e) => updateTabSettings({ defaultFontSize: Number(e.target.value) })}
                    className="px-2 py-1 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900"
                  >
                    {[10, 11, 12, 13, 14, 15, 16].map((s) => (
                      <option key={s} value={s}>
                        {s}px
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row Density */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold block">Row Height Density</label>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {([
                    ['compact', 'Compact (26px)'],
                    ['standard', 'Standard (30px)'],
                    ['comfortable', 'Comfortable (42px)'],
                  ] as const).map(([key, lbl]) => {
                    const active = (currentTab.rowDensity || 'standard') === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => updateTabSettings({ rowDensity: key })}
                        className={`py-2 px-3 rounded-xl border font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick-Add Social Media Calendar Columns */}
              <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-zinc-800">
                <div className="text-xs font-semibold">Quick-Add Social Media Calendar Columns</div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Click any preset below to insert it right after the last active column.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_ADD_COLUMNS.map((colPreset) => (
                    <button
                      key={colPreset.title}
                      type="button"
                      disabled={currentTab.isLocked}
                      onClick={() => {
                        const lastCol = colLetter(Math.max(0, currentTab.colCount - 1));
                        handleInsertColumn(lastCol, true, colPreset);
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-stone-200 dark:border-zinc-700 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                    >
                      + {colPreset.title}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sheet Tab Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    handleDuplicateTab(currentTab.id);
                    setShowCustomizeSheet(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <CopyPlus size={13} /> Duplicate "{currentTab.name}"
                </button>
                <button
                  type="button"
                  onClick={() => setShowCustomizeSheet(false)}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Rename Column Modal */}
      {typeof document !== 'undefined' &&
        renamingCol &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/50 p-4" onClick={() => setRenamingCol(null)}>
            <div
              onClick={(e) => e.stopPropagation()}
              data-modal="true"
              className="w-full max-w-sm rounded-2xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#161a23] p-5 shadow-2xl space-y-4"
            >
              <h3 className="text-sm font-bold">Rename Column {renamingCol}</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateCell(`${renamingCol}1`, {
                    v: renameColValue,
                    bold: true,
                    bg: '#f1f5f9',
                    align: 'center',
                  });
                  setRenamingCol(null);
                }}
                className="space-y-3"
              >
                <input
                  type="text"
                  value={renameColValue}
                  autoFocus
                  onChange={(e) => setRenameColValue(e.target.value)}
                  placeholder="Column header title"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 outline-hidden"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setRenamingCol(null)} className="px-3 py-1.5 text-xs rounded-lg border border-stone-300 dark:border-zinc-700">
                    Cancel
                  </button>
                  <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white">
                    Save Header
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Customize Dropdown Modal */}
      {typeof document !== 'undefined' &&
        dropdownEditorCol &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/55 p-3 sm:p-4" onClick={() => setDropdownEditorCol(null)}>
            <div
              onClick={(e) => e.stopPropagation()}
              data-modal="true"
              className="w-full max-w-lg rounded-2xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#161a23] p-4 sm:p-5 shadow-2xl space-y-4 max-h-[88vh] flex flex-col"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold flex items-center gap-2">
                    <SlidersHorizontal size={16} className="text-violet-500" />
                    Customize Column Dropdown
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Add, edit, color-code, reorder, or remove dropdown choices for any column.
                  </p>
                </div>
                <button onClick={() => setDropdownEditorCol(null)} className="p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800">
                  <X size={16} />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold shrink-0">Target Column:</label>
                <select
                  value={dropdownEditorCol}
                  onChange={(e) => setDropdownEditorCol(e.target.value)}
                  className="grow px-2.5 py-1.5 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900"
                >
                  {columnHeaders.map((c) => (
                    <option key={c.col} value={c.col}>
                      {c.col} — {c.label} {currentTab.colDropdowns?.[c.col] ? '(Dropdown active)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-zinc-400 mr-1">Presets:</span>
                {Object.entries(DROPDOWN_PRESETS).map(([pk, preset]) => (
                  <button
                    key={pk}
                    type="button"
                    onClick={() =>
                      updateColumnDropdown(dropdownEditorCol, {
                        options: [...preset.options],
                        allowCustom: true,
                      })
                    }
                    className="px-2 py-1 rounded-md text-[11px] font-medium bg-violet-500/10 text-violet-600 dark:text-violet-300 hover:bg-violet-500/20"
                  >
                    + {preset.name}
                  </button>
                ))}
                {activeColConfig && (
                  <button
                    type="button"
                    onClick={() => updateColumnDropdown(dropdownEditorCol, null)}
                    className="px-2 py-1 rounded-md text-[11px] font-medium bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 ml-auto"
                  >
                    Disable Dropdown
                  </button>
                )}
              </div>

              <div className="grow overflow-y-auto space-y-2 border rounded-xl p-3 border-stone-200 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-900/40 min-h-[120px]">
                {!activeColConfig || activeColConfig.options.length === 0 ? (
                  <div className="text-center py-6 text-xs text-zinc-400">
                    No dropdown configured on Column {dropdownEditorCol}. Pick a preset above or add your first option below.
                  </div>
                ) : (
                  activeColConfig.options.map((opt, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-1.5 rounded-lg bg-white dark:bg-zinc-800/80 border border-stone-200 dark:border-zinc-700"
                    >
                      <select
                        value={opt.color || 'slate'}
                        onChange={(e) => {
                          const next = [...activeColConfig.options];
                          next[idx] = { ...opt, color: e.target.value as BadgeColor };
                          updateColumnDropdown(dropdownEditorCol, { ...activeColConfig, options: next });
                        }}
                        className="text-[11px] px-1.5 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-transparent"
                      >
                        {BADGE_COLORS.map((bc) => (
                          <option key={bc} value={bc}>
                            {bc}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={opt.label}
                        onChange={(e) => {
                          const next = [...activeColConfig.options];
                          next[idx] = { ...opt, label: e.target.value };
                          updateColumnDropdown(dropdownEditorCol, { ...activeColConfig, options: next });
                        }}
                        className="grow min-w-0 px-2 py-1 text-xs rounded border border-stone-200 dark:border-zinc-700 bg-transparent outline-hidden"
                      />

                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const next = [...activeColConfig.options];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          updateColumnDropdown(dropdownEditorCol, { ...activeColConfig, options: next });
                        }}
                        className="p-1 text-zinc-400 hover:text-zinc-200 disabled:opacity-30"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === activeColConfig.options.length - 1}
                        onClick={() => {
                          const next = [...activeColConfig.options];
                          [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                          updateColumnDropdown(dropdownEditorCol, { ...activeColConfig, options: next });
                        }}
                        className="p-1 text-zinc-400 hover:text-zinc-200 disabled:opacity-30"
                      >
                        <ArrowDown size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = activeColConfig.options.filter((_, i) => i !== idx);
                          updateColumnDropdown(dropdownEditorCol, { ...activeColConfig, options: next });
                        }}
                        className="p-1 text-rose-500 hover:bg-rose-500/10 rounded"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = newOptionLabel.trim();
                  if (!clean) return;
                  const existing = activeColConfig?.options || [];
                  updateColumnDropdown(dropdownEditorCol, {
                    options: [...existing, { label: clean, color: newOptionColor }],
                    allowCustom: activeColConfig?.allowCustom ?? true,
                  });
                  setNewOptionLabel('');
                }}
                className="flex items-center gap-2"
              >
                <select
                  value={newOptionColor}
                  onChange={(e) => setNewOptionColor(e.target.value as BadgeColor)}
                  className="px-2 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900"
                >
                  {BADGE_COLORS.map((bc) => (
                    <option key={bc} value={bc}>
                      {bc}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newOptionLabel}
                  onChange={(e) => setNewOptionLabel(e.target.value)}
                  placeholder="New dropdown option (e.g. Ready to Post)"
                  className="grow min-w-0 px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 outline-hidden"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0"
                >
                  + Add
                </button>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Dynamic "+ Add Record" Modal */}
      {typeof document !== 'undefined' &&
        showAddRecord &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/55 p-3 sm:p-4" onClick={() => setShowAddRecord(false)}>
            <div
              onClick={(e) => e.stopPropagation()}
              data-modal="true"
              className="w-full max-w-xl rounded-2xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#161a23] p-4 sm:p-5 shadow-2xl space-y-4 max-h-[88vh] flex flex-col"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold">Add Record to {currentTab.name}</h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Fill in fields below — it will be added directly to the next open row.
                  </p>
                </div>
                <button onClick={() => setShowAddRecord(false)} className="p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800">
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveNewRecord} className="grow overflow-y-auto space-y-3 pr-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {columnHeaders
                    .filter((h) => currentTab.data[`${h.col}1`]?.v)
                    .map(({ col, label }) => {
                      const dd = currentTab.colDropdowns?.[col];
                      const isDate = label.toLowerCase().includes('date');
                      return (
                        <div key={col} className={label.toLowerCase().includes('title') || label.toLowerCase().includes('script') || label.toLowerCase().includes('note') ? 'sm:col-span-2' : ''}>
                          <label className="block text-[11px] font-semibold text-stone-600 dark:text-zinc-300 mb-1">
                            {label}
                          </label>
                          {dd ? (
                            <select
                              value={newRecordValues[col] || ''}
                              onChange={(e) => setNewRecordValues((prev) => ({ ...prev, [col]: e.target.value }))}
                              className="w-full px-2.5 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900"
                            >
                              <option value="">-- Select --</option>
                              {dd.options.map((o) => (
                                <option key={o.label} value={o.label}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type={isDate ? 'date' : 'text'}
                              value={newRecordValues[col] || ''}
                              onChange={(e) => setNewRecordValues((prev) => ({ ...prev, [col]: e.target.value }))}
                              placeholder={`Enter ${label}`}
                              className="w-full px-2.5 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 outline-hidden"
                            />
                          )}
                        </div>
                      );
                    })}
                </div>

                <div className="pt-3 flex justify-end gap-2 border-t border-stone-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setShowAddRecord(false)}
                    className="px-4 py-2 text-xs font-medium rounded-lg border border-stone-300 dark:border-zinc-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    Add to Sheet
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
