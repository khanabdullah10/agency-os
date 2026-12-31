import { Body, Controller, Delete, Get, Module, NotFoundException, OnModuleInit, Param, Patch, Post, Put, Query, Res, UnauthorizedException } from '@nestjs/common';
import { z } from 'zod';
import { Database } from '../core/database';
import { Access, CurrentActor, Public } from '../core/security';
import { Actor } from '../core/types';
import { NotificationsService } from '../notifications/notifications.module';
import {
  InfluencersOpsService,
  InfluencerSchedule,
  buildGoogleCalendarUrl,
  buildWhatsAppUrl,
  formatScheduleDateIST,
  generateIcsContent,
  normalizeInfluencerKey,
} from './influencers-ops.service';
import fs from 'node:fs';
import path from 'node:path';

export const INFLUENCER_COLUMNS = [
  { key: 'name', label: 'Name', col: 'A', width: 160 },
  { key: 'instaId', label: 'Insta Id', col: 'B', width: 150 },
  { key: 'phone', label: 'Phone', col: 'C', width: 130 },
  { key: 'email', label: 'Email', col: 'D', width: 180 },
  { key: 'genre', label: 'Genre', col: 'E', width: 130 },
  { key: 'age', label: 'Age', col: 'F', width: 70 },
  { key: 'gender', label: 'Gender', col: 'G', width: 90 },
  { key: 'city', label: 'City', col: 'H', width: 120 },
  { key: 'address', label: 'Address', col: 'I', width: 220 },
  { key: 'followers', label: 'Followers', col: 'J', width: 100 },
  { key: 'brand', label: 'Brand', col: 'K', width: 150 },
  { key: 'reel', label: 'Reel Commercial', col: 'L', width: 130 },
  { key: 'story', label: 'Story Commercial', col: 'M', width: 130 },
  { key: 'status', label: 'Status', col: 'N', width: 110 },
] as const;

export const BARTER_SHEET_ID = 'tab_barter';
export const BARTER_SHEET_NAME = 'Barter Collaboration';
export const PAID_SHEET_ID = 'tab_paid';
export const PAID_SHEET_NAME = 'Paid Collaboration';

function buildInfluencerHeaderData(headerBg = '#fdf2f8', headerColor = '#be185d'): Record<string, any> {
  return {
    A1: { v: 'Name', bold: true, bg: headerBg, color: headerColor },
    B1: { v: 'Insta Id', bold: true, bg: headerBg, color: headerColor },
    C1: { v: 'Phone', bold: true, bg: headerBg, color: headerColor },
    D1: { v: 'Email', bold: true, bg: headerBg, color: headerColor },
    E1: { v: 'Genre', bold: true, bg: headerBg, color: headerColor },
    F1: { v: 'Age', bold: true, bg: headerBg, color: headerColor, align: 'center' },
    G1: { v: 'Gender', bold: true, bg: headerBg, color: headerColor, align: 'center' },
    H1: { v: 'City', bold: true, bg: headerBg, color: headerColor },
    I1: { v: 'Address', bold: true, bg: headerBg, color: headerColor },
    J1: { v: 'Followers', bold: true, bg: headerBg, color: headerColor, align: 'right' },
    K1: { v: 'Brand', bold: true, bg: headerBg, color: headerColor },
    L1: { v: 'Reel Commercial', bold: true, bg: headerBg, color: headerColor, align: 'right' },
    M1: { v: 'Story Commercial', bold: true, bg: headerBg, color: headerColor, align: 'right' },
    N1: { v: 'Status', bold: true, bg: headerBg, color: headerColor, align: 'center' },
  };
}

function isBarterEntry(item: Record<string, any>): boolean {
  const status = String(item.status || '').toLowerCase();
  const reel = String(item.reel || '').toLowerCase().trim();
  const story = String(item.story || '').toLowerCase().trim();
  const collab = String(item.collaborationType || '').toLowerCase().trim();
  const brand = String(item.brand || '').toLowerCase().trim();
  return (
    item.isBarter === true ||
    item.isBarter === 'true' ||
    collab === 'barter' ||
    status.includes('barter') ||
    reel === 'barter' ||
    story === 'barter' ||
    brand === BARTER_SHEET_NAME.toLowerCase()
  );
}

function appendRowToTab(tab: any, item: Record<string, any>, isBarterSubmission: boolean, brandValue: string) {
  let nextRow = 2;
  while (tab.data[`A${nextRow}`]?.v || tab.data[`B${nextRow}`]?.v) {
    nextRow++;
  }
  if (nextRow > tab.rowCount) {
    tab.rowCount = nextRow + 10;
  }

  tab.data[`A${nextRow}`] = { v: item.name || '' };
  tab.data[`B${nextRow}`] = { v: item.instaId || '', color: '#0284c7' };
  tab.data[`C${nextRow}`] = { v: item.phone || '' };
  tab.data[`D${nextRow}`] = { v: item.email || '' };
  tab.data[`E${nextRow}`] = { v: item.genre || '' };
  tab.data[`F${nextRow}`] = { v: item.age || '', align: 'center' };
  tab.data[`G${nextRow}`] = { v: item.gender || '', align: 'center' };
  tab.data[`H${nextRow}`] = { v: item.city || '' };
  tab.data[`I${nextRow}`] = { v: item.address || '' };
  tab.data[`J${nextRow}`] = { v: item.followers || '', align: 'right', bold: true };
  tab.data[`K${nextRow}`] = { v: brandValue, bold: true, color: isBarterSubmission ? '#b45309' : '#be185d' };
  tab.data[`L${nextRow}`] = { v: item.reel || '', align: 'right' };
  tab.data[`M${nextRow}`] = { v: item.story || '', align: 'right' };
  tab.data[`N${nextRow}`] = {
    v: isBarterSubmission ? 'Barter Collab' : (item.status || 'New Intake'),
    align: 'center',
    bold: true,
    bg: isBarterSubmission ? '#fef3c7' : '#e0f2fe',
    color: isBarterSubmission ? '#b45309' : '#0369a1',
  };
}

export function buildDefaultInfluencerWorkbook() {
  const colWidths: Record<string, number> = {
    A: 160,
    B: 150,
    C: 130,
    D: 180,
    E: 130,
    F: 70,
    G: 90,
    H: 120,
    I: 220,
    J: 100,
    K: 150,
    L: 130,
    M: 130,
    N: 110,
  };

  return {
    activeTab: 'tab_master',
    tabs: [
      {
        id: 'tab_master',
        name: '🌟 Master Influencers',
        color: '#be185d',
        rowCount: 50,
        colCount: 20,
        colWidths,
        data: buildInfluencerHeaderData('#fdf2f8', '#be185d'),
      },
      {
        id: BARTER_SHEET_ID,
        name: BARTER_SHEET_NAME,
        color: '#d97706',
        rowCount: 50,
        colCount: 20,
        colWidths: { ...colWidths },
        data: buildInfluencerHeaderData('#fffbeb', '#b45309'),
      },
      {
        id: PAID_SHEET_ID,
        name: PAID_SHEET_NAME,
        color: '#be185d',
        rowCount: 50,
        colCount: 20,
        colWidths: { ...colWidths },
        data: buildInfluencerHeaderData('#fdf2f8', '#be185d'),
      },
    ],
  };
}

@Controller('influencers')
export class InfluencersController implements OnModuleInit {
  private fallbackDir: string;
  private docId = 'sheet_influencers';

  constructor(
    private db: Database,
    private access: Access,
    private notifications: NotificationsService,
    private ops: InfluencersOpsService
  ) {
    this.fallbackDir = path.resolve(process.cwd(), '.sheets_cache');
    try {
      if (!fs.existsSync(this.fallbackDir)) {
        fs.mkdirSync(this.fallbackDir, { recursive: true });
      }
    } catch {}
  }

  async onModuleInit() {
    await this.ensureTable();
  }

