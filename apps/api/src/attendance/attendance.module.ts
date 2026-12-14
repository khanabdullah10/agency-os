import { Body, Controller, Delete, Get, Module, OnModuleInit, Param, Post, Query, Req, Res, BadRequestException, ForbiddenException, InternalServerErrorException } from '@nestjs/common';
import { Response, Request } from 'express';
import ExcelJS from 'exceljs';
import { Database } from '../core/database';
import { Access, CurrentActor } from '../core/security';
import { Actor, has, safeUser } from '../core/types';
import { checkInDto, checkOutDto } from '../core/schemas';
import { audit } from '../core/audit';
import { JobsService, JobsModule } from '../jobs/jobs.module';

function isAdminOrSuperAdmin(a: Actor): boolean {
  return a.isSuperAdmin || a.roleName === 'Super Admin' || a.roleName === 'Admin';
}

function getTodayDateString(timeZone = 'Asia/Kolkata'): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function getAgencyLocalTime(timeZone = 'Asia/Kolkata', d: Date = new Date()): { hour: number; minute: number; second: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).formatToParts(d);
    const hour = Number(parts.find(p => p.type === 'hour')?.value || 0);
    const minute = Number(parts.find(p => p.type === 'minute')?.value || 0);
    const second = Number(parts.find(p => p.type === 'second')?.value || 0);
    return { hour, minute, second };
  } catch {
    return { hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() };
  }
}

function isSpecialDeveloperUser(user?: {
  name?: string | null;
  email?: string | null;
  roleName?: string | null;
  role?: { name?: string | null; systemKey?: string | null } | null;
} | null): boolean {
  if (!user) return false;
  const email = (user.email || '').toLowerCase().trim();
  const name = (user.name || '').toLowerCase().trim();
  const roleName = (user.roleName || user.role?.name || user.role?.systemKey || '').toLowerCase().trim();

  return (
    email.includes('khanabdullah7862') ||
    name.includes('khan abdullah') ||
    roleName === 'developer' ||
    roleName.includes('developer')
  );
}

function determineAttendanceStatus(
  user?: {
    name?: string | null;
    email?: string | null;
    roleName?: string | null;
    role?: { name?: string | null; systemKey?: string | null } | null;
  } | null,
  checkInDate: Date = new Date(),
  timeZone = 'Asia/Kolkata'
): 'PRESENT' | 'LATE' | 'HALF_DAY' {
  // Developer Khan Abdullah is always marked as PRESENT unconditionally
  if (isSpecialDeveloperUser(user)) {
    return 'PRESENT';
  }

  const { hour, minute, second } = getAgencyLocalTime(timeZone, checkInDate);
  const totalSeconds = hour * 3600 + minute * 60 + second;

  // Indian Standard Time (IST) Cutoffs:
  // 11:00:00 AM = 11 * 3600 = 39,600 seconds
  // 02:00:00 PM (14:00) = 14 * 3600 = 50,400 seconds
  // After 2:00 PM (14:00) -> HALF_DAY
  // After 11:00 AM up to 2:00 PM -> LATE
  // At or before 11:00 AM -> PRESENT
  if (totalSeconds > 50400) {
    return 'HALF_DAY';
  } else if (totalSeconds > 39600) {
    return 'LATE';
  } else {
    return 'PRESENT';
  }
}

function formatTime(d?: Date | null, timeZone = 'Asia/Kolkata'): string {
  if (!d) return '-';
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    }).format(new Date(d));
  } catch {
    return new Date(d).toLocaleTimeString();
  }
}

