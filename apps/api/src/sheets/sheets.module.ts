import { Body, Controller, Delete, Get, Module, OnModuleInit, Param, Post, Put, Res } from '@nestjs/common';
import { Response } from 'express';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import { Database } from '../core/database';
import { Access, CurrentActor } from '../core/security';
import { Actor } from '../core/types';
import fs from 'node:fs';
import path from 'node:path';
import { buildMasterRecordsWorkbook, MASTER_SEED_VERSION } from './master-records.seed';

const defaultSheetData = buildMasterRecordsWorkbook();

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

@Controller('sheets')
export class SheetsController implements OnModuleInit {
  private fallbackDir: string;

  constructor(private db: Database, private access: Access) {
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
          \`title\` VARCHAR(191) NOT NULL DEFAULT 'Social Media Calendar',
          \`data\` LONGTEXT NOT NULL,
          \`updatedBy\` VARCHAR(191) NULL,
          \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          INDEX \`Spreadsheet_agencyId_idx\` (\`agencyId\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
    } catch (e: any) {
      // Table check warning logged silently for dev offline mode
    }
  }

  private getFallbackFile(agencyId: string, id: string): string {
    return path.join(this.fallbackDir, `${agencyId}_${id}.json`);
  }

  @Get()
  async list(@CurrentActor() a: Actor) {
    this.access.internal(a);
    let items: any[] = [];
    try {
      items = await (this.db as any).$queryRawUnsafe(
        'SELECT id, agencyId, title, updatedBy, createdAt, updatedAt FROM `Spreadsheet` WHERE agencyId = ? ORDER BY updatedAt DESC',
        a.agencyId
      );
    } catch {}

    // Fallback file check if DB query had no items or wasn't connected
    if (!items || items.length === 0) {
      try {
        const files = fs.readdirSync(this.fallbackDir);
        for (const file of files) {
          if (file.startsWith(a.agencyId + '_') && file.endsWith('.json')) {
            const raw = fs.readFileSync(path.join(this.fallbackDir, file), 'utf8');
            const parsed = JSON.parse(raw);
            items.push({
              id: parsed.id,
              agencyId: parsed.agencyId,
              title: parsed.title,
              updatedBy: parsed.updatedBy,
              updatedAt: parsed.updatedAt || new Date().toISOString(),
            });
          }
        }
      } catch {}
    }

    // If still no spreadsheets exist for this agency, initialize default Social Media Calendar
    if (!items || items.length === 0) {
      const defaultId = 'sheet_master';
      const initial = {
        id: defaultId,
        agencyId: a.agencyId,
        title: 'Social Media Calendar',
        data: JSON.stringify(defaultSheetData),
        updatedBy: a.name,
      };

      try {
        await (this.db as any).$executeRawUnsafe(
          'INSERT INTO `Spreadsheet` (id, agencyId, title, data, updatedBy) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE title = VALUES(title)',
          initial.id,
          initial.agencyId,
          initial.title,
          initial.data,
          initial.updatedBy
        );
      } catch {}

      try {
        fs.writeFileSync(this.getFallbackFile(a.agencyId, defaultId), JSON.stringify(initial), 'utf8');
      } catch {}

      items = [{
        id: defaultId,
        agencyId: a.agencyId,
        title: 'Social Media Calendar',
        updatedBy: a.name,
        updatedAt: new Date().toISOString(),
      }];
    }

    return items;
  }

  @Get(':id')
  async get(@CurrentActor() a: Actor, @Param('id') id: string) {
    this.access.internal(a);
    let record: any = null;
    try {
      const rows: any[] = await (this.db as any).$queryRawUnsafe(
        'SELECT * FROM `Spreadsheet` WHERE id = ? AND agencyId = ? LIMIT 1',
        id,
        a.agencyId
      );
      if (rows && rows.length > 0) record = rows[0];
    } catch {}

    if (!record) {
      try {
        const raw = fs.readFileSync(this.getFallbackFile(a.agencyId, id), 'utf8');
        record = JSON.parse(raw);
      } catch {}
    }

    if (!record && id === 'sheet_master') {
      // Re-seed default
      record = {
        id: 'sheet_master',
        agencyId: a.agencyId,
        title: 'Social Media Calendar',
        data: JSON.stringify(defaultSheetData),
        updatedBy: a.name,
        updatedAt: new Date().toISOString(),
      };
      try {
        await (this.db as any).$executeRawUnsafe(
          'INSERT INTO `Spreadsheet` (id, agencyId, title, data, updatedBy) VALUES (?, ?, ?, ?, ?)',
          record.id,
          record.agencyId,
          record.title,
          record.data,
          record.updatedBy
        );
      } catch {}
      try {
        fs.writeFileSync(this.getFallbackFile(a.agencyId, id), JSON.stringify(record), 'utf8');
      } catch {}
    }

    if (!record) {
      return {
        id,
        agencyId: a.agencyId,
        title: 'Records Sheet',
        data: defaultSheetData,
        updatedBy: a.name,
        updatedAt: new Date().toISOString(),
      };
    }

    let parsedData: any = defaultSheetData;
    if (typeof record.data === 'string') {
      try {
        parsedData = JSON.parse(record.data);
      } catch {
        parsedData = defaultSheetData;
      }
    } else if (record.data && typeof record.data === 'object') {
      parsedData = record.data;
    }

    // Automatically upgrade sheet_master to the latest Social Media Calendar workbook seed once
    if (id === 'sheet_master' && (!parsedData?.seedVersion || Number(parsedData.seedVersion) < MASTER_SEED_VERSION)) {
      const freshSeed = buildMasterRecordsWorkbook();
      const now = new Date();
      const dataString = JSON.stringify(freshSeed);
      try {
        await (this.db as any).$executeRawUnsafe(
          'INSERT INTO `Spreadsheet` (id, agencyId, title, data, updatedBy, updatedAt) VALUES (?, ?, ?, ?, ?, ?) ' +
          'ON DUPLICATE KEY UPDATE title = VALUES(title), data = VALUES(data), updatedBy = VALUES(updatedBy), updatedAt = VALUES(updatedAt)',
          id,
          a.agencyId,
          'Social Media Calendar',
          dataString,
          a.name,
          now
        );
      } catch {}
      try {
        fs.writeFileSync(
          this.getFallbackFile(a.agencyId, id),
          JSON.stringify({
            id,
            agencyId: a.agencyId,
            title: 'Social Media Calendar',
            data: freshSeed,
            updatedBy: a.name,
            updatedAt: now.toISOString(),
          }),
          'utf8'
        );
      } catch {}
      return {
        id,
        agencyId: a.agencyId,
        title: 'Social Media Calendar',
        data: freshSeed,
        updatedBy: a.name,
        updatedAt: now.toISOString(),
      };
    }

    const effectiveTitle = id === 'sheet_master' && record.title === 'Master Records'
      ? 'Social Media Calendar'
      : record.title;

    return {
      id: record.id,
      agencyId: record.agencyId,
      title: effectiveTitle,
      data: parsedData,
      updatedBy: record.updatedBy,
      updatedAt: record.updatedAt,
    };
  }

  @Post(':id/reset-master')
  async resetMaster(@CurrentActor() a: Actor, @Param('id') id: string) {
    this.access.internal(a);
    const freshSeed = buildMasterRecordsWorkbook();
    const now = new Date();
    const dataString = JSON.stringify(freshSeed);
    const title = id === 'sheet_master' ? 'Social Media Calendar' : 'Content Schedule';

    try {
      await (this.db as any).$executeRawUnsafe(
        'INSERT INTO `Spreadsheet` (id, agencyId, title, data, updatedBy, updatedAt) VALUES (?, ?, ?, ?, ?, ?) ' +
        'ON DUPLICATE KEY UPDATE title = VALUES(title), data = VALUES(data), updatedBy = VALUES(updatedBy), updatedAt = VALUES(updatedAt)',
        id,
        a.agencyId,
        title,
        dataString,
        a.name,
        now
      );
    } catch {}

    try {
      fs.writeFileSync(
        this.getFallbackFile(a.agencyId, id),
        JSON.stringify({
          id,
          agencyId: a.agencyId,
          title,
          data: freshSeed,
          updatedBy: a.name,
          updatedAt: now.toISOString(),
        }),
        'utf8'
      );
    } catch {}

    return { id, title, data: freshSeed, updatedBy: a.name, updatedAt: now.toISOString(), ok: true };
  }

  @Get(':id/export')
  async exportWorkbook(@CurrentActor() a: Actor, @Param('id') id: string, @Res() res: Response) {
    this.access.internal(a);
    const sheet = await this.get(a, id);
    const wbData = sheet?.data || buildMasterRecordsWorkbook();
    const tabs: any[] = Array.isArray(wbData?.tabs) ? wbData.tabs : [];

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'MAD O MEDIA • Agency OS';
    workbook.lastModifiedBy = a.name;
    workbook.created = new Date();
    workbook.modified = new Date();

    const usedNames = new Set<string>();
    for (const tab of tabs) {
      let safeName = String(tab.name || 'Sheet').replace(/[\\/*?:[\]]/g, '').slice(0, 31).trim() || 'Sheet';
      let suffix = 2;
      while (usedNames.has(safeName.toLowerCase())) {
        const base = safeName.slice(0, 28);
        safeName = `${base}_${suffix++}`;
      }
      usedNames.add(safeName.toLowerCase());

      const ws = workbook.addWorksheet(safeName, {
        views: [{ state: 'frozen', ySplit: 1 }],
      });

      const entries = Object.entries(tab.data || {}) as Array<[string, any]>;
      let maxRow = 1;
      let maxCol = 1;
      for (const [key] of entries) {
        const match = key.match(/^([A-Z]+)(\d+)$/);
        if (!match) continue;
        maxCol = Math.max(maxCol, colIndex(match[1]) + 1);
        maxRow = Math.max(maxRow, Number(match[2]));
      }

      for (let c = 0; c < maxCol; c++) {
        const colKey = colLetter(c);
        const pxWidth = tab.colWidths?.[colKey] || 130;
        ws.getColumn(c + 1).width = Math.max(10, Math.round(pxWidth / 7));
      }

      for (let r = 1; r <= maxRow; r++) {
        const rowValues: any[] = [];
        let hasContent = false;
        for (let c = 0; c < maxCol; c++) {
          const cell = tab.data?.[`${colLetter(c)}${r}`];
          const val = cell?.v !== undefined && cell?.v !== null ? String(cell.v) : '';
          if (val) hasContent = true;
          if (val.startsWith('=')) {
            rowValues.push({ formula: val.slice(1) });
          } else if (val !== '' && /^-?\d+(\.\d+)?$/.test(val.trim())) {
            rowValues.push(Number(val.trim()));
          } else {
            rowValues.push(val);
          }
        }
        if (!hasContent && r > 1) {
          ws.addRow([]);
          continue;
        }
        const excelRow = ws.addRow(rowValues);
        if (r === 1) {
          excelRow.height = 26;
          excelRow.eachCell((cell) => {
            cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
            cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
          });
        } else {
          const customH = tab.rowHeights?.[String(r)];
          if (customH) excelRow.height = Math.round(customH * 0.75);
          else excelRow.height = 21;
          excelRow.eachCell((cell, colNum) => {
            const colKey = colLetter(colNum - 1);
            const cData = tab.data?.[`${colKey}${r}`];
            const isWrapped = cData?.wrap !== undefined ? Boolean(cData.wrap) : Boolean(tab.colWrap?.[colKey]);
            cell.font = {
              name: 'Segoe UI',
              size: cData?.fontSize ? Math.round(cData.fontSize * 0.75) : 10,
              bold: Boolean(cData?.bold),
              italic: Boolean(cData?.italic),
              underline: Boolean(cData?.underline),
              strike: Boolean(cData?.strike),
            };
            cell.alignment = {
              vertical: (cData?.vAlign as any) || 'middle',
              horizontal: (cData?.align as any) || 'left',
              wrapText: isWrapped,
            };
          });
        }
      }
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const out = Buffer.from(buffer);
    const safeFile = String(sheet?.title || 'Master_Records').replace(/[^a-zA-Z0-9_-]+/g, '_');

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFile}.xlsx"`);
    res.setHeader('Content-Length', String(out.byteLength));
    res.send(out);
  }

  @Put(':id')
  async update(@CurrentActor() a: Actor, @Param('id') id: string, @Body() raw: unknown) {
    this.access.internal(a);
    const body = z.object({
      title: z.string().min(1).max(150).optional(),
      data: z.any(),
    }).parse(raw);

    const title = body.title || 'Social Media Calendar';
    const dataString = typeof body.data === 'string' ? body.data : JSON.stringify(body.data);
    const now = new Date();

    try {
      await (this.db as any).$executeRawUnsafe(
        'INSERT INTO `Spreadsheet` (id, agencyId, title, data, updatedBy, updatedAt) VALUES (?, ?, ?, ?, ?, ?) ' +
        'ON DUPLICATE KEY UPDATE title = VALUES(title), data = VALUES(data), updatedBy = VALUES(updatedBy), updatedAt = VALUES(updatedAt)',
        id,
        a.agencyId,
        title,
        dataString,
        a.name,
        now
      );
    } catch (e: any) {
      // Direct DDL/table recreation attempt if missing
      try {
        await this.ensureTable();
        await (this.db as any).$executeRawUnsafe(
          'INSERT INTO `Spreadsheet` (id, agencyId, title, data, updatedBy, updatedAt) VALUES (?, ?, ?, ?, ?, ?) ' +
          'ON DUPLICATE KEY UPDATE title = VALUES(title), data = VALUES(data), updatedBy = VALUES(updatedBy), updatedAt = VALUES(updatedAt)',
          id,
          a.agencyId,
          title,
          dataString,
          a.name,
          now
        );
      } catch {}
    }

    try {
      fs.writeFileSync(
        this.getFallbackFile(a.agencyId, id),
        JSON.stringify({
          id,
          agencyId: a.agencyId,
          title,
          data: body.data,
          updatedBy: a.name,
          updatedAt: now.toISOString(),
        }),
        'utf8'
      );
    } catch {}

    return {
      id,
      title,
      updatedBy: a.name,
      updatedAt: now.toISOString(),
      ok: true,
    };
  }

  @Post()
  async create(@CurrentActor() a: Actor, @Body() raw: unknown) {
    this.access.internal(a);
    const body = z.object({
      title: z.string().min(1).max(150),
      template: z.string().optional(),
    }).parse(raw);

    const newId = 'sheet_' + Math.random().toString(36).substring(2, 10);
    const now = new Date();
    const data = JSON.parse(JSON.stringify(defaultSheetData));
    data.tabs[0].name = body.title;

    try {
      await (this.db as any).$executeRawUnsafe(
        'INSERT INTO `Spreadsheet` (id, agencyId, title, data, updatedBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
        newId,
        a.agencyId,
        body.title,
        JSON.stringify(data),
        a.name,
        now,
        now
      );
    } catch {}

    try {
      fs.writeFileSync(
        this.getFallbackFile(a.agencyId, newId),
        JSON.stringify({
          id: newId,
          agencyId: a.agencyId,
          title: body.title,
          data,
          updatedBy: a.name,
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        }),
        'utf8'
      );
    } catch {}

    return {
      id: newId,
      title: body.title,
      updatedBy: a.name,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
  }

  @Delete(':id')
  async delete(@CurrentActor() a: Actor, @Param('id') id: string) {
    this.access.internal(a);
    try {
      await (this.db as any).$executeRawUnsafe(
        'DELETE FROM `Spreadsheet` WHERE id = ? AND agencyId = ?',
        id,
        a.agencyId
      );
    } catch {}

    try {
      const f = this.getFallbackFile(a.agencyId, id);
      if (fs.existsSync(f)) fs.unlinkSync(f);
    } catch {}

    return { ok: true, id };
  }
}

@Module({
  controllers: [SheetsController],
})
export class SheetsModule {}