  private async ensureTable() {
    try {
      await (this.db as any).$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS \`Spreadsheet\` (
          \`id\` VARCHAR(191) NOT NULL PRIMARY KEY,
          \`agencyId\` VARCHAR(191) NOT NULL,
          \`title\` VARCHAR(191) NOT NULL DEFAULT 'Influencer Marketing',
          \`data\` LONGTEXT NOT NULL,
          \`updatedBy\` VARCHAR(191) NULL,
          \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          INDEX \`Spreadsheet_agencyId_idx\` (\`agencyId\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
    } catch {}
  }

  private getFallbackFile(agencyId: string): string {
    return path.join(this.fallbackDir, `${agencyId}_${this.docId}.json`);
  }

  /**
   * Access check: ADMIN, SUPER_ADMIN, DEVELOPER, and SMM ONLY
   */
  private checkAccess(a: Actor) {
    if (!a) throw new UnauthorizedException('Authentication required');
    if (a.isSuperAdmin) return;
    const role = (a.roleName || '').toLowerCase().trim();
    const roleParts = role.split(',').map((r: string) => r.trim());
    const isPermitted =
      roleParts.some((r: string) =>
        r === 'super admin' ||
        r === 'admin' ||
        r === 'developer' ||
        r === 'smm' ||
        r === 'social media manager' ||
        r.includes('admin') ||
        r.includes('developer') ||
        r.includes('smm') ||
        r.includes('social media')
      ) ||
      role.includes('social media manager') ||
      role.includes('social media') ||
      role.includes('smm') ||
      role.includes('admin') ||
      role.includes('developer');

    if (!isPermitted) {
      throw new UnauthorizedException('Access restricted: Influencer Marketing is accessible only to Admin, Developer, and SMM.');
    }
  }

  private async loadWorkbook(agencyId: string, actorName?: string): Promise<any> {
    let record: any = null;
    try {
      const rows: any[] = await (this.db as any).$queryRawUnsafe(
        'SELECT * FROM `Spreadsheet` WHERE id = ? AND agencyId = ? LIMIT 1',
        this.docId,
        agencyId
      );
      if (rows && rows.length > 0) record = rows[0];
    } catch {}

    if (!record) {
      try {
        const raw = fs.readFileSync(this.getFallbackFile(agencyId), 'utf8');
        record = JSON.parse(raw);
      } catch {}
    }

    if (!record) {
      const defaultWb = buildDefaultInfluencerWorkbook();
      record = {
        id: this.docId,
        agencyId,
        title: 'Influencer Marketing',
        data: JSON.stringify(defaultWb),
        updatedBy: actorName || 'System',
        updatedAt: new Date().toISOString(),
      };
      try {
        await (this.db as any).$executeRawUnsafe(
          'INSERT INTO `Spreadsheet` (id, agencyId, title, data, updatedBy) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE title = VALUES(title)',
          record.id,
          record.agencyId,
          record.title,
          record.data,
          record.updatedBy
        );
      } catch {}
      try {
        fs.writeFileSync(this.getFallbackFile(agencyId), JSON.stringify(record), 'utf8');
      } catch {}
    }

    let parsed = null;
    if (typeof record.data === 'string') {
      try {
        parsed = JSON.parse(record.data);
      } catch {
        parsed = buildDefaultInfluencerWorkbook();
      }
    } else if (record.data && typeof record.data === 'object') {
      parsed = record.data;
    } else {
      parsed = buildDefaultInfluencerWorkbook();
    }

    this.ensureCollaborationTabs(parsed);

    return {
      id: record.id || this.docId,
      agencyId,
      title: record.title || 'Influencer Marketing',
      data: parsed,
      updatedBy: record.updatedBy,
      updatedAt: record.updatedAt,
    };
  }

  /**
   * Non-destructively ensures the dedicated Barter Collaboration and Paid Collaboration
   * tabs exist on every workbook (backfilling from Master only when newly created).
   */
  private ensureCollaborationTabs(wb: any) {
    if (!wb || !Array.isArray(wb.tabs) || wb.tabs.length === 0) return;

    const masterTab = wb.tabs.find((t: any) => t.id === 'tab_master' || (t.name || '').includes('Master')) || wb.tabs[0];
    const colWidths = masterTab?.colWidths || {
      A: 160, B: 150, C: 130, D: 180, E: 130, F: 70, G: 90, H: 120, I: 220, J: 100, K: 150, L: 130, M: 130, N: 110,
    };

    const extractMasterRows = () => {
      const rows: Record<string, string>[] = [];
      const rowCount = masterTab?.rowCount || 50;
      for (let r = 2; r <= rowCount; r++) {
        const nameVal = masterTab.data?.[`A${r}`]?.v;
        const instaVal = masterTab.data?.[`B${r}`]?.v;
        if (!nameVal && !instaVal) continue;
        rows.push({
          name: String(masterTab.data?.[`A${r}`]?.v || ''),
          instaId: String(masterTab.data?.[`B${r}`]?.v || ''),
          phone: String(masterTab.data?.[`C${r}`]?.v || ''),
          email: String(masterTab.data?.[`D${r}`]?.v || ''),
          genre: String(masterTab.data?.[`E${r}`]?.v || ''),
          age: String(masterTab.data?.[`F${r}`]?.v || ''),
          gender: String(masterTab.data?.[`G${r}`]?.v || ''),
          city: String(masterTab.data?.[`H${r}`]?.v || ''),
          address: String(masterTab.data?.[`I${r}`]?.v || ''),
          followers: String(masterTab.data?.[`J${r}`]?.v || ''),
          brand: String(masterTab.data?.[`K${r}`]?.v || ''),
          reel: String(masterTab.data?.[`L${r}`]?.v || ''),
          story: String(masterTab.data?.[`M${r}`]?.v || ''),
          status: String(masterTab.data?.[`N${r}`]?.v || ''),
        });
      }
      return rows;
    };

    let barterTab = wb.tabs.find(
      (t: any) => t.id === BARTER_SHEET_ID || (t.name || '').toLowerCase().trim() === BARTER_SHEET_NAME.toLowerCase()
    );
    let paidTab = wb.tabs.find(
      (t: any) => t.id === PAID_SHEET_ID || (t.name || '').toLowerCase().trim() === PAID_SHEET_NAME.toLowerCase()
    );

    const needsBarter = !barterTab;
    const needsPaid = !paidTab;
    if (!needsBarter && !needsPaid) return;

    const existingRows = extractMasterRows();
    const masterIdx = wb.tabs.indexOf(masterTab);
    let insertAt = masterIdx >= 0 ? masterIdx + 1 : 0;

    if (needsBarter) {
      barterTab = {
        id: BARTER_SHEET_ID,
        name: BARTER_SHEET_NAME,
        color: '#d97706',
        rowCount: 50,
        colCount: masterTab?.colCount || 20,
        colWidths: { ...colWidths },
        data: buildInfluencerHeaderData('#fffbeb', '#b45309'),
      };
      existingRows
        .filter((row) => isBarterEntry(row))
        .forEach((row) => appendRowToTab(barterTab, row, true, row.brand || BARTER_SHEET_NAME));
      wb.tabs.splice(insertAt, 0, barterTab);
      insertAt++;
    } else {
      const barterIdx = wb.tabs.indexOf(barterTab);
      if (barterIdx >= insertAt) insertAt = barterIdx + 1;
    }

    if (needsPaid) {
      paidTab = {
        id: PAID_SHEET_ID,
        name: PAID_SHEET_NAME,
        color: '#be185d',
        rowCount: 50,
        colCount: masterTab?.colCount || 20,
        colWidths: { ...colWidths },
        data: buildInfluencerHeaderData('#fdf2f8', '#be185d'),
      };
      existingRows
        .filter((row) => !isBarterEntry(row))
        .forEach((row) => appendRowToTab(paidTab, row, false, row.brand || PAID_SHEET_NAME));
      wb.tabs.splice(insertAt, 0, paidTab);
    }
  }

  private async saveWorkbook(agencyId: string, wb: any, updatedBy: string, title = 'Influencer Marketing') {
    const dataString = typeof wb === 'string' ? wb : JSON.stringify(wb);
    const now = new Date();
    try {
      await (this.db as any).$executeRawUnsafe(
        'INSERT INTO `Spreadsheet` (id, agencyId, title, data, updatedBy, updatedAt) VALUES (?, ?, ?, ?, ?, ?) ' +
        'ON DUPLICATE KEY UPDATE title = VALUES(title), data = VALUES(data), updatedBy = VALUES(updatedBy), updatedAt = VALUES(updatedAt)',
        this.docId,
        agencyId,
        title,
        dataString,
        updatedBy,
        now
      );
    } catch {}

    try {
      fs.writeFileSync(
        this.getFallbackFile(agencyId),
        JSON.stringify({
          id: this.docId,
          agencyId,
          title,
          data: wb,
          updatedBy,
          updatedAt: now.toISOString(),
        }),
        'utf8'
      );
    } catch {}
  }

  @Get('sheet')
  async getSheet(@CurrentActor() a: Actor) {
    this.checkAccess(a);
    return this.loadWorkbook(a.agencyId, a.name);
  }

  @Put('sheet')
  async updateSheet(@CurrentActor() a: Actor, @Body() body: any) {
    this.checkAccess(a);
    const wb = body.data || body;
    const title = body.title || 'Influencer Marketing';
    await this.saveWorkbook(a.agencyId, wb, a.name, title);
    return { ok: true, updatedAt: new Date().toISOString() };
  }

  @Public()
  @Get('brands')
  async getBrands(@Query('agencyId') agencyQuery?: string, @CurrentActor() a?: Actor) {
    const agencyId = agencyQuery || a?.agencyId || 'mad-o-media';
    try {
      const brandSet = new Set<string>();

      // 1. Fetch created brand sheet tabs from the Influencer spreadsheet
      try {
        const { data: wb } = await this.loadWorkbook(agencyId, 'Public Intake');
        if (wb && Array.isArray(wb.tabs)) {
          wb.tabs.forEach((t: any) => {
            const name = (t.name || '').trim();
            const lowerName = name.toLowerCase();
            if (
              t.id !== 'tab_master' &&
              t.id !== BARTER_SHEET_ID &&
              t.id !== PAID_SHEET_ID &&
              !lowerName.includes('master') &&
              lowerName !== BARTER_SHEET_NAME.toLowerCase() &&
              lowerName !== PAID_SHEET_NAME.toLowerCase() &&
              name.length > 0
            ) {
              brandSet.add(name);
            }
          });
        }
      } catch {}

      // 2. Also fetch active agency clients
      try {
        const clients = await this.db.client.findMany({
          where: { agencyId, active: true },
          select: { name: true },
          orderBy: { name: 'asc' },
        });
        clients.forEach((c) => {
          if (c.name?.trim()) brandSet.add(c.name.trim());
        });
      } catch {}

      return Array.from(brandSet).sort((a, b) => a.localeCompare(b));
    } catch {
      return [];
    }
  }

  /**
   * Helper to append a single influencer submission to the workbook
   */
  private appendInfluencerToWorkbook(wb: any, item: Record<string, any>) {
    // 0. Ensure Master, Barter Collaboration, and Paid Collaboration tabs exist
    this.ensureCollaborationTabs(wb);

    // 1. Find Master tab
    let masterTab = wb.tabs.find((t: any) => t.id === 'tab_master' || (t.name || '').includes('Master'));
    if (!masterTab) {
      masterTab = wb.tabs[0];
    }

    const isBarterSubmission = isBarterEntry(item);
    const collabSheetName = isBarterSubmission ? BARTER_SHEET_NAME : PAID_SHEET_NAME;
    const rawBrand = String(item.brand || '').trim();
    const lowerBrand = rawBrand.toLowerCase();
    const isCustomBrand =
      rawBrand.length > 0 &&
      lowerBrand !== 'general' &&
      lowerBrand !== BARTER_SHEET_NAME.toLowerCase() &&
      lowerBrand !== PAID_SHEET_NAME.toLowerCase();

    const displayBrand = isCustomBrand ? rawBrand : collabSheetName;

    // Populate Master tab row
    appendRowToTab(masterTab, item, isBarterSubmission, displayBrand);

    // 2. Append to the respective Collaboration tab (Barter Collaboration or Paid Collaboration)
    const targetCollabTab = wb.tabs.find((t: any) =>
      isBarterSubmission
        ? t.id === BARTER_SHEET_ID || (t.name || '').toLowerCase().trim() === BARTER_SHEET_NAME.toLowerCase()
        : t.id === PAID_SHEET_ID || (t.name || '').toLowerCase().trim() === PAID_SHEET_NAME.toLowerCase()
    );
    if (targetCollabTab && targetCollabTab.id !== masterTab.id) {
      appendRowToTab(targetCollabTab, item, isBarterSubmission, displayBrand);
    }

    // 3. If an explicit custom brand was specified (e.g. Quick Add or external webhook), also sync to that brand tab
    if (isCustomBrand) {
      let brandTab = wb.tabs.find(
        (t: any) =>
          t.id !== masterTab.id &&
          t.id !== BARTER_SHEET_ID &&
          t.id !== PAID_SHEET_ID &&
          (t.name || '').toLowerCase().trim() === lowerBrand
      );

      const colWidths = masterTab.colWidths || {
        A: 160, B: 150, C: 130, D: 180, E: 130, F: 70, G: 90, H: 120, I: 220, J: 100, K: 150, L: 130, M: 130, N: 110
      };

      if (!brandTab) {
        const newTabId = 'tab_brand_' + Math.random().toString(36).substring(2, 8);
        brandTab = {
          id: newTabId,
          name: rawBrand,
          color: '#e1306c',
          rowCount: 50,
          colCount: 20,
          colWidths: { ...colWidths },
          data: buildInfluencerHeaderData('#fdf2f8', '#be185d'),
        };
        wb.tabs.push(brandTab);
      }

      appendRowToTab(brandTab, item, isBarterSubmission, rawBrand);
    }
  }

  /**
   * Adds an influencer to the specified Brand (Client) sheet without duplicating or disturbing Master/Collab sheets.
   * Creates the Brand sheet tab automatically if it does not exist yet, and merges existing row data from Master.
   */
  private async addInfluencerToBrandSheet(
    agencyId: string,
    brandName: string,
    item: Record<string, any>,
    updatedBy: string
  ): Promise<{ added: boolean; alreadyExists: boolean; brandSheetName?: string }> {
    const cleanBrand = String(brandName || '').trim();
    const lowerBrand = cleanBrand.toLowerCase();
    const reserved = new Set([
      '',
      'general',
      'brand campaign',
      'master influencers',
      BARTER_SHEET_NAME.toLowerCase(),
      PAID_SHEET_NAME.toLowerCase(),
    ]);
    if (reserved.has(lowerBrand)) {
      return { added: false, alreadyExists: false };
    }

    const { data: wb } = await this.loadWorkbook(agencyId, updatedBy);
    this.ensureCollaborationTabs(wb);

    const masterTab = wb.tabs.find((t: any) => t.id === 'tab_master' || (t.name || '').includes('Master')) || wb.tabs[0];
    const targetKey = normalizeInfluencerKey(item.instaId, item.name, item.email);

    // Enrich missing fields from Master tab if creator exists there
    const enriched: Record<string, any> = { ...item };
    if (masterTab?.data) {
      const mRows = masterTab.rowCount || 50;
      for (let r = 2; r <= mRows; r++) {
        const mName = String(masterTab.data[`A${r}`]?.v || '').trim();
        const mInsta = String(masterTab.data[`B${r}`]?.v || '').trim();
        const mEmail = String(masterTab.data[`D${r}`]?.v || '').trim();
        if (!mName && !mInsta && !mEmail) continue;
        if (normalizeInfluencerKey(mInsta, mName, mEmail) === targetKey) {
          enriched.name = enriched.name || mName;
          enriched.instaId = enriched.instaId || mInsta;
          enriched.phone = enriched.phone || String(masterTab.data[`C${r}`]?.v || '').trim();
          enriched.email = enriched.email || mEmail;
          enriched.genre = enriched.genre || String(masterTab.data[`E${r}`]?.v || '').trim();
          enriched.age = enriched.age || String(masterTab.data[`F${r}`]?.v || '').trim();
          enriched.gender = enriched.gender || String(masterTab.data[`G${r}`]?.v || '').trim();
          enriched.city = enriched.city || String(masterTab.data[`H${r}`]?.v || '').trim();
          enriched.address = enriched.address || String(masterTab.data[`I${r}`]?.v || '').trim();
          enriched.followers = enriched.followers || String(masterTab.data[`J${r}`]?.v || '').trim();
          enriched.reel = enriched.reel || String(masterTab.data[`L${r}`]?.v || '').trim();
          enriched.story = enriched.story || String(masterTab.data[`M${r}`]?.v || '').trim();
          break;
        }
      }
    }

    // Find or create Brand tab
    let brandTab = wb.tabs.find(
      (t: any) =>
        t.id !== masterTab.id &&
        t.id !== BARTER_SHEET_ID &&
        t.id !== PAID_SHEET_ID &&
        (t.name || '').toLowerCase().trim() === lowerBrand
    );

    const colWidths = masterTab?.colWidths || {
      A: 160, B: 150, C: 130, D: 180, E: 130, F: 70, G: 90, H: 120, I: 220, J: 100, K: 150, L: 130, M: 130, N: 110,
    };

    if (!brandTab) {
      brandTab = {
        id: 'tab_brand_' + Math.random().toString(36).substring(2, 8),
        name: cleanBrand,
        color: '#e1306c',
        rowCount: 50,
        colCount: masterTab?.colCount || 20,
        colWidths: { ...colWidths },
        data: buildInfluencerHeaderData('#fdf2f8', '#be185d'),
      };
      wb.tabs.push(brandTab);
    }

    // Unmark from deletedBrands if previously deleted
    if (Array.isArray(wb.deletedBrands)) {
      wb.deletedBrands = wb.deletedBrands.filter(
        (b: string) => String(b || '').toLowerCase().trim() !== lowerBrand
      );
    }

    // Check if influencer already exists on this Brand tab (avoid duplicates)
    const bRowCount = brandTab.rowCount || 50;
    for (let r = 2; r <= bRowCount; r++) {
      const bName = String(brandTab.data?.[`A${r}`]?.v || '').trim();
      const bInsta = String(brandTab.data?.[`B${r}`]?.v || '').trim();
      const bEmail = String(brandTab.data?.[`D${r}`]?.v || '').trim();
      if (!bName && !bInsta && !bEmail) continue;
      if (targetKey && normalizeInfluencerKey(bInsta, bName, bEmail) === targetKey) {
        return { added: false, alreadyExists: true, brandSheetName: brandTab.name };
      }
    }

    // Remove from brandTab.excludedKeys if explicitly re-assigned via Email/Schedule
    if (Array.isArray(brandTab.excludedKeys) && targetKey) {
      brandTab.excludedKeys = brandTab.excludedKeys.filter((k: string) => k !== targetKey);
    }

    const isBarter = isBarterEntry(enriched);
    if (isBarter) {
      if (!enriched.reel) enriched.reel = 'Barter';
      if (!enriched.story) enriched.story = 'Barter';
    }
    appendRowToTab(brandTab, enriched, isBarter, brandTab.name);
    await this.saveWorkbook(agencyId, wb, updatedBy, 'Influencer Marketing');
    return { added: true, alreadyExists: false, brandSheetName: brandTab.name };
  }

  /**
   * Public Webhook endpoint for Google Forms & Public Intake Form
   */
  @Public()
  @Post('webhook')
  async handleWebhook(@Body() rawBody: any, @Query('agencyId') agencyQuery?: string) {
    const agencyId = agencyQuery || rawBody?.agencyId || 'mad-o-media';

    const isBarter =
      rawBody.isBarter === true ||
      rawBody.collaborationType === 'Barter' ||
      rawBody['Collaboration Type'] === 'Barter' ||
      rawBody.type === 'barter';

    // Normalize field names (supports multiple variations from Google Forms / Webhooks)
    const normalized: Record<string, string> = {
      name:
        rawBody.name ||
        rawBody['Name'] ||
        rawBody['Full Name'] ||
        rawBody['Influencer Name'] ||
        '',
      instaId:
        rawBody.instaId ||
        rawBody.instaUrl ||
        rawBody.instagram ||
        rawBody['Insta Id'] ||
        rawBody['Instagram Handle'] ||
        rawBody['Instagram Profile URL'] ||
        rawBody['Instagram URL'] ||
        rawBody['Profile URL'] ||
        rawBody['Instagram'] ||
        rawBody['Insta ID'] ||
        '',
      phone:
        rawBody.phone ||
        rawBody.mobile ||
        rawBody['Phone'] ||
        rawBody['Phone Number'] ||
        rawBody['WhatsApp'] ||
        rawBody['Contact'] ||
        '',
      email:
        rawBody.email ||
        rawBody['Email'] ||
        rawBody['Email Address'] ||
        '',
      genre:
        rawBody.genre ||
        rawBody.niche ||
        rawBody.category ||
        rawBody['Genre'] ||
        rawBody['Niche'] ||
        rawBody['Category'] ||
        '',
      age: String(
        rawBody.age ||
        rawBody['Age'] ||
        ''
      ),
      gender:
        rawBody.gender ||
        rawBody['Gender'] ||
        '',
      city:
        rawBody.city ||
        rawBody['City'] ||
        rawBody['Location'] ||
        '',
      address:
        rawBody.address ||
        rawBody['Address'] ||
        rawBody['Shipping Address'] ||
        '',
      followers: String(
        rawBody.followers ||
        rawBody['Followers'] ||
        rawBody['Follower Count'] ||
        ''
      ),
      brand:
        rawBody.brand ||
        rawBody['Brand'] ||
        rawBody['Brand Name'] ||
        rawBody['Campaign'] ||
        (isBarter ? BARTER_SHEET_NAME : PAID_SHEET_NAME),
      reel: String(
        rawBody.reel ||
        rawBody.commercialReel ||
        rawBody['Reel'] ||
        rawBody['Commercials Reel'] ||
        rawBody['Reel Rate'] ||
        rawBody['Reel Commercial'] ||
        (isBarter ? 'Barter' : '')
      ),
      story: String(
        rawBody.story ||
        rawBody.commercialStory ||
        rawBody['Story'] ||
        rawBody['Commercials Story'] ||
        rawBody['Story Rate'] ||
        rawBody['Story Commercial'] ||
        (isBarter ? 'Barter' : '')
      ),
      status: rawBody.status || (isBarter ? 'Barter Collab' : 'New Intake'),
      collaborationType: isBarter ? 'Barter' : 'Commercial',
    };

    if (!normalized.name && !normalized.instaId && !normalized.email) {
      return { ok: false, message: 'Invalid payload: at least name or instaId required' };
    }

    const { data: wb } = await this.loadWorkbook(agencyId, 'Google Form / Webhook');
    this.appendInfluencerToWorkbook(wb, normalized);
    await this.saveWorkbook(agencyId, wb, 'Google Form / Webhook', 'Influencer Marketing');

    // Notify internal SMM and Admin users
    try {
      const internalUsers = await this.db.user.findMany({
        where: { agencyId, active: true },
        include: { role: true },
      });
      const targetUserIds = internalUsers
        .filter((u) => {
          if (u.role.isSuperAdmin) return true;
          const r = u.role.name.toLowerCase();
          return r === 'admin' || r === 'smm' || r === 'social media manager' || r === 'developer';
        })
        .map((u) => u.id);

      if (targetUserIds.length > 0) {
        await this.db.atomic(async (tx) => {
          await this.notifications.emit(
            tx,
            targetUserIds,
            {
              event: 'influencer.submission',
              title: `🌟 New Influencer: ${normalized.name || normalized.instaId}`,
              body: `${normalized.instaId} (${normalized.followers} followers) submitted for ${normalized.brand}. Rates: Reel ${normalized.reel || 'N/A'}, Story ${normalized.story || 'N/A'}.`,
              href: '/influencer-marketing',
              key: `influencer:${Date.now()}:${normalized.instaId || normalized.name}`,
            },
            agencyId
          );
        });
      }
    } catch {}

    return {
      ok: true,
      message: `Influencer record added successfully to ${isBarter ? BARTER_SHEET_NAME : PAID_SHEET_NAME} and Master sheets`,
      data: normalized,
    };
  }

  /**
   * Internal quick-add endpoint from modal
   */
  @Post('quick-add')
  async quickAdd(@CurrentActor() a: Actor, @Body() body: any) {
    this.checkAccess(a);
    const { data: wb } = await this.loadWorkbook(a.agencyId, a.name);
    this.appendInfluencerToWorkbook(wb, body);
    await this.saveWorkbook(a.agencyId, wb, a.name, 'Influencer Marketing');
    return { ok: true, message: 'Creator added successfully' };
  }

  /**
   * Returns all influencer schedules, track history, provider status & manager defaults
   */
  @Get('ops')
  async getOps(@CurrentActor() a: Actor) {
    this.checkAccess(a);
    const store = await this.ops.loadOps(a.agencyId);
    let userContact: { phone?: string | null; whatsapp?: string | null } = {};
    try {
      const u = await this.db.user.findUnique({
        where: { id: a.id },
        select: { phone: true, whatsapp: true },
      });
      if (u) userContact = u;
    } catch {}

    const brands = await this.getBrands(a.agencyId, a);

    return {
      ok: true,
      brands,
      schedules: store.schedules.sort(
        (x, y) => new Date(x.scheduledAt).getTime() - new Date(y.scheduledAt).getTime()
      ),
      history: store.history.sort(
        (x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime()
      ),
      emailConfigured: this.ops.isEmailConfigured(),
      whatsappConfigured: this.ops.isWhatsappConfigured(),
      managerDefaults: {
        id: a.id,
        name: a.name,
        email: a.email,
        whatsapp: userContact.whatsapp || userContact.phone || '',
      },
    };
  }

  /**
   * Send editable Email with T&C (or draft reminder / schedule confirmation) to influencer
   */
  @Post('send-email')
  async sendEmail(@CurrentActor() a: Actor, @Body() raw: any) {
    this.checkAccess(a);
    const schema = z.object({
      to: z.string().email('Please provide a valid recipient email address'),
      subject: z.string().min(1, 'Subject is required'),
      body: z.string().min(1, 'Email body is required'),
      terms: z.string().optional().default(''),
      influencerName: z.string().optional().default(''),
      instaId: z.string().optional().default(''),
      phone: z.string().optional().default(''),
      genre: z.string().optional().default(''),
      age: z.string().optional().default(''),
      gender: z.string().optional().default(''),
      city: z.string().optional().default(''),
      address: z.string().optional().default(''),
      followers: z.string().optional().default(''),
      reel: z.string().optional().default(''),
      story: z.string().optional().default(''),
      brand: z.string().optional().default('General'),
      collaborationType: z.enum(['Paid', 'Barter']).optional().default('Paid'),
      deliverables: z.string().optional().default(''),
      scheduleId: z.string().optional(),
      attachCalendar: z.boolean().optional().default(true),
      kind: z.enum(['tc_invite', 'draft_reminder', 'schedule_confirmation']).optional().default('tc_invite'),
    });
    const d = schema.parse(raw);

    const store = await this.ops.loadOps(a.agencyId);
    let linkedSchedule: InfluencerSchedule | undefined;
    if (d.scheduleId) {
      linkedSchedule = store.schedules.find((s) => s.id === d.scheduleId);
    }

    let icsContent: string | undefined;
    if (d.attachCalendar && linkedSchedule) {
      icsContent = generateIcsContent(linkedSchedule);
    }

    const result = await this.ops.sendEmailViaResend({
      to: d.to,
      subject: d.subject,
      bodyText: d.body,
      termsText: d.terms,
      brand: d.brand,
      influencerName: d.influencerName,
      cc: a.email ? [a.email] : undefined,
      icsContent,
      icsFilename: linkedSchedule
        ? `${linkedSchedule.brand.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-schedule.ics`
        : 'campaign-schedule.ics',
    });

    const influencerKey = normalizeInfluencerKey(d.instaId, d.influencerName, d.to);
    const nowIso = new Date().toISOString();

    if (linkedSchedule && d.kind === 'draft_reminder') {
      linkedSchedule.draftReminderSentAt = nowIso;
      if (linkedSchedule.status === 'SCHEDULED' || linkedSchedule.status === 'DELIVERED') {
        linkedSchedule.status = 'DRAFT_REMINDED';
      }
      linkedSchedule.updatedAt = nowIso;
    }

    const historyEntry = await this.ops.addHistory(store, {
      agencyId: a.agencyId,
      influencerKey,
      influencerName: d.influencerName || d.to,
      instaId: d.instaId,
      brand: d.brand,
      scheduleId: linkedSchedule?.id,
      type: d.kind === 'draft_reminder' ? 'DRAFT_REMINDER_SENT' : 'EMAIL_TC_SENT',
      title:
        d.kind === 'draft_reminder'
          ? `Draft Reminder Email ${result.sent ? 'Sent' : 'Prepared'}`
          : `Email & T&C ${result.sent ? 'Sent' : 'Prepared'}`,
      details: `To: ${d.to} • Subject: ${d.subject}${d.terms ? ' (with T&C)' : ''}${icsContent ? ' • .ics invite attached' : ''}${!result.sent ? ' [Logged; email provider not configured]' : ''}`,
      eventDate: nowIso,
      deliverable: d.deliverables || linkedSchedule?.deliverables,
      actorName: a.name,
      meta: {
        to: d.to,
        subject: d.subject,
        sentViaProvider: result.sent,
        providerId: result.providerId,
        kind: d.kind,
      },
    });

    // Auto-add influencer to the selected Brand (Client) sheet (deduplicated)
    let brandSheetResult: { added: boolean; alreadyExists: boolean; brandSheetName?: string } = {
      added: false,
      alreadyExists: false,
    };
    try {
      brandSheetResult = await this.addInfluencerToBrandSheet(
        a.agencyId,
        d.brand,
        {
          name: d.influencerName || d.to,
          instaId: d.instaId,
          phone: d.phone,
          email: d.to,
          genre: d.genre,
          age: d.age,
          gender: d.gender,
          city: d.city,
          address: d.address,
          followers: d.followers,
          reel: d.collaborationType === 'Barter' ? 'Barter' : d.reel,
          story: d.collaborationType === 'Barter' ? 'Barter' : d.story,
          collaborationType: d.collaborationType === 'Barter' ? 'Barter' : 'Commercial',
          isBarter: d.collaborationType === 'Barter',
          status: d.collaborationType === 'Barter' ? 'Barter Collab' : 'Invited (T&C)',
        },
        a.name
      );
    } catch {}

    await this.ops.saveOps(a.agencyId, store, a.name);

    return {
      ok: true,
      sent: result.sent,
      error: result.error,
      mailtoUrl: result.mailtoUrl,
      historyEntry,
      addedToBrandSheet: brandSheetResult.added,
      brandSheetName: brandSheetResult.brandSheetName,
      message: result.sent
        ? `Email sent to ${d.to}${brandSheetResult.added && brandSheetResult.brandSheetName ? ` & added to "${brandSheetResult.brandSheetName}" sheet` : ''}`
        : 'Email logged in track history (configure SMTP or Resend to send directly — open your email app to send)',
    };
  }

  /**
   * Create a campaign / shoot appointment on the Influencer Calendar
   * Automatically tracks 1-day before & 6-hour before reminders + draft due WhatsApp alert
   */
  @Post('schedules')
  async createSchedule(@CurrentActor() a: Actor, @Body() raw: any) {
    this.checkAccess(a);
    const schema = z.object({
      influencerName: z.string().min(1, 'Influencer name is required'),
      instaId: z.string().optional().default(''),
      email: z.string().optional().default(''),
      phone: z.string().optional().default(''),
      genre: z.string().optional().default(''),
      age: z.string().optional().default(''),
      gender: z.string().optional().default(''),
      city: z.string().optional().default(''),
      address: z.string().optional().default(''),
      followers: z.string().optional().default(''),
      reel: z.string().optional().default(''),
      story: z.string().optional().default(''),
      brand: z.string().min(1, 'Brand / campaign is required'),
      collaborationType: z.enum(['Paid', 'Barter']).optional().default('Paid'),
      commercialAmount: z.string().optional().default(''),
      deliverables: z.string().optional().default(''),
      scheduledAt: z.string().min(1, 'Schedule date & time is required'),
      location: z.string().optional().default(''),
      draftDueAt: z.string().optional(),
      managerWhatsapp: z.string().optional().default(''),
      notes: z.string().optional().default(''),
      sendCalendarEmail: z.boolean().optional().default(false),
    });
    const d = schema.parse(raw);

    const parsedDate = new Date(d.scheduledAt);
    if (Number.isNaN(parsedDate.getTime())) {
      return { ok: false, message: 'Invalid scheduled date/time' };
    }

    let managerWhatsapp = d.managerWhatsapp.trim();
    if (!managerWhatsapp) {
      try {
        const u = await this.db.user.findUnique({
          where: { id: a.id },
          select: { whatsapp: true, phone: true },
        });
        managerWhatsapp = u?.whatsapp || u?.phone || '';
      } catch {}
    }

    const store = await this.ops.loadOps(a.agencyId);
    const nowIso = new Date().toISOString();
    const influencerKey = normalizeInfluencerKey(d.instaId, d.influencerName, d.email);

    const schedule: InfluencerSchedule = {
      id: 'sch_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36),
      agencyId: a.agencyId,
      influencerKey,
      influencerName: d.influencerName.trim(),
      instaId: d.instaId.trim(),
      email: d.email.trim(),
      phone: d.phone.trim(),
      brand: d.brand.trim(),
      collaborationType: d.collaborationType,
      commercialAmount: d.collaborationType === 'Barter' ? 'Barter' : d.commercialAmount.trim(),
      deliverables: d.deliverables.trim(),
      scheduledAt: parsedDate.toISOString(),
      location: d.location.trim(),
      draftDueAt: d.draftDueAt && !Number.isNaN(new Date(d.draftDueAt).getTime()) ? new Date(d.draftDueAt).toISOString() : undefined,
      managerUserId: a.id,
      managerName: a.name,
      managerEmail: a.email,
      managerWhatsapp,
      status: 'SCHEDULED',
      paymentStatus: d.collaborationType === 'Barter' ? 'BARTER' : 'UNPAID',
      notes: d.notes.trim(),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    store.schedules.push(schedule);

    const whenText = formatScheduleDateIST(schedule.scheduledAt);
    await this.ops.addHistory(store, {
      agencyId: a.agencyId,
      influencerKey,
      influencerName: schedule.influencerName,
      instaId: schedule.instaId,
      brand: schedule.brand,
      scheduleId: schedule.id,
      type: 'SCHEDULED',
      title: `Scheduled on Calendar (${schedule.collaborationType})`,
      details: `Date: ${whenText}${schedule.location ? ` • Location: ${schedule.location}` : ''}${schedule.deliverables ? ` • Deliverables: ${schedule.deliverables}` : ''} • Auto-reminders: 1 day & 6 hours before`,
      eventDate: schedule.scheduledAt,
      amount: schedule.commercialAmount,
      deliverable: schedule.deliverables,
      actorName: a.name,
    });

    let emailResult: any = null;
    if (d.sendCalendarEmail && schedule.email) {
      const ics = generateIcsContent(schedule);
      emailResult = await this.ops.sendEmailViaResend({
        to: schedule.email,
        subject: `Campaign Schedule Confirmed: ${schedule.brand} — ${whenText}`,
        bodyText: `Hi ${schedule.influencerName},\n\nYour collaboration schedule with ${schedule.brand} has been confirmed on our calendar:\n\nDate & Time: ${whenText}\nLocation: ${schedule.location || 'To be confirmed'}\nCollaboration: ${schedule.collaborationType}${schedule.commercialAmount ? ` (${schedule.commercialAmount})` : ''}\nDeliverables: ${schedule.deliverables || 'As agreed'}\n${schedule.draftDueAt ? `Draft Due: ${formatScheduleDateIST(schedule.draftDueAt)}\n` : ''}\nYou will also receive reminders 1 day before and 6 hours before on the same day. Please find the calendar invite (.ics) attached.\n\nBest regards,\n${a.name}\nMad O Media`,
        brand: schedule.brand,
        influencerName: schedule.influencerName,
        cc: a.email ? [a.email] : undefined,
        icsContent: ics,
        icsFilename: `${schedule.brand.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-schedule.ics`,
      });
    }

    // Auto-add influencer to the selected Brand (Client) sheet (deduplicated)
    let brandSheetResult: { added: boolean; alreadyExists: boolean; brandSheetName?: string } = {
      added: false,
      alreadyExists: false,
    };
    try {
      brandSheetResult = await this.addInfluencerToBrandSheet(
        a.agencyId,
        schedule.brand,
        {
          name: schedule.influencerName,
          instaId: schedule.instaId,
          phone: schedule.phone,
          email: schedule.email,
          genre: d.genre,
          age: d.age,
          gender: d.gender,
          city: d.city,
          address: d.address,
          followers: d.followers,
          reel: schedule.collaborationType === 'Barter' ? 'Barter' : (d.reel || schedule.commercialAmount),
          story: schedule.collaborationType === 'Barter' ? 'Barter' : d.story,
          collaborationType: schedule.collaborationType === 'Barter' ? 'Barter' : 'Commercial',
          isBarter: schedule.collaborationType === 'Barter',
          status: schedule.collaborationType === 'Barter' ? 'Barter Collab' : 'Scheduled',
        },
        a.name
      );
    } catch {}

    await this.ops.saveOps(a.agencyId, store, a.name);

    const waText = `📅 Scheduled: ${schedule.influencerName} × ${schedule.brand}\nWhen: ${whenText}${schedule.location ? `\nWhere: ${schedule.location}` : ''}\nDeliverables: ${schedule.deliverables || 'As agreed'}${schedule.draftDueAt ? `\nDraft Due: ${formatScheduleDateIST(schedule.draftDueAt)}` : ''}`;

    return {
      ok: true,
      schedule,
      addedToBrandSheet: brandSheetResult.added,
      brandSheetName: brandSheetResult.brandSheetName,
      icsUrl: `/api/influencers/schedules/${schedule.id}/ics`,
      googleCalendarUrl: buildGoogleCalendarUrl(schedule),
      whatsappManagerUrl: buildWhatsAppUrl(managerWhatsapp, waText),
      emailResult,
      message: brandSheetResult.added && brandSheetResult.brandSheetName
        ? `Scheduled & added to "${brandSheetResult.brandSheetName}" sheet with 1-day & 6-hour reminders`
        : 'Appointment added to Influencer Calendar with 1-day & 6-hour reminders',
    };
  }

  /**
   * Update a schedule (e.g. reschedule, mark DELIVERED, mark PAID, cancel, update manager WhatsApp)
   */
  @Patch('schedules/:id')
  async updateSchedule(@CurrentActor() a: Actor, @Param('id') id: string, @Body() raw: any) {
    this.checkAccess(a);
    const store = await this.ops.loadOps(a.agencyId);
    const sched = store.schedules.find((s) => s.id === id);
    if (!sched) throw new NotFoundException('Schedule not found');

    const prevStatus = sched.status;
    const prevPayment = sched.paymentStatus;
    const nowIso = new Date().toISOString();

    if (typeof raw.scheduledAt === 'string' && !Number.isNaN(new Date(raw.scheduledAt).getTime())) {
      const nextIso = new Date(raw.scheduledAt).toISOString();
      if (nextIso !== sched.scheduledAt) {
        sched.scheduledAt = nextIso;
        // Reset reminder flags when rescheduled
        sched.remind1DaySentAt = undefined;
        sched.remind6HourSentAt = undefined;
      }
    }
    if (raw.draftDueAt !== undefined) {
      sched.draftDueAt =
        raw.draftDueAt && !Number.isNaN(new Date(raw.draftDueAt).getTime())
          ? new Date(raw.draftDueAt).toISOString()
          : undefined;
    }
    if (typeof raw.location === 'string') sched.location = raw.location.trim();
    if (typeof raw.deliverables === 'string') sched.deliverables = raw.deliverables.trim();
    if (typeof raw.deliverableSummary === 'string') sched.deliverableSummary = raw.deliverableSummary.trim();
    if (typeof raw.commercialAmount === 'string') sched.commercialAmount = raw.commercialAmount.trim();
    if (typeof raw.managerWhatsapp === 'string') sched.managerWhatsapp = raw.managerWhatsapp.trim();
    if (typeof raw.notes === 'string') sched.notes = raw.notes.trim();
    if (typeof raw.paidAmount === 'string') sched.paidAmount = raw.paidAmount.trim();
    if (typeof raw.paidAt === 'string') sched.paidAt = raw.paidAt;
    if (typeof raw.deliveredAt === 'string') sched.deliveredAt = raw.deliveredAt;
    if (typeof raw.status === 'string') sched.status = raw.status as any;
    if (typeof raw.paymentStatus === 'string') sched.paymentStatus = raw.paymentStatus as any;

    sched.updatedAt = nowIso;

    // Auto-log track history for status/payment milestones
    if (sched.status === 'DELIVERED' && prevStatus !== 'DELIVERED') {
      sched.deliveredAt = sched.deliveredAt || nowIso;
      await this.ops.addHistory(store, {
        agencyId: a.agencyId,
        influencerKey: sched.influencerKey,
        influencerName: sched.influencerName,
        instaId: sched.instaId,
        brand: sched.brand,
        scheduleId: sched.id,
        type: 'DELIVERED',
        title: 'Deliverable Completed',
        details: sched.deliverableSummary || sched.deliverables || 'Campaign deliverable marked completed',
        eventDate: sched.deliveredAt,
        deliverable: sched.deliverableSummary || sched.deliverables,
        actorName: a.name,
      });
    }

    if (
      (sched.paymentStatus === 'PAID' && prevPayment !== 'PAID') ||
      (sched.status === 'PAID' && prevStatus !== 'PAID')
    ) {
      sched.paymentStatus = 'PAID';
      sched.status = 'PAID';
      sched.paidAt = sched.paidAt || nowIso;
      await this.ops.addHistory(store, {
        agencyId: a.agencyId,
        influencerKey: sched.influencerKey,
        influencerName: sched.influencerName,
        instaId: sched.instaId,
        brand: sched.brand,
        scheduleId: sched.id,
        type: 'PAYMENT_RECEIVED',
        title: 'Payment Completed (Got Paid)',
        details: `Paid ${sched.paidAmount || sched.commercialAmount || 'Agreed amount'} for ${sched.brand}${sched.deliverables ? ` (${sched.deliverables})` : ''}`,
        eventDate: sched.paidAt,
        amount: sched.paidAmount || sched.commercialAmount,
        deliverable: sched.deliverableSummary || sched.deliverables,
        actorName: a.name,
      });
    }

    if (sched.status === 'CANCELLED' && prevStatus !== 'CANCELLED') {
      await this.ops.addHistory(store, {
        agencyId: a.agencyId,
        influencerKey: sched.influencerKey,
        influencerName: sched.influencerName,
        instaId: sched.instaId,
        brand: sched.brand,
        scheduleId: sched.id,
        type: 'CANCELLED',
        title: 'Schedule Cancelled',
        details: raw.notes || `Cancelled campaign schedule for ${sched.brand}`,
        eventDate: nowIso,
        actorName: a.name,
      });
    }

    await this.ops.saveOps(a.agencyId, store, a.name);
    return { ok: true, schedule: sched };
  }

  /**
   * Delete a schedule
   */
  @Delete('schedules/:id')
  async deleteSchedule(@CurrentActor() a: Actor, @Param('id') id: string) {
    this.checkAccess(a);
    const store = await this.ops.loadOps(a.agencyId);
    const before = store.schedules.length;
    store.schedules = store.schedules.filter((s) => s.id !== id);
    if (store.schedules.length === before) throw new NotFoundException('Schedule not found');
    await this.ops.saveOps(a.agencyId, store, a.name);
    return { ok: true };
  }

  /**
   * Download .ics calendar file with 1-day before (-P1D) & 6-hour before (-PT6H) alarms
   */
  @Public()
  @Get('schedules/:id/ics')
  async downloadIcs(@Param('id') id: string, @Query('agencyId') agencyQuery: string, @Res() res: any) {
    const agencyId = agencyQuery || 'mad-o-media';
    const store = await this.ops.loadOps(agencyId);
    const sched = store.schedules.find((s) => s.id === id);
    if (!sched) {
      res.status(404).send('Schedule not found');
      return;
    }
    const ics = generateIcsContent(sched);
    const safeName = `${sched.brand}-${sched.influencerName}`.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.ics"`);
    res.send(ics);
  }

  /**
   * Trigger post-deliverable Draft Reminder (Email to influencer + WhatsApp reminder to manager)
   */
  @Post('schedules/:id/draft-reminder')
  async sendDraftReminder(@CurrentActor() a: Actor, @Param('id') id: string, @Body() raw: any) {
    this.checkAccess(a);
    const store = await this.ops.loadOps(a.agencyId);
    const sched = store.schedules.find((s) => s.id === id);
    if (!sched) throw new NotFoundException('Schedule not found');

    const nowIso = new Date().toISOString();
    const sendEmailFlag = raw?.sendEmail !== false;
    const sendWhatsappFlag = raw?.sendWhatsappToManager !== false;
    const emailSubject =
      raw?.emailSubject || `Draft Submission Reminder: ${sched.brand} × ${sched.influencerName}`;
    const emailBody =
      raw?.emailBody ||
      `Hi ${sched.influencerName},\n\nHope you had a great time collaborating with ${sched.brand}!\n\nThis is a friendly reminder to share the draft for your deliverable (${sched.deliverables || 'as discussed'}) so our team can review and approve it before posting.\n\nPlease reply to this email with the draft link.\n\nWarm regards,\n${a.name}\nMad O Media`;

    const managerPhone = (raw?.managerWhatsapp || sched.managerWhatsapp || '').trim();
    const managerWaMessage =
      raw?.managerWhatsappMessage ||
      `Follow up with ${sched.influencerName} (${sched.instaId || sched.phone || 'N/A'}) for the ${sched.brand} draft! Deliverable: ${sched.deliverables || 'As agreed'}.`;
    const influencerWaMessage =
      raw?.influencerWhatsappMessage ||
      `Hi ${sched.influencerName}! Quick reminder to share the draft for ${sched.brand} (${sched.deliverables || 'deliverable'}). Thanks!`;

    let emailResult: any = null;
    if (sendEmailFlag && sched.email) {
      emailResult = await this.ops.sendEmailViaResend({
        to: raw?.to || sched.email,
        subject: emailSubject,
        bodyText: emailBody,
        brand: sched.brand,
        influencerName: sched.influencerName,
        cc: a.email ? [a.email] : undefined,
      });
      sched.draftReminderSentAt = nowIso;
      if (sched.status === 'SCHEDULED' || sched.status === 'DELIVERED') {
        sched.status = 'DRAFT_REMINDED';
      }
      await this.ops.addHistory(store, {
        agencyId: a.agencyId,
        influencerKey: sched.influencerKey,
        influencerName: sched.influencerName,
        instaId: sched.instaId,
        brand: sched.brand,
        scheduleId: sched.id,
        type: 'DRAFT_REMINDER_SENT',
        title: `Draft Reminder Email ${emailResult.sent ? 'Sent' : 'Prepared'}`,
        details: `To: ${raw?.to || sched.email} • ${emailSubject}`,
        eventDate: nowIso,
        deliverable: sched.deliverables,
        actorName: a.name,
      });
    }

    let managerWaResult: any = null;
    if (sendWhatsappFlag) {
      if (managerPhone) sched.managerWhatsapp = managerPhone;
      managerWaResult = await this.ops.sendWhatsAppToManager({
        phone: managerPhone,
        title: `📲 Draft Reminder: ${sched.influencerName} × ${sched.brand}`,
        message: managerWaMessage,
        link: process.env.APP_URL ? `${process.env.APP_URL}/influencer-marketing` : undefined,
      });
      sched.whatsappManagerSentAt = nowIso;
      await this.ops.addHistory(store, {
        agencyId: a.agencyId,
        influencerKey: sched.influencerKey,
        influencerName: sched.influencerName,
        instaId: sched.instaId,
        brand: sched.brand,
        scheduleId: sched.id,
        type: 'WHATSAPP_REMINDER',
        title: `Manager WhatsApp Draft Reminder ${managerWaResult.sent ? 'Sent' : 'Ready'}`,
        details: managerWaMessage,
        eventDate: nowIso,
        deliverable: sched.deliverables,
        actorName: a.name,
      });
    }

    // Also emit an in-app + web push notification to the manager
    try {
      await this.db.atomic(async (tx) => {
        await this.notifications.emit(
          tx,
          [sched.managerUserId || a.id],
          {
            event: 'influencer.draft_reminder',
            title: `📲 Draft Follow-up: ${sched.influencerName} × ${sched.brand}`,
            body: managerWaMessage,
            href: '/influencer-marketing',
            key: `inf:manual-draft:${sched.id}:${Date.now()}`,
          },
          a.agencyId
        );
      });
    } catch {}

    sched.updatedAt = nowIso;
    await this.ops.saveOps(a.agencyId, store, a.name);

    return {
      ok: true,
      schedule: sched,
      emailResult,
      managerWhatsappResult: managerWaResult,
      managerWhatsappUrl: buildWhatsAppUrl(managerPhone, `📲 Draft Reminder: ${sched.influencerName} × ${sched.brand}\n\n${managerWaMessage}`),
      influencerWhatsappUrl: buildWhatsAppUrl(sched.phone, influencerWaMessage),
    };
  }

  /**
   * Direct Draft Reminder without requiring an existing schedule (from a sheet row)
   */
  @Post('draft-reminder-quick')
  async sendQuickDraftReminder(@CurrentActor() a: Actor, @Body() raw: any) {
    this.checkAccess(a);
    const influencerName = String(raw?.influencerName || '').trim();
    const instaId = String(raw?.instaId || '').trim();
    const brand = String(raw?.brand || 'General').trim();
    const email = String(raw?.email || '').trim();
    const phone = String(raw?.phone || '').trim();
    const deliverables = String(raw?.deliverables || '').trim();
    const managerWhatsapp = String(raw?.managerWhatsapp || '').trim();
    const emailSubject = raw?.emailSubject || `Draft Submission Reminder: ${brand} × ${influencerName}`;
    const emailBody =
      raw?.emailBody ||
      `Hi ${influencerName},\n\nFriendly reminder to share the draft for ${brand} (${deliverables || 'as discussed'}) so our team can review it before posting.\n\nWarm regards,\n${a.name}\nMad O Media`;
    const managerWaMessage =
      raw?.managerWhatsappMessage ||
      `Follow up with ${influencerName} (${instaId || phone || 'N/A'}) for the ${brand} draft! Deliverable: ${deliverables || 'As agreed'}.`;
    const influencerWaMessage =
      raw?.influencerWhatsappMessage ||
      `Hi ${influencerName}! Quick reminder to share the draft for ${brand} (${deliverables || 'deliverable'}). Thanks!`;

    const store = await this.ops.loadOps(a.agencyId);
    const nowIso = new Date().toISOString();
    const influencerKey = normalizeInfluencerKey(instaId, influencerName, email);

    let emailResult: any = null;
    if (raw?.sendEmail !== false && email) {
      emailResult = await this.ops.sendEmailViaResend({
        to: email,
        subject: emailSubject,
        bodyText: emailBody,
        brand,
        influencerName,
        cc: a.email ? [a.email] : undefined,
      });
      await this.ops.addHistory(store, {
        agencyId: a.agencyId,
        influencerKey,
        influencerName: influencerName || email,
        instaId,
        brand,
        type: 'DRAFT_REMINDER_SENT',
        title: `Draft Reminder Email ${emailResult.sent ? 'Sent' : 'Prepared'}`,
        details: `To: ${email} • ${emailSubject}`,
        eventDate: nowIso,
        deliverable: deliverables,
        actorName: a.name,
      });
    }

    let managerWaResult: any = null;
    if (raw?.sendWhatsappToManager !== false) {
      managerWaResult = await this.ops.sendWhatsAppToManager({
        phone: managerWhatsapp,
        title: `📲 Draft Reminder: ${influencerName} × ${brand}`,
        message: managerWaMessage,
        link: process.env.APP_URL ? `${process.env.APP_URL}/influencer-marketing` : undefined,
      });
      await this.ops.addHistory(store, {
        agencyId: a.agencyId,
        influencerKey,
        influencerName: influencerName || brand,
        instaId,
        brand,
        type: 'WHATSAPP_REMINDER',
        title: `Manager WhatsApp Draft Reminder ${managerWaResult.sent ? 'Sent' : 'Ready'}`,
        details: managerWaMessage,
        eventDate: nowIso,
        deliverable: deliverables,
        actorName: a.name,
      });
    }

    await this.ops.saveOps(a.agencyId, store, a.name);

    return {
      ok: true,
      emailResult,
      managerWhatsappResult: managerWaResult,
      managerWhatsappUrl: buildWhatsAppUrl(managerWhatsapp, `📲 Draft Reminder: ${influencerName} × ${brand}\n\n${managerWaMessage}`),
      influencerWhatsappUrl: buildWhatsAppUrl(phone, influencerWaMessage),
    };
  }

  /**
   * Fetch Track History (optionally filtered by influencer key)
   */
  @Get('history')
  async getHistory(@CurrentActor() a: Actor, @Query('key') key?: string) {
    this.checkAccess(a);
    const store = await this.ops.loadOps(a.agencyId);
    const filtered = key
      ? store.history.filter((h) => h.influencerKey === key)
      : store.history;
    return {
      ok: true,
      history: filtered.sort(
        (x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime()
      ),
    };
  }

  /**
   * Log a Track History entry (e.g. Delivered, Got Paid, Visit Date, Note)
   */
  @Post('history')
  async createHistory(@CurrentActor() a: Actor, @Body() raw: any) {
    this.checkAccess(a);
    const schema = z.object({
      influencerName: z.string().min(1),
      instaId: z.string().optional().default(''),
      email: z.string().optional().default(''),
      brand: z.string().optional().default('General'),
      scheduleId: z.string().optional(),
      type: z.enum([
        'EMAIL_TC_SENT',
        'SCHEDULED',
        'REMINDER_1D',
        'REMINDER_6H',
        'DELIVERED',
        'DRAFT_REMINDER_SENT',
        'WHATSAPP_REMINDER',
        'PAYMENT_RECEIVED',
        'CANCELLED',
        'NOTE',
      ]),
      title: z.string().min(1),
      details: z.string().optional().default(''),
      eventDate: z.string().optional(),
      amount: z.string().optional().default(''),
      deliverable: z.string().optional().default(''),
    });
    const d = schema.parse(raw);

    const store = await this.ops.loadOps(a.agencyId);
    const influencerKey = normalizeInfluencerKey(d.instaId, d.influencerName, d.email);
    const eventIso =
      d.eventDate && !Number.isNaN(new Date(d.eventDate).getTime())
        ? new Date(d.eventDate).toISOString()
        : new Date().toISOString();

    const entry = await this.ops.addHistory(store, {
      agencyId: a.agencyId,
      influencerKey,
      influencerName: d.influencerName.trim(),
      instaId: d.instaId.trim(),
      brand: d.brand.trim(),
      scheduleId: d.scheduleId,
      type: d.type,
      title: d.title.trim(),
      details: d.details.trim(),
      eventDate: eventIso,
      amount: d.amount.trim(),
      deliverable: d.deliverable.trim(),
      actorName: a.name,
    });

    // If linked to a schedule, sync milestone status automatically
    if (d.scheduleId) {
      const sched = store.schedules.find((s) => s.id === d.scheduleId);
      if (sched) {
        if (d.type === 'DELIVERED' && sched.status !== 'PAID') {
          sched.status = 'DELIVERED';
          sched.deliveredAt = eventIso;
          if (d.deliverable) sched.deliverableSummary = d.deliverable;
          sched.updatedAt = new Date().toISOString();
        }
        if (d.type === 'PAYMENT_RECEIVED') {
          sched.status = 'PAID';
          sched.paymentStatus = 'PAID';
          sched.paidAt = eventIso;
          if (d.amount) sched.paidAmount = d.amount;
          sched.updatedAt = new Date().toISOString();
        }
      }
    }

    await this.ops.saveOps(a.agencyId, store, a.name);
    return { ok: true, entry };
  }
}

@Module({
  controllers: [InfluencersController],
  providers: [InfluencersOpsService],
  exports: [InfluencersOpsService],
})
export class InfluencersModule {}
