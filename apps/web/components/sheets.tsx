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
  DollarSign,
  Percent,
  Search,
  Check,
  ChevronDown,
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
} from 'lucide-react';
import { api } from '@/lib/api';
import { useTheme } from './ThemeProvider';
import { toast } from 'sonner';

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

interface CellFormat {
  v?: string | number;
  f?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  bg?: string;
  align?: 'left' | 'center' | 'right';
  format?: 'text' | 'currency' | 'percent' | 'number';
  fontSize?: number;
}

interface SheetTab {
  id: string;
  name: string;
  color?: string;
  rowCount: number;
  colCount: number;
  colWidths: Record<string, number>;
  colDropdowns?: Record<string, ColumnDropdownConfig>;
  frozenHeader?: boolean;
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
};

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

function colLetter(idx: number): string {
  let letter = '';
  let n = idx;
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
}

function colIndex(col: string): number {
  let index = 0;
  for (let i = 0; i < col.length; i++) {
    index = index * 26 + (col.charCodeAt(i) - 64);
  }
  return index - 1;
}

function parseCellCoord(coord: string): { col: string; row: number } {
  const match = coord.match(/^([A-Z]+)(\d+)$/);
  if (!match) return { col: 'A', row: 1 };
  return { col: match[1], row: parseInt(match[2], 10) };
}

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

  // Selection, Editing, Clipboard & History
  const [selectedCell, setSelectedCell] = useState<string>('A2');
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState('');
  const [formulaValue, setFormulaValue] = useState('');
  const [copiedCell, setCopiedCell] = useState<CellFormat | null>(null);
  const [history, setHistory] = useState<WorkbookData[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'posted' | 'done' | 'pending' | 'in_progress'>('all');
  const [hideEmptyRows, setHideEmptyRows] = useState(false);

  // Popovers & Modals
  const [showTemplates, setShowTemplates] = useState(false);
  const [templatesAnchor, setTemplatesAnchor] = useState<{ top: number; left: number } | null>(null);
  const [showColorPicker, setShowColorPicker] = useState<'text' | 'bg' | null>(null);
  const [colorPickerAnchor, setColorPickerAnchor] = useState<{ top: number; left: number } | null>(null);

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

  // Resize state
  const [resizingCol, setResizingCol] = useState<string | null>(null);
  const [resizeStartX, setResizeStartX] = useState(0);
  const [resizeStartWidth, setResizeStartWidth] = useState(100);
  const [exportingXlsx, setExportingXlsx] = useState(false);

  const gridContainerRef = useRef<HTMLDivElement>(null);
  const cellInputRef = useRef<HTMLInputElement>(null);
  const formulaInputRef = useRef<HTMLInputElement>(null);
  const tabsScrollRef = useRef<HTMLDivElement>(null);

  // Close floating popovers on outside click / resize
  useEffect(() => {
    const closePopovers = () => {
      setShowColorPicker(null);
      setColorPickerAnchor(null);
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
  }, [isFullscreen, isEditing, dropdownEditorCol, showAddRecord, renamingCol]);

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
    }
  }, [historyIdx, history]);

  const handleRedo = useCallback(() => {
    if (historyIdx < history.length - 1) {
      const next = history[historyIdx + 1];
      setHistoryIdx(historyIdx + 1);
      setWorkbook(next);
      setSaveStatus('dirty');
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

  // Formula Evaluation Engine
  const evaluateFormula = useCallback(
    (expr: string, visited = new Set<string>()): string | number => {
      if (!expr.startsWith('=')) return expr;
      const cleanExpr = expr.substring(1).trim().toUpperCase();

      const sumMatch = cleanExpr.match(/^SUM\(([^)]+)\)$/);
      if (sumMatch) {
        const range = sumMatch[1];
        if (range.includes(':')) {
          const [start, end] = range.split(':');
          const pStart = parseCellCoord(start.trim());
          const pEnd = parseCellCoord(end.trim());
          let sum = 0;
          const startCol = colIndex(pStart.col);
          const endCol = colIndex(pEnd.col);
          for (let c = Math.min(startCol, endCol); c <= Math.max(startCol, endCol); c++) {
            const cLetter = colLetter(c);
            for (let r = Math.min(pStart.row, pEnd.row); r <= Math.max(pStart.row, pEnd.row); r++) {
              const key = `${cLetter}${r}`;
              if (!visited.has(key)) {
                visited.add(key);
                const cell = currentTab.data[key];
                if (cell && cell.v !== undefined) {
                  const val =
                    typeof cell.v === 'string' && cell.v.startsWith('=')
                      ? Number(evaluateFormula(cell.v, visited))
                      : Number(String(cell.v).replace(/[^0-9.-]+/g, ''));
                  if (!isNaN(val)) sum += val;
                }
              }
            }
          }
          return sum;
        }
      }

      const avgMatch = cleanExpr.match(/^AVERAGE\(([^)]+)\)$/);
      if (avgMatch) {
        const [start, end] = avgMatch[1].split(':');
        if (start && end) {
          const pStart = parseCellCoord(start.trim());
          const pEnd = parseCellCoord(end.trim());
          let sum = 0;
          let count = 0;
          for (let r = Math.min(pStart.row, pEnd.row); r <= Math.max(pStart.row, pEnd.row); r++) {
            const cell = currentTab.data[`${pStart.col}${r}`];
            if (cell?.v !== undefined) {
              const val = Number(String(cell.v).replace(/[^0-9.-]+/g, ''));
              if (!isNaN(val)) {
                sum += val;
                count++;
              }
            }
          }
          return count > 0 ? (sum / count).toFixed(2) : 0;
        }
      }

      const countMatch = cleanExpr.match(/^COUNT\(([^)]+)\)$/);
      if (countMatch) {
        const [start, end] = countMatch[1].split(':');
        if (start && end) {
          const pStart = parseCellCoord(start.trim());
          const pEnd = parseCellCoord(end.trim());
          let count = 0;
          for (let r = Math.min(pStart.row, pEnd.row); r <= Math.max(pStart.row, pEnd.row); r++) {
            const val = currentTab.data[`${pStart.col}${r}`]?.v;
            if (val !== undefined && val !== '') count++;
          }
          return count;
        }
      }

      try {
        const replaced = cleanExpr.replace(/([A-Z]+\d+)/g, (match) => {
          const cell = currentTab.data[match];
          if (!cell || cell.v === undefined) return '0';
          const n = Number(String(cell.v).replace(/[^0-9.-]+/g, ''));
          return isNaN(n) ? '0' : String(n);
        });
        if (/^[0-9+\-*/().\s]+$/.test(replaced)) {
          const res = Function(`"use strict"; return (${replaced});`)();
          return typeof res === 'number' ? (Number.isInteger(res) ? res : res.toFixed(2)) : res;
        }
      } catch {}

      return expr;
    },
    [currentTab]
  );

  const getCellDisplay = useCallback(
    (cell?: CellFormat): string => {
      if (!cell || cell.v === undefined || cell.v === null) return '';
      const raw = String(cell.v);
      if (raw.startsWith('=')) {
        const evaluated = evaluateFormula(raw);
        if (cell.format === 'currency') return `$${Number(evaluated).toLocaleString()}`;
        if (cell.format === 'percent') return `${Number(evaluated)}%`;
        return String(evaluated);
      }
      if (cell.format === 'currency') {
        const n = Number(raw.replace(/[^0-9.-]+/g, ''));
        return !isNaN(n) ? `$${n.toLocaleString()}` : raw;
      }
      if (cell.format === 'percent') {
        const n = Number(raw.replace(/[^0-9.-]+/g, ''));
        return !isNaN(n) ? `${n}%` : raw;
      }
      return raw;
    },
    [evaluateFormula]
  );

  const resolveCellStyles = useCallback(
    (cell: CellFormat | undefined, isMatch: boolean, isHeaderRow: boolean) => {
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
      }

      if (isMatch) {
        bg = isDark ? '#713f12' : '#fef08a';
        color = isDark ? '#fef08a' : '#854d0e';
      }

      return {
        backgroundColor: bg || undefined,
        color: color || undefined,
        fontWeight: cell?.bold || isHeaderRow ? '700' : undefined,
        fontStyle: cell?.italic ? 'italic' : undefined,
        textDecoration: [
          cell?.underline ? 'underline' : '',
          cell?.strike ? 'line-through' : '',
        ]
          .filter(Boolean)
          .join(' ') || undefined,
        textAlign: cell?.align || 'left',
        fontSize: cell?.fontSize ? `${cell.fontSize}px` : undefined,
      };
    },
    [isDark]
  );

  // Sync formula bar when selection changes
  useEffect(() => {
    const cell = currentTab.data[selectedCell];
    const val = cell?.v !== undefined ? String(cell.v) : '';
    setFormulaValue(val);
    setEditValue(val);
  }, [selectedCell, currentTab]);

  const updateCell = useCallback(
    (cellKey: string, updates: Partial<CellFormat>) => {
      if (currentTab.isLocked) {
        toast.error('Sheet is locked', {
          description: 'Unlock this sheet tab from the top toolbar to make changes.',
        });
        return;
      }
      const newTabs = workbook.tabs.map((tab) => {
        if (tab.id !== currentTab.id) return tab;
        const currentCell = tab.data[cellKey] || {};
        return {
          ...tab,
          data: {
            ...tab.data,
            [cellKey]: { ...currentCell, ...updates },
          },
        };
      });
      pushState({ ...workbook, tabs: newTabs });
    },
    [workbook, currentTab, pushState]
  );

  const commitEdit = useCallback(
    (val: string) => {
      setIsEditing(false);
      if (currentTab.isLocked) return;
      updateCell(selectedCell, { v: val });
    },
    [selectedCell, updateCell, currentTab.isLocked]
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

      // Ignore pure placeholder/separator rows (only dates/days/dashes)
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

  // Column headers map (for dropdown editor & Add Record modal)
  const columnHeaders = useMemo(() => {
    const cols: Array<{ col: string; label: string }> = [];
    for (let c = 0; c < currentTab.colCount; c++) {
      const col = colLetter(c);
      const headerVal = String(currentTab.data[`${col}1`]?.v || '').trim();
      cols.push({ col, label: headerVal || `Column ${col}` });
    }
    return cols;
  }, [currentTab]);

  // Open cell dropdown picker
  const openCellPicker = useCallback(
    (cellKey: string, col: string, el: HTMLElement) => {
      if (currentTab.isLocked) {
        toast.error('Sheet is locked', { description: 'Unlock this sheet tab to edit.' });
        return;
      }
      const rect = el.getBoundingClientRect();
      const pickerWidth = Math.max(210, rect.width);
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
      const popupWidth = 240;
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
    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id ? { ...tab, rowCount: tab.rowCount + count } : tab
    );
    pushState({ ...workbook, tabs: newTabs });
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
          newData[`${p.col}${row + 1}`] = { ...val };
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

  const handleDeleteRow = (targetRowNum?: number) => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    const row = targetRowNum ?? parseCellCoord(selectedCell).row;
    const newData: Record<string, CellFormat> = {};
    Object.entries(currentTab.data).forEach(([key, val]) => {
      const p = parseCellCoord(key);
      if (p.row < row) {
        newData[key] = val;
      } else if (p.row > row) {
        newData[`${p.col}${p.row - 1}`] = val;
      }
    });
    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id
        ? { ...tab, rowCount: Math.max(10, tab.rowCount - 1), data: newData }
        : tab
    );
    pushState({ ...workbook, tabs: newTabs });
    toast.success(`Row ${row} deleted`);
  };

  // Column operations (Insert, Delete, Sort, Rename)
  const handleInsertColumn = (atCol: string, after = true) => {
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
    newData[`${colLetter(insertIdx)}1`] = {
      v: 'New Column',
      bold: true,
      bg: '#f1f5f9',
      align: 'center',
    };

    const newWidths: Record<string, number> = {};
    Object.entries(currentTab.colWidths || {}).forEach(([c, w]) => {
      const cIdx = colIndex(c);
      newWidths[cIdx >= insertIdx ? colLetter(cIdx + 1) : c] = w;
    });
    newWidths[colLetter(insertIdx)] = 140;

    const newDropdowns: Record<string, ColumnDropdownConfig> = {};
    Object.entries(currentTab.colDropdowns || {}).forEach(([c, cfg]) => {
      const cIdx = colIndex(c);
      newDropdowns[cIdx >= insertIdx ? colLetter(cIdx + 1) : c] = cfg;
    });

    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id
        ? {
            ...tab,
            colCount: tab.colCount + 1,
            colWidths: newWidths,
            colDropdowns: newDropdowns,
            data: newData,
          }
        : tab
    );
    pushState({ ...workbook, tabs: newTabs });
    toast.success(`Inserted column ${colLetter(insertIdx)}`);
  };

  const handleDeleteColumn = (targetCol: string) => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    if (currentTab.colCount <= 2) {
      toast.error('Sheet must have at least 2 columns');
      return;
    }
    const delIdx = colIndex(targetCol);
    const newData: Record<string, CellFormat> = {};
    Object.entries(currentTab.data).forEach(([key, val]) => {
      const p = parseCellCoord(key);
      const cIdx = colIndex(p.col);
      if (cIdx < delIdx) {
        newData[key] = val;
      } else if (cIdx > delIdx) {
        newData[`${colLetter(cIdx - 1)}${p.row}`] = val;
      }
    });

    const newWidths: Record<string, number> = {};
    Object.entries(currentTab.colWidths || {}).forEach(([c, w]) => {
      const cIdx = colIndex(c);
      if (cIdx < delIdx) newWidths[c] = w;
      else if (cIdx > delIdx) newWidths[colLetter(cIdx - 1)] = w;
    });

    const newDropdowns: Record<string, ColumnDropdownConfig> = {};
    Object.entries(currentTab.colDropdowns || {}).forEach(([c, cfg]) => {
      const cIdx = colIndex(c);
      if (cIdx < delIdx) newDropdowns[c] = cfg;
      else if (cIdx > delIdx) newDropdowns[colLetter(cIdx - 1)] = cfg;
    });

    const newTabs = workbook.tabs.map((tab) =>
      tab.id === currentTab.id
        ? {
            ...tab,
            colCount: tab.colCount - 1,
            colWidths: newWidths,
            colDropdowns: newDropdowns,
            data: newData,
          }
        : tab
    );
    pushState({ ...workbook, tabs: newTabs });
    setSelectedCell('A1');
    toast.success(`Deleted column ${targetCol}`);
  };

  const handleSortColumn = (col: string, direction: 'asc' | 'desc') => {
    if (currentTab.isLocked) {
      toast.error('Sheet is locked');
      return;
    }
    // Keep row 1 (header) fixed; sort non-empty rows >= 2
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
      const vA = String(currentTab.data[`${col}${rA}`]?.v || '').trim().toLowerCase();
      const vB = String(currentTab.data[`${col}${rB}`]?.v || '').trim().toLowerCase();
      if (!vA && !vB) return 0;
      if (!vA) return 1;
      if (!vB) return -1;
      const cmp = vA.localeCompare(vB, undefined, { numeric: true });
      return direction === 'asc' ? cmp : -cmp;
    });

    const newData: Record<string, CellFormat> = {};
    // Preserve row 1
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
    // Find first empty row >= 2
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

  // Tab operations (Add, Rename, Color, Duplicate, Lock, Delete)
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
    const src = workbook.tabs.find((t) => t.id === tabId);
    if (!src) return;
    const copy: SheetTab = {
      ...JSON.parse(JSON.stringify(src)),
      id: `tab_${Date.now()}`,
      name: `${src.name} (Copy)`,
      isLocked: false,
    };
    pushState({
      ...workbook,
      activeTab: copy.id,
      tabs: [...workbook.tabs, copy],
    });
    toast.success(`Duplicated "${src.name}"`);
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
    if (currentTab.isLocked) {
      toast.error('Unlock this sheet tab before loading a template.');
      return;
    }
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
    setShowTemplates(false);
    toast.success(`Added new tab from template: ${tmpl.title}`);
  };

  const handleRestoreMasterSchedule = async () => {
    setShowTemplates(false);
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

  // Import CSV (with full RFC-4180 multi-line/quote support)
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

      if (showTemplates || showSearch || dropdownEditorCol || showAddRecord) {
        if (e.key === 'Escape') {
          setShowTemplates(false);
          setShowSearch(false);
        }
        return;
      }

      const { col, row } = parseCellCoord(selectedCell);
      const cIdx = colIndex(col);

      if (isEditing) {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitEdit(editValue);
          setSelectedCell(`${col}${Math.min(row + 1, currentTab.rowCount)}`);
        } else if (e.key === 'Tab') {
          e.preventDefault();
          commitEdit(editValue);
          setSelectedCell(`${colLetter(Math.min(cIdx + 1, currentTab.colCount - 1))}${row}`);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setIsEditing(false);
          const cell = currentTab.data[selectedCell];
          setEditValue(cell?.v !== undefined ? String(cell.v) : '');
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedCell(`${col}${Math.min(row + 1, currentTab.rowCount)}`);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedCell(`${col}${Math.max(row - 1, 1)}`);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelectedCell(`${colLetter(Math.min(cIdx + 1, currentTab.colCount - 1))}${row}`);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedCell(`${colLetter(Math.max(cIdx - 1, 0))}${row}`);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (currentTab.isLocked) {
          toast.error('Sheet is locked');
          return;
        }
        setIsEditing(true);
        setTimeout(() => cellInputRef.current?.focus({ preventScroll: true }), 10);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (currentTab.isLocked) return;
        updateCell(selectedCell, { v: '' });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setCopiedCell(currentTab.data[selectedCell] ? { ...currentTab.data[selectedCell] } : { v: '' });
        toast.info(`Copied ${selectedCell}`, { duration: 1200 });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (copiedCell && !currentTab.isLocked) {
          e.preventDefault();
          updateCell(selectedCell, copiedCell);
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        updateCell(selectedCell, { bold: !currentTab.data[selectedCell]?.bold });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        updateCell(selectedCell, { italic: !currentTab.data[selectedCell]?.italic });
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (currentTab.isLocked) return;
        setIsEditing(true);
        setEditValue(e.key);
        setFormulaValue(e.key);
        setTimeout(() => cellInputRef.current?.focus({ preventScroll: true }), 10);
      }
    },
    [
      selectedCell,
      isEditing,
      editValue,
      currentTab,
      commitEdit,
      handleUndo,
      handleRedo,
      updateCell,
      copiedCell,
      showTemplates,
      showSearch,
      dropdownEditorCol,
      showAddRecord,
    ]
  );

  // Column resizing handlers
  const handleResizeStart = (e: React.MouseEvent | React.TouchEvent, col: string) => {
    e.stopPropagation();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    setResizingCol(col);
    setResizeStartX(clientX);
    setResizeStartWidth(currentTab.colWidths[col] || 120);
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

  const activeCellFormat = currentTab.data[selectedCell] || {};
  const activeColConfig = dropdownEditorCol ? currentTab.colDropdowns?.[dropdownEditorCol] : undefined;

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
          : 'h-full max-h-full min-h-0 flex-1 rounded-2xl border'
      } ${
        isDark ? 'bg-[#0d1016] border-zinc-800 text-zinc-100' : 'bg-white border-stone-200 text-stone-900'
      }`}
    >
      {/* 1. TOP HEADER & ACTION BAR */}
      <div
        className={`px-3 sm:px-4 py-2.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 border-b shrink-0 ${
          isDark ? 'bg-[#12161f] border-zinc-800' : 'bg-gradient-to-r from-stone-50 via-white to-emerald-50/40 border-stone-200'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 w-full md:w-auto">
          <div
            className="flex items-center justify-center h-9 w-9 rounded-xl shadow-xs shrink-0 text-white"
            style={{
              background: `linear-gradient(135deg, ${currentTab.color || '#10b981'}, #0f172a)`,
            }}
          >
            <FileSpreadsheet size={18} />
          </div>

          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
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
                  className={`text-sm font-bold px-2 py-0.5 rounded-md outline-hidden border max-w-[180px] ${
                    isDark ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-white border-stone-300'
                  }`}
                />
              ) : (
                <h1
                  onClick={() => setIsEditingTitle(true)}
                  title="Click to rename workbook"
                  className="text-sm sm:text-base font-bold tracking-tight hover:opacity-80 cursor-pointer flex items-center gap-1.5 min-w-0"
                >
                  <span className="truncate">{title}</span>
                  <Pencil size={11} className="text-zinc-400 shrink-0" />
                </h1>
              )}

              <span
                className={`text-[11px] font-semibold flex items-center gap-1 px-2 py-0.5 rounded-full shrink-0 ${
                  saveStatus === 'saved'
                    ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                    : saveStatus === 'saving'
                    ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10 animate-pulse'
                    : 'text-zinc-500 bg-zinc-500/10'
                }`}
              >
                {saveStatus === 'saved' && <Check size={11} />}
                <span>{saveStatus === 'saved' ? 'Saved' : saveStatus === 'saving' ? 'Saving…' : 'Unsaved'}</span>
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
              <span
                className="inline-block w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: currentTab.color || '#10b981' }}
              />
              <span className="font-semibold text-stone-700 dark:text-zinc-200 truncate">{currentTab.name}</span>
              {currentTab.isLocked && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30 shrink-0">
                  <Lock size={10} /> Locked
                </span>
              )}
              <span className="shrink-0">•</span>
              <span className="shrink-0">{workbook.tabs.length} sheets</span>
              <span className="hidden sm:inline shrink-0">•</span>
              <span className="hidden sm:inline truncate">Click status cells for dropdowns</span>
            </div>
          </div>
        </div>

        {/* Action Controls (Swipeable row on mobile, wrapped/right-aligned on desktop) */}
        <div
          className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto md:overflow-visible md:flex-wrap md:justify-end scrollbar-none pb-0.5 md:pb-0"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {/* Primary "+ Add Record" CTA */}
          <button
            type="button"
            onClick={handleOpenAddRecord}
            disabled={currentTab.isLocked}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition-all active:scale-95 disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Plus size={14} />
            <span>Add</span>
            <span className="hidden sm:inline">Record</span>
          </button>

          {/* Customize Dropdowns Button */}
          <button
            type="button"
            onClick={() => setDropdownEditorCol(parseCellCoord(selectedCell).col)}
            title="Add, edit, or customize column dropdowns"
            className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-all cursor-pointer shrink-0 ${
              isDark
                ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
                : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-700'
            }`}
          >
            <SlidersHorizontal size={13} className="text-violet-500 shrink-0" />
            <span className="hidden md:inline">Dropdowns</span>
          </button>

          {/* Search Toggle */}
          <div className="relative shrink-0">
            {showSearch ? (
              <div
                className={`flex items-center gap-1 rounded-lg px-2 py-1 border ${
                  isDark ? 'bg-zinc-800 border-zinc-700 text-zinc-100' : 'bg-white border-stone-300 text-stone-900'
                }`}
              >
                <Search size={13} className="text-zinc-400" />
                <input
                  type="text"
                  placeholder="Find…"
                  value={searchQuery}
                  autoFocus
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="text-xs bg-transparent outline-hidden w-24 sm:w-32"
                />
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setShowSearch(false);
                  }}
                  className="text-zinc-400 hover:text-zinc-200"
                >
                  <X size={12} />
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
                <Search size={14} />
              </button>
            )}
          </div>

          {/* Templates / Restore Master */}
          <div className="relative shrink-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (showTemplates) {
                  setShowTemplates(false);
                  setTemplatesAnchor(null);
                } else {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const menuW = 288;
                  setTemplatesAnchor({
                    top: rect.bottom + 6,
                    left: Math.max(8, Math.min(rect.right - menuW, window.innerWidth - menuW - 8)),
                  });
                  setShowTemplates(true);
                }
              }}
              title="Templates & Master Reset"
              className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-all cursor-pointer shrink-0 ${
                isDark
                  ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
                  : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-700'
              }`}
            >
              <Sparkles size={13} className="text-emerald-500 shrink-0" />
              <span className="hidden lg:inline">Templates</span>
              <ChevronDown size={11} />
            </button>
          </div>

          {/* CSV Import */}
          <label
            title="Import CSV into current tab"
            className={`cursor-pointer flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg border transition-all shrink-0 ${
              isDark
                ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
                : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-700'
            }`}
          >
            <Upload size={13} />
            <span className="hidden xl:inline">Import</span>
            <input type="file" accept=".csv" onChange={handleImportCsv} className="hidden" />
          </label>

          {/* Export Multi-Tab Excel (.xlsx) */}
          <button
            onClick={handleExportXlsx}
            disabled={exportingXlsx}
            title="Download all sheets as Excel (.xlsx)"
            className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-all cursor-pointer disabled:opacity-50 shrink-0 ${
              isDark
                ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-emerald-400'
                : 'bg-white hover:bg-emerald-50 border-stone-300 text-emerald-700'
            }`}
          >
            <Download size={13} />
            <span className="hidden sm:inline">.xlsx</span>
          </button>

          {/* Export CSV */}
          <button
            onClick={handleExportCsv}
            title="Export current tab as CSV"
            className={`hidden md:flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg border transition-all cursor-pointer shrink-0 ${
              isDark
                ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
                : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-700'
            }`}
          >
            <span>.csv</span>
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
            {currentTab.isLocked ? <Lock size={14} /> : <Unlock size={14} />}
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
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>

          {/* Save */}
          <button
            onClick={() => handleSave()}
            disabled={saveStatus === 'saving'}
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all active:scale-95 cursor-pointer shrink-0"
          >
            <Save size={13} />
            <span>Save</span>
          </button>
        </div>
      </div>

      {/* 1B. CREATIVE PROGRESS KPI & QUICK FILTER STRIP */}
      <div
        className={`px-3 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-2 border-b shrink-0 text-xs overflow-x-auto sm:overflow-visible sm:flex-wrap scrollbar-none ${
          isDark ? 'bg-[#10131b] border-zinc-800/90' : 'bg-stone-50/60 border-stone-200/80'
        }`}
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {/* Live Progress Counters */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 sm:shrink sm:flex-wrap">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-2.5 py-1 rounded-full font-semibold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
              statusFilter === 'all'
                ? 'bg-stone-900 text-white border-stone-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                : 'bg-white/70 dark:bg-zinc-800/70 text-stone-600 dark:text-zinc-300 border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800'
            }`}
          >
            All Items ({tabStats.totalContent})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'posted' ? 'all' : 'posted')}
            className={`px-2.5 py-1 rounded-full font-semibold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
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
            className={`px-2.5 py-1 rounded-full font-semibold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
              statusFilter === 'done'
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/25 hover:bg-teal-500/20'
            }`}
          >
            Done / Approved: {tabStats.done}
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'in_progress' ? 'all' : 'in_progress')}
            className={`px-2.5 py-1 rounded-full font-semibold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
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
            className={`px-2.5 py-1 rounded-full font-semibold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
              statusFilter === 'pending'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25 hover:bg-amber-500/20'
            }`}
          >
            Pending: {tabStats.pending}
          </button>
        </div>

        {/* Completion Progress Bar + Hide Empty Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden lg:flex items-center gap-2">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Completion {tabStats.completedPct}%
            </span>
            <div className="w-28 h-2 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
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
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              hideEmptyRows
                ? 'bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/35'
                : isDark
                ? 'bg-zinc-800/80 border-zinc-700 text-zinc-400 hover:text-zinc-200'
                : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-100'
            }`}
          >
            <ListFilter size={12} />
            <span>{hideEmptyRows ? 'Showing Filled Rows' : 'Hide Blank Rows'}</span>
          </button>
        </div>
      </div>

      {/* 2. FORMATTING & STRUCTURE RIBBON */}
      <div
        className={`px-2 sm:px-3 py-1.5 flex items-center gap-1 overflow-x-auto whitespace-nowrap scrollbar-none border-b shrink-0 text-xs select-none ${
          isDark ? 'bg-[#161a23] border-zinc-800 text-zinc-300' : 'bg-stone-100/80 border-stone-200 text-stone-700'
        }`}
      >
        <button
          onClick={handleUndo}
          title="Undo (Ctrl+Z)"
          disabled={historyIdx <= 0 || currentTab.isLocked}
          className="p-1.5 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 disabled:opacity-30"
        >
          <Undo2 size={14} />
        </button>
        <button
          onClick={handleRedo}
          title="Redo (Ctrl+Y)"
          disabled={historyIdx >= history.length - 1 || currentTab.isLocked}
          className="p-1.5 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 disabled:opacity-30"
        >
          <Redo2 size={14} />
        </button>

        <div className="h-4 w-px bg-stone-300 dark:bg-zinc-700 mx-1" />

        <button
          onClick={() => updateCell(selectedCell, { bold: !activeCellFormat.bold })}
          title="Bold (Ctrl+B)"
          className={`p-1.5 rounded ${activeCellFormat.bold ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <Bold size={14} />
        </button>
        <button
          onClick={() => updateCell(selectedCell, { italic: !activeCellFormat.italic })}
          title="Italic (Ctrl+I)"
          className={`p-1.5 rounded ${activeCellFormat.italic ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <Italic size={14} />
        </button>
        <button
          onClick={() => updateCell(selectedCell, { underline: !activeCellFormat.underline })}
          title="Underline"
          className={`p-1.5 rounded ${activeCellFormat.underline ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <Underline size={14} />
        </button>
        <button
          onClick={() => updateCell(selectedCell, { strike: !activeCellFormat.strike })}
          title="Strikethrough"
          className={`p-1.5 rounded ${activeCellFormat.strike ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <Strikethrough size={14} />
        </button>

        <div className="h-4 w-px bg-stone-300 dark:bg-zinc-700 mx-1" />

        <button
          onClick={() => updateCell(selectedCell, { align: 'left' })}
          title="Align Left"
          className={`p-1.5 rounded ${!activeCellFormat.align || activeCellFormat.align === 'left' ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <AlignLeft size={14} />
        </button>
        <button
          onClick={() => updateCell(selectedCell, { align: 'center' })}
          title="Align Center"
          className={`p-1.5 rounded ${activeCellFormat.align === 'center' ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <AlignCenter size={14} />
        </button>
        <button
          onClick={() => updateCell(selectedCell, { align: 'right' })}
          title="Align Right"
          className={`p-1.5 rounded ${activeCellFormat.align === 'right' ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <AlignRight size={14} />
        </button>

        <div className="h-4 w-px bg-stone-300 dark:bg-zinc-700 mx-1" />

        <button
          onClick={() => updateCell(selectedCell, { format: activeCellFormat.format === 'currency' ? 'text' : 'currency' })}
          title="Currency ($)"
          className={`p-1.5 rounded ${activeCellFormat.format === 'currency' ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <DollarSign size={14} />
        </button>
        <button
          onClick={() => updateCell(selectedCell, { format: activeCellFormat.format === 'percent' ? 'text' : 'percent' })}
          title="Percent (%)"
          className={`p-1.5 rounded ${activeCellFormat.format === 'percent' ? 'bg-emerald-600/20 text-emerald-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'}`}
        >
          <Percent size={14} />
        </button>

        {/* Fill Color & Text Color */}
        <button
          onClick={(e) => toggleColorPicker('bg', e)}
          title="Cell fill color"
          className="flex items-center gap-1 p-1.5 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60"
        >
          <div className="w-3.5 h-3.5 rounded-sm border border-zinc-400" style={{ backgroundColor: activeCellFormat.bg || 'transparent' }} />
          <Palette size={12} />
        </button>
        <button
          onClick={(e) => toggleColorPicker('text', e)}
          title="Text color"
          className="p-1.5 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60"
        >
          <span className="text-xs font-bold underline" style={{ color: activeCellFormat.color || 'currentColor' }}>A</span>
        </button>

        <div className="h-4 w-px bg-stone-300 dark:bg-zinc-700 mx-1" />

        {/* Row & Column Controls */}
        <button
          onClick={() => handleInsertRow(true)}
          title="Insert Row Above"
          className="px-2 py-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 flex items-center gap-1 text-[11px] font-medium"
        >
          <Rows size={13} />
          <span>+ Row</span>
        </button>
        <button
          onClick={() => handleDuplicateRow()}
          title="Duplicate Selected Row"
          className="px-2 py-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 flex items-center gap-1 text-[11px] font-medium"
        >
          <CopyPlus size={13} />
          <span>Dup Row</span>
        </button>
        <button
          onClick={() => handleDeleteRow()}
          title="Delete Selected Row"
          className="px-2 py-1 rounded hover:bg-rose-500/15 text-rose-500 flex items-center gap-1 text-[11px] font-medium"
        >
          <Trash2 size={13} />
          <span>Del Row</span>
        </button>

        <div className="h-4 w-px bg-stone-300 dark:bg-zinc-700 mx-1" />

        <button
          onClick={() => handleInsertColumn(parseCellCoord(selectedCell).col, true)}
          title="Insert Column Right"
          className="px-2 py-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-700/60 flex items-center gap-1 text-[11px] font-medium"
        >
          <Columns size={13} />
          <span>+ Col</span>
        </button>
        <button
          onClick={() => handleDeleteColumn(parseCellCoord(selectedCell).col)}
          title="Delete Selected Column"
          className="px-2 py-1 rounded hover:bg-rose-500/15 text-rose-500 flex items-center gap-1 text-[11px] font-medium"
        >
          <Trash2 size={13} />
          <span>Del Col</span>
        </button>

        <button
          onClick={() => {
            const nextFrozen = currentTab.frozenHeader === false;
            const newTabs = workbook.tabs.map((t) => (t.id === currentTab.id ? { ...t, frozenHeader: nextFrozen } : t));
            pushState({ ...workbook, tabs: newTabs });
          }}
          title="Freeze / Unfreeze Header Row"
          className={`px-2 py-1 rounded flex items-center gap-1 text-[11px] font-medium ${
            currentTab.frozenHeader !== false ? 'bg-sky-500/15 text-sky-500' : 'hover:bg-stone-200 dark:hover:bg-zinc-700/60'
          }`}
        >
          <Snowflake size={12} />
          <span>Freeze Header</span>
        </button>

        <div className="grow" />

        <div className="text-[11px] text-zinc-400 hidden 2xl:flex items-center gap-1 pr-2">
          <HelpCircle size={12} />
          <span>Right-click any cell for quick actions</span>
        </div>
      </div>

      {/* 3. FORMULA BAR (`fx`) */}
      <div
        className={`px-3 py-1.5 flex items-center gap-2 border-b shrink-0 text-xs font-mono ${
          isDark ? 'bg-[#11141c] border-zinc-800' : 'bg-white border-stone-200'
        }`}
      >
        <div
          className={`flex items-center justify-center font-semibold text-center w-14 py-1 rounded border text-xs shrink-0 ${
            isDark ? 'bg-zinc-800 border-zinc-700 text-emerald-400' : 'bg-stone-50 border-stone-300 text-emerald-700'
          }`}
        >
          {selectedCell}
        </div>
        <span className="text-zinc-400 font-serif font-bold text-sm italic select-none shrink-0">fx</span>
        <input
          ref={formulaInputRef}
          type="text"
          value={formulaValue}
          disabled={currentTab.isLocked}
          onChange={(e) => {
            if (currentTab.isLocked) return;
            setFormulaValue(e.target.value);
            setEditValue(e.target.value);
            updateCell(selectedCell, { v: e.target.value });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.currentTarget.blur();
              setIsEditing(false);
            }
          }}
          onFocus={() => {
            if (!currentTab.isLocked) setIsEditing(true);
          }}
          placeholder={currentTab.isLocked ? 'Sheet is locked (read-only)' : 'Enter text, URL, or formula (=SUM(A1:A5))'}
          className="grow min-w-0 bg-transparent outline-hidden px-2 py-1 font-sans text-xs placeholder:text-zinc-500"
        />
        {isEditing && (
          <button
            type="button"
            onClick={() => commitEdit(editValue)}
            className="flex items-center justify-center h-6 w-6 rounded bg-emerald-600 hover:bg-emerald-500 text-white shrink-0"
          >
            <Check size={12} />
          </button>
        )}
      </div>

      {/* 4. THE SPREADSHEET GRID */}
      <div
        ref={gridContainerRef}
        className="grow min-h-0 overflow-x-auto overflow-y-auto relative select-none scrollbar-thin"
        style={{ scrollbarGutter: 'stable', WebkitOverflowScrolling: 'touch' }}
      >
        {loadingSheet ? (
          <div className="p-12 text-center text-xs text-zinc-400">Loading Social Media Calendar workbook...</div>
        ) : (
          <table className="border-collapse table-fixed w-max text-xs">
            <thead>
              <tr className={`sticky top-0 z-20 ${isDark ? 'bg-[#171b24]' : 'bg-stone-100'}`}>
                <th
                  style={{ width: 46, minWidth: 46, maxWidth: 46 }}
                  className={`sticky top-0 left-0 z-30 h-8 sm:h-7 border text-center font-normal ${
                    isDark ? 'border-zinc-800 bg-[#151821] text-zinc-500' : 'border-stone-300 bg-stone-200 text-stone-500'
                  }`}
                >
                  #
                </th>

                {Array.from({ length: currentTab.colCount }).map((_, cIdx) => {
                  const col = colLetter(cIdx);
                  const width = currentTab.colWidths[col] || 130;
                  const isColSelected = parseCellCoord(selectedCell).col === col;
                  const hasDropdown = Boolean(currentTab.colDropdowns?.[col]?.options?.length);

                  return (
                    <th
                      key={col}
                      style={{ width, minWidth: width, maxWidth: width }}
                      onClick={() => setSelectedCell(`${col}1`)}
                      className={`group relative h-8 sm:h-7 px-1.5 border text-center font-semibold text-xs tracking-wider ${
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
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const rect = e.currentTarget.getBoundingClientRect();
                            setColMenu({
                              col,
                              top: rect.bottom + 4,
                              left: Math.max(8, Math.min(rect.left, window.innerWidth - 200)),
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
                        className="absolute right-0 top-0 bottom-0 w-2.5 sm:w-1.5 cursor-col-resize hover:bg-emerald-500 active:bg-emerald-500 z-10 touch-none"
                      />
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {visibleRows.map((row) => {
                const isRowSelected = parseCellCoord(selectedCell).row === row;
                const isFrozenHeaderRow = row === 1 && currentTab.frozenHeader !== false;

                return (
                  <tr
                    key={row}
                    className={isFrozenHeaderRow ? 'sticky top-8 sm:top-7 z-15 shadow-xs' : ''}
                  >
                    {/* Row Number */}
                    <td
                      style={{ width: 46, minWidth: 46, maxWidth: 46 }}
                      onClick={() => setSelectedCell(`A${row}`)}
                      className={`sticky left-0 ${isFrozenHeaderRow ? 'z-30' : 'z-20'} h-8 sm:h-7 border text-center font-mono text-xs cursor-pointer transition-colors ${
                        isDark
                          ? `border-zinc-800 ${isRowSelected ? 'bg-[#10261e] text-emerald-300 font-bold' : 'bg-[#151821] text-zinc-400'}`
                          : `border-stone-300 ${isRowSelected ? 'bg-emerald-100 text-emerald-800 font-bold' : 'bg-stone-100 text-stone-600'}`
                      }`}
                    >
                      {row}
                    </td>

                    {/* Cells */}
                    {Array.from({ length: currentTab.colCount }).map((_, cIdx) => {
                      const col = colLetter(cIdx);
                      const cellKey = `${col}${row}`;
                      const cell = currentTab.data[cellKey];
                      const isSelected = selectedCell === cellKey;
                      const displayVal = getCellDisplay(cell);
                      const isMatch = Boolean(searchQuery && displayVal.toLowerCase().includes(searchQuery.toLowerCase()));
                      const colDropdown = currentTab.colDropdowns?.[col];
                      const showDropdownAffordance = row >= 2 && Boolean(colDropdown?.options?.length);
                      const badgeColor =
                        row >= 2 && !cell?.bg && displayVal
                          ? inferBadgeColor(displayVal, colDropdown)
                          : null;
                      const isUrl = /^https?:\/\/\S+$/i.test(displayVal.trim());

                      return (
                        <td
                          key={cellKey}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            setSelectedCell(cellKey);
                            setContextMenu({
                              cellKey,
                              col,
                              row,
                              top: Math.min(e.clientY, window.innerHeight - 280),
                              left: Math.min(e.clientX, window.innerWidth - 210),
                            });
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setContextMenu(null);
                            setColMenu(null);
                            if (selectedCell !== cellKey) {
                              if (isEditing) commitEdit(editValue);
                              setSelectedCell(cellKey);
                              setCellPicker(null);
                            } else if (!isEditing) {
                              if (showDropdownAffordance) {
                                openCellPicker(cellKey, col, e.currentTarget);
                              } else if (!currentTab.isLocked) {
                                setIsEditing(true);
                                setTimeout(() => cellInputRef.current?.focus({ preventScroll: true }), 10);
                              }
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
                            setIsEditing(true);
                            setTimeout(() => cellInputRef.current?.focus({ preventScroll: true }), 10);
                          }}
                          style={resolveCellStyles(cell, isMatch, row === 1)}
                          className={`group/cell relative h-8 sm:h-7 px-2 border truncate whitespace-nowrap overflow-hidden text-xs transition-colors ${
                            isDark ? 'border-zinc-800/80' : 'border-stone-200'
                          } ${
                            isSelected
                              ? 'ring-2 ring-emerald-500 ring-inset z-[5]'
                              : isDark
                              ? 'hover:bg-zinc-800/40'
                              : 'hover:bg-stone-100/70'
                          }`}
                        >
                          {isSelected && isEditing ? (
                            <input
                              ref={cellInputRef}
                              type="text"
                              value={editValue}
                              autoFocus
                              onChange={(e) => {
                                setEditValue(e.target.value);
                                setFormulaValue(e.target.value);
                              }}
                              onBlur={() => commitEdit(editValue)}
                              className="absolute inset-0 w-full h-full px-2 bg-white dark:bg-zinc-900 text-foreground outline-hidden border border-emerald-500 text-xs font-sans z-20"
                            />
                          ) : isUrl ? (
                            <div className="flex items-center justify-between gap-1.5 min-w-0">
                              <span className="truncate text-sky-600 dark:text-sky-400 underline decoration-sky-500/40">
                                {displayVal.replace(/^https?:\/\/(www\.)?/, '')}
                              </span>
                              <a
                                href={displayVal}
                                target="_blank"
                                rel="noreferrer"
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
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedCell(cellKey);
                                    openCellPicker(cellKey, col, e.currentTarget.closest('td') as HTMLElement);
                                  }}
                                  className="opacity-0 group-hover/cell:opacity-100 data-[selected=true]:opacity-100 p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
                                  data-selected={isSelected}
                                >
                                  <ChevronDown size={11} />
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-1 w-full">
                              <span className="truncate">{displayVal}</span>
                              {showDropdownAffordance && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedCell(cellKey);
                                    openCellPicker(cellKey, col, e.currentTarget.closest('td') as HTMLElement);
                                  }}
                                  className="opacity-0 group-hover/cell:opacity-100 data-[selected=true]:opacity-100 p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 shrink-0 text-zinc-400"
                                  data-selected={isSelected}
                                >
                                  <ChevronDown size={11} />
                                </button>
                              )}
                            </div>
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

        {/* Bottom Row Controls */}
        <div className="p-3 sm:p-4 flex items-center gap-2 flex-wrap">
          <button
            onClick={() => handleAddRows(10)}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
              isDark ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200' : 'bg-stone-100 hover:bg-stone-200 border-stone-300 text-stone-700'
            }`}
          >
            <Plus size={13} />
            <span>+10 Rows</span>
          </button>
          <button
            onClick={() => handleAddRows(50)}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
              isDark ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200' : 'bg-stone-100 hover:bg-stone-200 border-stone-300 text-stone-700'
            }`}
          >
            <Plus size={13} />
            <span>+50 Rows</span>
          </button>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Showing {visibleRows.length} of {currentTab.rowCount} rows
          </span>
        </div>
      </div>

      {/* 5. MULTI-SHEET TABS BAR */}
      <div
        className={`px-2 sm:px-3 py-2 flex items-center justify-between gap-2 border-t shrink-0 min-h-[44px] ${
          isDark ? 'bg-[#12161f] border-zinc-800' : 'bg-stone-100 border-stone-300'
        }`}
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="flex items-center gap-1 min-w-0 grow">
          <button
            onClick={handleAddTab}
            title="Add new sheet tab"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
              isDark ? 'hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100' : 'hover:bg-stone-200 text-stone-700'
            }`}
          >
            <Plus size={15} />
          </button>

          <button
            type="button"
            onClick={() => tabsScrollRef.current?.scrollBy({ left: -200, behavior: 'smooth' })}
            title="Scroll tabs left"
            className="px-1.5 py-1 rounded text-xs text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/40 shrink-0 cursor-pointer"
          >
            ‹
          </button>

          <div ref={tabsScrollRef} className="flex items-center gap-1.5 overflow-x-auto scrollbar-none min-w-0">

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
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setRenamingTabId(tab.id);
                  setRenameTabValue(tab.name);
                }}
                className={`group flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all border shrink-0 ${
                  isActive
                    ? isDark
                      ? 'bg-zinc-900 border-emerald-500/60 text-white shadow-xs font-semibold'
                      : 'bg-white border-emerald-600/50 text-stone-900 shadow-xs font-semibold'
                    : isDark
                    ? 'bg-transparent border-transparent hover:bg-zinc-800/80 text-zinc-400 hover:text-white'
                    : 'bg-transparent border-transparent hover:bg-stone-200/80 text-stone-600 hover:text-stone-950'
                }`}
              >
                <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: tab.color || '#10b981' }} />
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
                  <span className="truncate max-w-[160px]">{tab.name}</span>
                )}
                {tab.isLocked && <Lock size={10} className="text-amber-500 shrink-0" />}
                {isActive && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      setTabMenu({
                        tabId: tab.id,
                        top: Math.max(8, rect.top - 220),
                        left: Math.max(8, Math.min(rect.left, window.innerWidth - 210)),
                      });
                    }}
                    className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10"
                  >
                    <ChevronDown size={11} />
                  </button>
                )}
              </div>
            );
          })}
          </div>

          <button
            type="button"
            onClick={() => tabsScrollRef.current?.scrollBy({ left: 200, behavior: 'smooth' })}
            title="Scroll tabs right"
            className="px-1.5 py-1 rounded text-xs text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/40 shrink-0 cursor-pointer"
          >
            ›
          </button>
        </div>

        <div className="text-[11px] hidden lg:flex items-center gap-2 text-zinc-500 dark:text-zinc-400 shrink-0 pl-3">
          <span>Double-click tab to rename</span>
          <span>•</span>
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Agency OS Sheets</span>
        </div>
      </div>

      {/* ==================== PORTAL MENUS & MODALS ==================== */}

      {/* Templates Portal Menu */}
      {typeof document !== 'undefined' &&
        showTemplates &&
        templatesAnchor &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[99998]"
              onClick={() => {
                setShowTemplates(false);
                setTemplatesAnchor(null);
              }}
            />
            <div
              style={{ position: 'fixed', top: `${templatesAnchor.top}px`, left: `${templatesAnchor.left}px` }}
              onClick={(e) => e.stopPropagation()}
              className={`fixed w-72 rounded-xl border shadow-2xl z-[99999] p-2 ${
                isDark ? 'bg-[#181b22] border-zinc-700 text-zinc-100' : 'bg-white border-stone-200 text-stone-900'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 text-zinc-400">
                Add Tab From Template
              </div>
              {Object.entries(TEMPLATES).map(([k, t]) => (
                <button
                  key={k}
                  onClick={() => handleLoadTemplate(k)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors group ${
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
                <span className="text-xs font-semibold">Fill Color</span>
                <button
                  type="button"
                  onClick={() => {
                    updateCell(selectedCell, { bg: undefined });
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
                      updateCell(selectedCell, { bg: p.color === 'transparent' ? undefined : p.color });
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
                      updateCell(selectedCell, { bg: c });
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
                <span className="text-xs font-semibold">Text Color</span>
                <button
                  type="button"
                  onClick={() => {
                    updateCell(selectedCell, { color: undefined });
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
                      updateCell(selectedCell, { color: c });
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
              className="fixed z-[99999] w-52 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#181c25] shadow-2xl p-1.5 text-xs space-y-0.5"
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
              <button
                onClick={() => {
                  handleDeleteColumn(colMenu.col);
                  setColMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 text-left"
              >
                <Trash2 size={13} /> Delete Column {colMenu.col}
              </button>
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
              className="fixed z-[99999] w-52 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#181c25] shadow-2xl p-1.5 text-xs space-y-0.5"
            >
              <button
                onClick={() => {
                  setCopiedCell(currentTab.data[contextMenu.cellKey] ? { ...currentTab.data[contextMenu.cellKey] } : { v: '' });
                  setContextMenu(null);
                  toast.info(`Copied ${contextMenu.cellKey}`);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <Copy size={13} /> Copy Cell
              </button>
              {copiedCell && (
                <button
                  onClick={() => {
                    updateCell(contextMenu.cellKey, copiedCell);
                    setContextMenu(null);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
                >
                  <ClipboardPaste size={13} /> Paste Cell
                </button>
              )}
              <button
                onClick={() => {
                  updateCell(contextMenu.cellKey, { v: '' });
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <X size={13} /> Clear Cell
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
                <Trash2 size={13} /> Delete Row {contextMenu.row}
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
              className="fixed z-[99999] w-52 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#181c25] shadow-2xl p-2 text-xs space-y-1"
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
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-left"
              >
                <CopyPlus size={13} /> Duplicate Sheet
              </button>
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
          <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/55 p-4" onClick={() => setDropdownEditorCol(null)}>
            <div
              onClick={(e) => e.stopPropagation()}
              data-modal="true"
              className="w-full max-w-lg rounded-2xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#161a23] p-5 shadow-2xl space-y-4 max-h-[90vh] flex flex-col"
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

              {/* Column Selector */}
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

              {/* Quick Presets */}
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

              {/* Existing Options List */}
              <div className="grow overflow-y-auto space-y-2 border rounded-xl p-3 border-stone-200 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-900/40 min-h-[140px]">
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

              {/* Add New Option Form */}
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
          <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/55 p-4" onClick={() => setShowAddRecord(false)}>
            <div
              onClick={(e) => e.stopPropagation()}
              data-modal="true"
              className="w-full max-w-xl rounded-2xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#161a23] p-5 shadow-2xl space-y-4 max-h-[90vh] flex flex-col"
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