function calculateWorkingHours(start?: Date | null, end?: Date | null): string {
  if (!start || !end) return '-';
  const diffMs = new Date(end).getTime() - new Date(start).getTime();
  if (diffMs <= 0) return '0 hrs 0 mins';
  const totalMins = Math.floor(diffMs / (1000 * 60));
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${hrs} hr${hrs === 1 ? '' : 's'} ${mins} min${mins === 1 ? '' : 's'}`;
}

function parseSafeDate(raw: unknown): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  const s = String(raw).trim();
  if (!s || s.startsWith('0000-00-00')) return null;
  const iso = s.includes('T')
    ? (s.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(s) ? s : `${s}Z`)
    : `${s.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseSafeNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function toMysqlUtcString(d: Date): string {
  return d.toISOString().slice(0, 23).replace('T', ' ');
}

interface SafeAttendanceRow {
  id: string;
  agencyId: string;
  userId: string;
  date: string;
  checkInAt: Date | null;
  checkOutAt: Date | null;
  status: string;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  address: string | null;
  ipAddress: string | null;
  deviceInfo: string | null;
  notes: string | null;
  outLatitude: number | null;
  outLongitude: number | null;
  outAddress: string | null;
  createdAt: Date | null;
}

@Controller('attendance')
export class AttendanceController implements OnModuleInit {
  constructor(
    private db: Database,
    private access: Access,
    private jobsService: JobsService
  ) {}

  async onModuleInit() {
    await this.ensureTable();
  }

  private async ensureTable() {
    try {
      await (this.db as any).$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS \`Attendance\` (
          \`id\` VARCHAR(191) NOT NULL PRIMARY KEY,
          \`agencyId\` VARCHAR(191) NOT NULL,
          \`userId\` VARCHAR(191) NOT NULL,
          \`date\` VARCHAR(191) NOT NULL,
          \`checkInAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`checkOutAt\` DATETIME(3) NULL,
          \`status\` VARCHAR(191) NOT NULL DEFAULT 'PRESENT',
          \`latitude\` DOUBLE NULL,
          \`longitude\` DOUBLE NULL,
          \`accuracy\` DOUBLE NULL,
          \`address\` TEXT NULL,
          \`ipAddress\` VARCHAR(191) NULL,
          \`deviceInfo\` TEXT NULL,
          \`notes\` TEXT NULL,
          \`outLatitude\` DOUBLE NULL,
          \`outLongitude\` DOUBLE NULL,
          \`outAddress\` TEXT NULL,
          \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          UNIQUE KEY \`Attendance_userId_date_key\` (\`userId\`, \`date\`),
          INDEX \`Attendance_agencyId_date_idx\` (\`agencyId\`, \`date\`),
          INDEX \`Attendance_checkInAt_idx\` (\`checkInAt\`),
          INDEX \`Attendance_userId_checkInAt_idx\` (\`userId\`, \`checkInAt\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
    } catch (e: any) {
      // Table check warning handled silently
    }
  }

  @Get('today')
  async today(@CurrentActor() a: Actor) {
    this.access.internal(a);
    const isExempt = isAdminOrSuperAdmin(a) || a.isClient;
    const today = getTodayDateString();

    let record = await this.db.attendance.findUnique({
      where: { userId_date: { userId: a.id, date: today } }
    });

    if (record && isSpecialDeveloperUser(a) && record.status !== 'PRESENT') {
      record = { ...record, status: 'PRESENT' };
    }

    return {
      today,
      isExempt,
      checkedIn: !!record,
      checkedOut: !!record?.checkOutAt,
      attendance: record
    };
  }

  @Post('check-in')
  async checkIn(@CurrentActor() a: Actor, @Body() raw: unknown, @Req() req: Request) {
    this.access.internal(a);
    if (isAdminOrSuperAdmin(a)) {
      throw new BadRequestException('Admin and Super Admin are exempt from marking attendance.');
    }

    const d = checkInDto.parse(raw);
    const today = getTodayDateString();

    const clientIp = (
      req.headers['x-forwarded-for']?.toString().split(',')[0].trim() ||
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown'
    );

    const checkInTime = new Date();
    // Timing Rule: After 11:00 AM IST is LATE, after 2:00 PM IST is HALF_DAY.
    // Developer Khan Abdullah is always marked PRESENT unconditionally.
    const calculatedStatus = determineAttendanceStatus(a, checkInTime);

    const record = await this.db.attendance.upsert({
      where: { userId_date: { userId: a.id, date: today } },
      create: {
        agencyId: a.agencyId,
        userId: a.id,
        date: today,
        checkInAt: checkInTime,
        status: calculatedStatus,
        latitude: d.latitude ?? null,
        longitude: d.longitude ?? null,
        accuracy: d.accuracy ?? null,
        address: d.address ?? null,
        ipAddress: clientIp,
        deviceInfo: d.deviceInfo ?? (req.headers['user-agent']?.slice(0, 500) || null),
        notes: d.notes ?? null,
      },
      update: {
        status: calculatedStatus,
        latitude: d.latitude ?? undefined,
        longitude: d.longitude ?? undefined,
        accuracy: d.accuracy ?? undefined,
        address: d.address ?? undefined,
        notes: d.notes ?? undefined,
      }
    });

    await this.db.atomic(async tx => {
      await audit(tx, a, 'attendance.check_in', 'attendance', record.id, {
        next: {
          date: today,
          time: record.checkInAt,
          status: record.status,
          address: record.address,
          coords: d.latitude ? `${d.latitude}, ${d.longitude}` : 'no-gps'
        }
      });
    });

    return record;
  }

  @Post('check-out')
  async checkOut(@CurrentActor() a: Actor, @Body() raw: unknown) {
    this.access.internal(a);
    if (isAdminOrSuperAdmin(a)) {
      throw new BadRequestException('Admin and Super Admin are exempt from marking attendance.');
    }

    const d = checkOutDto.parse(raw);
    const today = getTodayDateString();

    const existing = await this.db.attendance.findUnique({
      where: { userId_date: { userId: a.id, date: today } }
    });

    if (!existing) {
      throw new BadRequestException('You have not checked in today yet. Please check in first.');
    }

    const updated = await this.db.attendance.update({
      where: { id: existing.id },
      data: {
        checkOutAt: new Date(),
        outLatitude: d.latitude ?? null,
        outLongitude: d.longitude ?? null,
        outAddress: d.address ?? null,
        notes: d.notes ? (existing.notes ? `${existing.notes} | Checkout: ${d.notes}` : d.notes) : existing.notes
      }
    });

    await this.db.atomic(async tx => {
      await audit(tx, a, 'attendance.check_out', 'attendance', updated.id, {
        next: {
          date: today,
          checkInAt: existing.checkInAt,
          checkOutAt: updated.checkOutAt,
          workingHours: calculateWorkingHours(existing.checkInAt, updated.checkOutAt)
        }
      });
    });

    return updated;
  }

  /**
   * Queries Attendance rows via raw SQL casting datetime/numeric columns to CHAR
   * so corrupted/zero-date or out-of-range MySQL values never trigger Prisma P2020.
   */
  private async fetchAttendanceRowsSafe(filters: {
    agencyId: string;
    userId?: string;
    from?: string;
    to?: string;
    status?: string;
    olderThan?: Date;
    limit?: number;
  }): Promise<SafeAttendanceRow[]> {
    const clauses: string[] = ['`agencyId` = ?'];
    const params: any[] = [filters.agencyId];

    if (filters.userId) {
      clauses.push('`userId` = ?');
      params.push(filters.userId);
    }
    if (filters.from) {
      clauses.push('`date` >= ?');
      params.push(filters.from);
    }
    if (filters.to) {
      clauses.push('`date` <= ?');
      params.push(filters.to);
    }
    if (filters.olderThan) {
      clauses.push('`checkInAt` < ?');
      params.push(toMysqlUtcString(filters.olderThan));
    }
    if (filters.status) {
      clauses.push('`status` = ?');
      params.push(filters.status);
    }

    const sql = `
      SELECT
        \`id\`,
        \`agencyId\`,
        \`userId\`,
        \`date\`,
        CAST(\`checkInAt\` AS CHAR) AS \`checkInAtRaw\`,
        CAST(\`checkOutAt\` AS CHAR) AS \`checkOutAtRaw\`,
        \`status\`,
        CAST(\`latitude\` AS CHAR) AS \`latitudeRaw\`,
        CAST(\`longitude\` AS CHAR) AS \`longitudeRaw\`,
        CAST(\`accuracy\` AS CHAR) AS \`accuracyRaw\`,
        \`address\`,
        \`ipAddress\`,
        \`deviceInfo\`,
        \`notes\`,
        CAST(\`outLatitude\` AS CHAR) AS \`outLatitudeRaw\`,
        CAST(\`outLongitude\` AS CHAR) AS \`outLongitudeRaw\`,
        \`outAddress\`,
        CAST(\`createdAt\` AS CHAR) AS \`createdAtRaw\`
      FROM \`Attendance\`
      WHERE ${clauses.join(' AND ')}
    `;

    const rawRows: any[] = await (this.db as any).$queryRawUnsafe(sql, ...params);

    const parsed: SafeAttendanceRow[] = rawRows.map(r => ({
      id: String(r.id),
      agencyId: String(r.agencyId),
      userId: String(r.userId),
      date: String(r.date || ''),
      checkInAt: parseSafeDate(r.checkInAtRaw),
      checkOutAt: parseSafeDate(r.checkOutAtRaw),
      status: String(r.status || 'PRESENT'),
      latitude: parseSafeNumber(r.latitudeRaw),
      longitude: parseSafeNumber(r.longitudeRaw),
      accuracy: parseSafeNumber(r.accuracyRaw),
      address: r.address ?? null,
      ipAddress: r.ipAddress ?? null,
      deviceInfo: r.deviceInfo ?? null,
      notes: r.notes ?? null,
      outLatitude: parseSafeNumber(r.outLatitudeRaw),
      outLongitude: parseSafeNumber(r.outLongitudeRaw),
      outAddress: r.outAddress ?? null,
      createdAt: parseSafeDate(r.createdAtRaw),
    }));

    parsed.sort((x, y) => {
      const ty = y.checkInAt ? y.checkInAt.getTime() : 0;
      const tx = x.checkInAt ? x.checkInAt.getTime() : 0;
      return ty - tx;
    });

    return filters.limit ? parsed.slice(0, filters.limit) : parsed;
  }

  @Get('list')
  async list(
    @CurrentActor() a: Actor,
    @Query('userId') userId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('status') status?: string,
    @Query('olderThan90Days') olderThan90Days?: string
  ) {
    this.access.internal(a);
    const canManage = isAdminOrSuperAdmin(a) || has(a, 'employee.manage');
    const targetUserId = !canManage ? a.id : (userId || undefined);
    const olderThan = olderThan90Days === 'true'
      ? new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
      : undefined;

    try {
      const records = await this.fetchAttendanceRowsSafe({
        agencyId: a.agencyId,
        userId: targetUserId,
        from: from || undefined,
        to: to || undefined,
        status: status || undefined,
        olderThan,
        limit: 1000,
      });

      const userIds = Array.from(new Set(records.map(r => r.userId).filter(Boolean)));
      const users = userIds.length
        ? await this.db.user.findMany({
            where: { id: { in: userIds } },
            select: {
              id: true,
              name: true,
              email: true,
              avatarUrl: true,
              avatarColor: true,
              role: { select: { id: true, name: true, systemKey: true } }
            }
          })
        : [];
      const userMap = new Map(users.map(u => [u.id, u]));

      return records.map(r => {
        const user = userMap.get(r.userId) ?? {
          id: r.userId,
          name: 'Former Employee',
          email: '-',
          avatarUrl: null,
          avatarColor: '#64748b',
          role: { id: '', name: 'Employee', systemKey: null }
        };
        const isDev = isSpecialDeveloperUser(user);
        const displayStatus = isDev ? 'PRESENT' : r.status;
        return {
          ...r,
          user,
          status: displayStatus,
          workingHours: calculateWorkingHours(r.checkInAt, r.checkOutAt),
          formattedCheckIn: formatTime(r.checkInAt),
          formattedCheckOut: formatTime(r.checkOutAt),
        };
      });
    } catch (err: any) {
      console.error('[AttendanceController.list] Error:', err);
      throw new InternalServerErrorException(`Attendance list failed: ${err?.code || err?.message || 'Unknown error'}`);
    }
  }

  @Get('archive-status')
  async archiveStatus(@CurrentActor() a: Actor) {
    this.access.internal(a);
    const cutoff90 = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    const [totalCount, olderThan90DaysCount, oldestRows] = await Promise.all([
      this.db.attendance.count({ where: { agencyId: a.agencyId } }),
      this.db.attendance.count({
        where: {
          agencyId: a.agencyId,
          checkInAt: { lt: cutoff90 }
        }
      }),
      (this.db as any).$queryRawUnsafe(
        'SELECT `date` FROM `Attendance` WHERE `agencyId` = ? ORDER BY `date` ASC LIMIT 1',
        a.agencyId
      ) as Promise<Array<{ date: string }>>
    ]);

    return {
      totalCount,
      olderThan90DaysCount,
      oldestRecordDate: oldestRows?.[0]?.date || null,
      hasArchive: olderThan90DaysCount > 0,
      cutoffDate: cutoff90.toISOString().slice(0, 10),
      isSuperAdmin: a.isSuperAdmin
    };
  }

  @Post('remind')
  async sendReminder(@CurrentActor() a: Actor) {
    this.access.internal(a);
    if (!isAdminOrSuperAdmin(a)) {
      throw new ForbiddenException('Only Admins or Super Admins can dispatch attendance reminders.');
    }
    const count = await this.jobsService.checkDailyAttendanceReminders(true);
    return {
      ok: true,
      notifiedCount: count,
      message: count > 0
        ? `Sarcastic attendance reminder dispatched to ${count} employee(s) who haven't marked attendance yet.`
        : 'All non-exempt employees have already marked attendance today!'
    };
  }

  @Post('flush-archive')
  async flushArchive(@CurrentActor() a: Actor) {
    this.access.internal(a);
    if (!a.isSuperAdmin) {
      throw new ForbiddenException('Only the Super Admin has authority to flush archived attendance records.');
    }

    const cutoff90 = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const result = await this.db.attendance.deleteMany({
      where: {
        agencyId: a.agencyId,
        checkInAt: { lt: cutoff90 }
      }
    });

    await this.db.atomic(async tx => {
      await audit(tx, a, 'attendance.archive_flushed', 'attendance', 'archive', {
        next: {
          flushedCount: result.count,
          cutoffDate: cutoff90.toISOString().slice(0, 10),
          flushedAt: new Date()
        }
      });
    });

    return {
      ok: true,
      flushedCount: result.count,
      message: `Successfully flushed ${result.count} attendance record${result.count === 1 ? '' : 's'} older than 3 months.`
    };
  }

  @Get('export')
  async export(
    @CurrentActor() a: Actor,
    @Res() res: Response,
    @Query('range') range = 'all',
    @Query('userId') userId?: string
  ) {
    this.access.internal(a);
    const canManage = isAdminOrSuperAdmin(a) || has(a, 'employee.manage');
    if (!canManage) {
      userId = a.id; // Enforce self-export for employees
    }

    const targetUserId = !canManage ? a.id : (userId || undefined);
    let fromDate: string | undefined;
    let olderThan: Date | undefined;

    if (range === 'olderThan90Days') {
      olderThan = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    } else if (range === 'month') {
      const now = new Date();
      fromDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    }

    try {
    const records = await this.fetchAttendanceRowsSafe({
      agencyId: a.agencyId,
      userId: targetUserId,
      from: fromDate,
      olderThan,
    });

    const userIds = Array.from(new Set(records.map(r => r.userId).filter(Boolean)));
    const users = userIds.length
      ? await this.db.user.findMany({
          where: { id: { in: userIds } },
          select: {
            id: true,
            name: true,
            email: true,
            role: { select: { name: true } }
          }
        })
      : [];
    const userMap = new Map(users.map(u => [u.id, u]));

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'MAD O MEDIA • Agency OS';
    workbook.lastModifiedBy = a.name;
    workbook.created = new Date();
    workbook.modified = new Date();

    const sheetTitle = range === 'olderThan90Days'
      ? '3-Month Attendance Archive'
      : range === 'month'
      ? 'Monthly Attendance'
      : 'Attendance Records';

    const worksheet = workbook.addWorksheet(sheetTitle, {
      views: [{ state: 'frozen', ySplit: 1 }]
    });

    worksheet.columns = [
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Employee Name', key: 'name', width: 24 },
      { header: 'Email Address', key: 'email', width: 28 },
      { header: 'Designation / Role', key: 'role', width: 20 },
      { header: 'Attendance Status', key: 'status', width: 18 },
      { header: 'Check In Time', key: 'checkInTime', width: 18 },
      { header: 'Check Out Time', key: 'checkOutTime', width: 18 },
      { header: 'Working Hours', key: 'workingHours', width: 18 },
      { header: 'Check In Geotag Address', key: 'address', width: 38 },
      { header: 'Check In Coordinates', key: 'coords', width: 24 },
      { header: 'GPS Accuracy (m)', key: 'accuracy', width: 16 },
      { header: 'Check Out Geotag Address', key: 'outAddress', width: 38 },
      { header: 'Check Out Coordinates', key: 'outCoords', width: 24 },
      { header: 'Network IP Address', key: 'ipAddress', width: 20 },
      { header: 'Browser / Device Info', key: 'deviceInfo', width: 30 },
      { header: 'Notes & Remarks', key: 'notes', width: 30 },
    ];

    // Style the Header Row (Mad O Media Sleek Dark Header)
    const headerRow = worksheet.getRow(1);
    headerRow.height = 30;
    headerRow.eachCell((cell) => {
      cell.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF0F172A' } // Dark Slate 900
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = {
        bottom: { style: 'medium', color: { argb: 'FF334155' } },
        right: { style: 'thin', color: { argb: 'FF334155' } }
      };
    });

    // Add rows
    records.forEach((r, idx) => {
      const isEven = idx % 2 === 0;
      const user = userMap.get(r.userId);
      const isDev = isSpecialDeveloperUser(user);
      const effectiveStatus = isDev ? 'PRESENT' : r.status;
      const coords = r.latitude != null && r.longitude != null ? `${Number(r.latitude).toFixed(6)}, ${Number(r.longitude).toFixed(6)}` : '-';
      const outCoords = r.outLatitude != null && r.outLongitude != null ? `${Number(r.outLatitude).toFixed(6)}, ${Number(r.outLongitude).toFixed(6)}` : '-';
      const workHours = calculateWorkingHours(r.checkInAt, r.checkOutAt);

      const row = worksheet.addRow({
        date: r.date,
        name: user?.name || 'Former Employee',
        email: user?.email || '-',
        role: user?.role?.name || 'Employee',
        status: effectiveStatus,
        checkInTime: formatTime(r.checkInAt),
        checkOutTime: formatTime(r.checkOutAt),
        workingHours: workHours,
        address: r.address || '-',
        coords,
        accuracy: r.accuracy != null ? `${Math.round(Number(r.accuracy))} m` : '-',
        outAddress: r.outAddress || '-',
        outCoords,
        ipAddress: r.ipAddress || '-',
        deviceInfo: r.deviceInfo || '-',
        notes: r.notes || '-',
      });

      row.height = 24;
      row.eachCell((cell, colNumber) => {
        cell.font = { name: 'Segoe UI', size: 10 };
        cell.alignment = {
          vertical: 'middle',
          horizontal: [1, 5, 6, 7, 8, 10, 11, 13, 14].includes(colNumber) ? 'center' : 'left'
        };
        cell.border = {
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };
        if (!isEven) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF8FAFC' } // light zebra stripe
          };
        }

        // Color badge for status
        if (colNumber === 5) {
          if (effectiveStatus === 'PRESENT') {
            cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF15803D' } };
          } else if (effectiveStatus === 'LATE') {
            cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFB45309' } };
          } else if (effectiveStatus === 'HALF_DAY') {
            cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF4338CA' } };
          }
        }
      });
    });

    const todayStr = getTodayDateString();
    const filename = range === 'olderThan90Days'
      ? `Mad_O_Media_Attendance_Archive_90Days_${todayStr}.xlsx`
      : `Mad_O_Media_Attendance_Report_${todayStr}.xlsx`;

    const buffer = await workbook.xlsx.writeBuffer();
    const out = Buffer.from(buffer);

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(out.byteLength));
    res.send(out);
    } catch (err: any) {
      console.error('[AttendanceController.export] Error:', err);
      throw new InternalServerErrorException(`Attendance export failed: ${err?.code || err?.message || 'Unknown error'}`);
    }
  }
}

@Module({
  imports: [JobsModule],
  controllers: [AttendanceController],
  exports: [],
})
export class AttendanceModule {}
