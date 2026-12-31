import { Injectable, OnModuleInit } from '@nestjs/common';
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { Database } from '../core/database';
import { NotificationsService } from '../notifications/notifications.module';

export type InfluencerScheduleStatus =
  | 'SCHEDULED'
  | 'DELIVERED'
  | 'DRAFT_REMINDED'
  | 'PAID'
  | 'CANCELLED';

export type InfluencerPaymentStatus = 'UNPAID' | 'PAID' | 'BARTER';

export type InfluencerHistoryType =
  | 'EMAIL_TC_SENT'
  | 'SCHEDULED'
  | 'REMINDER_1D'
  | 'REMINDER_6H'
  | 'DELIVERED'
  | 'DRAFT_REMINDER_SENT'
  | 'WHATSAPP_REMINDER'
  | 'PAYMENT_RECEIVED'
  | 'CANCELLED'
  | 'NOTE';

export interface InfluencerSchedule {
  id: string;
  agencyId: string;
  influencerKey: string;
  influencerName: string;
  instaId: string;
  email: string;
  phone: string;
  brand: string;
  collaborationType: 'Paid' | 'Barter';
  commercialAmount: string;
  deliverables: string;
  scheduledAt: string; // ISO datetime
  location: string;
  draftDueAt?: string; // ISO datetime
  managerUserId?: string;
  managerName?: string;
  managerEmail?: string;
  managerWhatsapp?: string;
  status: InfluencerScheduleStatus;
  paymentStatus: InfluencerPaymentStatus;
  paidAmount?: string;
  paidAt?: string;
  deliveredAt?: string;
  deliverableSummary?: string;
  notes?: string;
  remind1DaySentAt?: string;
  remind6HourSentAt?: string;
  draftReminderSentAt?: string;
  whatsappManagerSentAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InfluencerHistoryEntry {
  id: string;
  agencyId: string;
  influencerKey: string;
  influencerName: string;
  instaId: string;
  brand: string;
  scheduleId?: string;
  type: InfluencerHistoryType;
  title: string;
  details: string;
  eventDate: string;
  amount?: string;
  deliverable?: string;
  actorName: string;
  meta?: Record<string, any>;
  createdAt: string;
}

export interface InfluencerOpsStore {
  schedules: InfluencerSchedule[];
  history: InfluencerHistoryEntry[];
}

export function normalizeInfluencerKey(instaId?: string, name?: string, email?: string): string {
  const cleanInsta = String(instaId || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//, '')
    .replace(/^@/, '')
    .replace(/\/.*$/, '')
    .replace(/\?.*$/, '');
  if (cleanInsta) return `ig:${cleanInsta}`;
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail) return `em:${cleanEmail}`;
  const cleanName = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  return cleanName ? `nm:${cleanName}` : `anon:${Date.now()}`;
}

export function sanitizePhone(phone?: string): string {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  // Default Indian country code if 10 digits provided
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string | undefined, text: string): string {
  const cleaned = sanitizePhone(phone);
  const encoded = encodeURIComponent(text);
  return cleaned ? `https://wa.me/${cleaned}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function escapeHtml(str: string): string {
  return String(str || '').replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[c] || c;
  });
}

function escapeIcsText(str: string): string {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toIcsUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function generateIcsContent(schedule: InfluencerSchedule): string {
  const start = new Date(schedule.scheduledAt);
  const validStart = Number.isNaN(start.getTime()) ? new Date() : start;
  const end = new Date(validStart.getTime() + 60 * 60 * 1000);
  const now = new Date();
  const title = `${schedule.brand} x ${schedule.influencerName} (${schedule.collaborationType})`;
  const description = [
    `Influencer: ${schedule.influencerName} (${schedule.instaId || 'N/A'})`,
    `Brand / Campaign: ${schedule.brand}`,
    `Collaboration: ${schedule.collaborationType}${schedule.commercialAmount ? ` (${schedule.commercialAmount})` : ''}`,
    `Deliverables: ${schedule.deliverables || 'As agreed'}`,
    schedule.draftDueAt ? `Draft Due: ${new Date(schedule.draftDueAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}` : '',
    schedule.managerName ? `Manager: ${schedule.managerName}${schedule.managerWhatsapp ? ` (${schedule.managerWhatsapp})` : ''}` : '',
    schedule.notes ? `Notes: ${schedule.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mad O Media//Agency OS Influencer Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${schedule.id}@agency-os.madomedia`,
    `DTSTAMP:${toIcsUtc(now)}`,
    `DTSTART:${toIcsUtc(validStart)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    schedule.location ? `LOCATION:${escapeIcsText(schedule.location)}` : '',
    // Reminder 1: 1 day before
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:Reminder (1 day before): ${escapeIcsText(title)}`,
    'END:VALARM',
    // Reminder 2: 6 hours before
    'BEGIN:VALARM',
    'TRIGGER:-PT6H',
    'ACTION:DISPLAY',
    `DESCRIPTION:Reminder (6 hours before): ${escapeIcsText(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);

  return lines.join('\r\n');
}

export function buildGoogleCalendarUrl(schedule: InfluencerSchedule): string {
  const start = new Date(schedule.scheduledAt);
  const validStart = Number.isNaN(start.getTime()) ? new Date() : start;
  const end = new Date(validStart.getTime() + 60 * 60 * 1000);
  const title = `${schedule.brand} x ${schedule.influencerName} (${schedule.collaborationType})`;
  const details = [
    `Collaboration: ${schedule.collaborationType}${schedule.commercialAmount ? ` — ${schedule.commercialAmount}` : ''}`,
    `Deliverables: ${schedule.deliverables || 'As agreed'}`,
    schedule.instaId ? `Instagram: ${schedule.instaId}` : '',
    schedule.managerName ? `Manager: ${schedule.managerName}` : '',
    schedule.notes ? `Notes: ${schedule.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${toIcsUtc(validStart)}/${toIcsUtc(end)}`,
    details,
    location: schedule.location || '',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function formatScheduleDateIST(iso?: string): string {
  if (!iso) return 'TBD';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

@Injectable()
export class InfluencersOpsService implements OnModuleInit {
  private fallbackDir: string;
  private docId = 'sheet_influencer_ops';

  constructor(
    private db: Database,
    private notifications: NotificationsService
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
          \`title\` VARCHAR(191) NOT NULL DEFAULT 'Influencer Ops',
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

  async loadOps(agencyId: string): Promise<InfluencerOpsStore> {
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

    let parsed: any = null;
    if (record?.data) {
      if (typeof record.data === 'string') {
        try {
          parsed = JSON.parse(record.data);
        } catch {}
      } else if (typeof record.data === 'object') {
        parsed = record.data;
      }
    }

    return {
      schedules: Array.isArray(parsed?.schedules) ? parsed.schedules : [],
      history: Array.isArray(parsed?.history) ? parsed.history : [],
    };
  }

  async saveOps(agencyId: string, store: InfluencerOpsStore, updatedBy = 'System') {
    const now = new Date();
    const dataString = JSON.stringify(store);
    try {
      await (this.db as any).$executeRawUnsafe(
        'INSERT INTO `Spreadsheet` (id, agencyId, title, data, updatedBy, updatedAt) VALUES (?, ?, ?, ?, ?, ?) ' +
          'ON DUPLICATE KEY UPDATE title = VALUES(title), data = VALUES(data), updatedBy = VALUES(updatedBy), updatedAt = VALUES(updatedAt)',
        this.docId,
        agencyId,
        'Influencer Ops & History',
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
          title: 'Influencer Ops & History',
          data: store,
          updatedBy,
          updatedAt: now.toISOString(),
        }),
        'utf8'
      );
    } catch {}
  }

  isSmtpConfigured(): boolean {
    return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
  }

  isEmailConfigured(): boolean {
    return this.isSmtpConfigured() || Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  }

  isWhatsappConfigured(): boolean {
    return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
  }

  async addHistory(
    store: InfluencerOpsStore,
    entry: Omit<InfluencerHistoryEntry, 'id' | 'createdAt'>
  ): Promise<InfluencerHistoryEntry> {
    const item: InfluencerHistoryEntry = {
      ...entry,
      id: 'hist_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36),
      createdAt: new Date().toISOString(),
    };
    store.history.unshift(item);
    return item;
  }

  async sendEmailViaResend(params: {
    to: string;
    subject: string;
    bodyText: string;
    termsText?: string;
    brand?: string;
    influencerName?: string;
    cc?: string[];
    icsContent?: string;
    icsFilename?: string;
  }): Promise<{ sent: boolean; providerId?: string; error?: string; mailtoUrl: string }> {
    const fullPlainText = params.termsText?.trim()
      ? `${params.bodyText.trim()}\n\n--- TERMS & CONDITIONS ---\n${params.termsText.trim()}`
      : params.bodyText.trim();

    const mailtoUrl = `mailto:${encodeURIComponent(params.to)}?subject=${encodeURIComponent(params.subject)}&body=${encodeURIComponent(fullPlainText)}`;

    if (!this.isEmailConfigured()) {
      return {
        sent: false,
        error: 'Email provider not configured (set SMTP_HOST/SMTP_USER/SMTP_PASS or RESEND_API_KEY/EMAIL_FROM)',
        mailtoUrl,
      };
    }

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; color: #18181b; max-width: 640px; margin: 0 auto; padding: 28px; border: 1px solid #e4e4e7; border-radius: 14px; background: #ffffff;">
        <div style="border-bottom: 2px solid #be185d; padding-bottom: 14px; margin-bottom: 20px;">
          <p style="margin: 0; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: #be185d; text-transform: uppercase;">MAD O MEDIA · INFLUENCER CAMPAIGNS</p>
          <h2 style="margin: 6px 0 0; font-size: 20px; color: #09090b;">${escapeHtml(params.subject)}</h2>
          ${params.brand ? `<p style="margin: 4px 0 0; font-size: 12px; color: #71717a;">Brand / Campaign: <strong>${escapeHtml(params.brand)}</strong></p>` : ''}
        </div>
        <div style="font-size: 14px; line-height: 1.65; color: #27272a; white-space: pre-wrap;">${escapeHtml(params.bodyText.trim())}</div>
        ${
          params.termsText?.trim()
            ? `
          <div style="margin-top: 24px; padding: 16px 18px; border-radius: 10px; background: #fdf2f8; border: 1px solid #fbcfe8;">
            <p style="margin: 0 0 8px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #9d174d;">Terms &amp; Conditions</p>
            <div style="font-size: 12.5px; line-height: 1.6; color: #3f3f46; white-space: pre-wrap;">${escapeHtml(params.termsText.trim())}</div>
          </div>`
            : ''
        }
        <div style="margin-top: 24px; padding-top: 14px; border-top: 1px solid #e4e4e7; font-size: 11px; color: #71717a;">
          Sent via Mad O Media · Agency OS${params.icsContent ? ' · Calendar invite attached (.ics)' : ''}
        </div>
      </div>
    `;

    // 1. Prefer SMTP (Hostinger, Gmail, Zoho, Outlook, etc.) when configured
    if (this.isSmtpConfigured()) {
      try {
        const port = Number(process.env.SMTP_PORT || 465);
        const secure =
          process.env.SMTP_SECURE !== undefined
            ? String(process.env.SMTP_SECURE).toLowerCase() === 'true'
            : port === 465;

        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port,
          secure,
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });

        const fromAddress =
          (process.env.EMAIL_FROM || '').trim() || `Mad O Media <${process.env.SMTP_USER}>`;

        const info = await transporter.sendMail({
          from: fromAddress,
          to: params.to,
          cc: params.cc && params.cc.length > 0 ? params.cc : undefined,
          subject: params.subject,
          text: fullPlainText,
          html: htmlBody,
          attachments: params.icsContent
            ? [
                {
                  filename: params.icsFilename || 'campaign-schedule.ics',
                  content: params.icsContent,
                  contentType: 'text/calendar; charset=utf-8; method=PUBLISH',
                },
              ]
            : undefined,
        });

        return { sent: true, providerId: info?.messageId, mailtoUrl };
      } catch (err: any) {
        return {
          sent: false,
          error: err?.message || 'SMTP send failed',
          mailtoUrl,
        };
      }
    }

    // 2. Fallback to Resend API when configured

    const payload: Record<string, any> = {
      from: process.env.EMAIL_FROM,
      to: [params.to],
      subject: params.subject,
      html: htmlBody,
      text: fullPlainText,
    };
    if (params.cc && params.cc.length > 0) {
      payload.cc = params.cc;
    }
    if (params.icsContent) {
      payload.attachments = [
        {
          filename: params.icsFilename || 'campaign-schedule.ics',
          content: Buffer.from(params.icsContent, 'utf8').toString('base64'),
        },
      ];
    }

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        return {
          sent: false,
          error: `Email provider returned HTTP ${res.status}${text ? `: ${text.slice(0, 160)}` : ''}`,
          mailtoUrl,
        };
      }
      const data = (await res.json()) as any;
      return { sent: true, providerId: data?.id, mailtoUrl };
    } catch (err: any) {
      return { sent: false, error: err?.message || 'Email request failed', mailtoUrl };
    }
  }

  async sendWhatsAppToManager(params: {
    phone: string;
    title: string;
    message: string;
    link?: string;
  }): Promise<{ sent: boolean; providerId?: string; error?: string; whatsappUrl: string }> {
    const fullText = `${params.title}\n\n${params.message}${params.link ? `\n\nOpen: ${params.link}` : ''}`;
    const whatsappUrl = buildWhatsAppUrl(params.phone, fullText);
    const cleaned = sanitizePhone(params.phone);

    if (!cleaned) {
      return { sent: false, error: 'No manager WhatsApp phone number provided', whatsappUrl };
    }

    if (!this.isWhatsappConfigured()) {
      return {
        sent: false,
        error: 'WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID not configured on server',
        whatsappUrl,
      };
    }

    const apiVersion = process.env.WHATSAPP_API_VERSION || 'v23.0';
    const endpoint = `https://graph.facebook.com/${apiVersion}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

    // Try template message first (matches NotificationsService pattern), fallback to plain text
    try {
      const templateRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: cleaned,
          type: 'template',
          template: {
            name: process.env.WHATSAPP_TEMPLATE || 'agency_workflow_update',
            language: { code: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'en' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: params.title.slice(0, 120) },
                  { type: 'text', text: params.message.replace(/\n+/g, ' ').slice(0, 800) },
                  { type: 'text', text: params.link || `${process.env.APP_URL || ''}/influencer-marketing` },
                ],
              },
            ],
          },
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (templateRes.ok) {
        const json = (await templateRes.json()) as any;
        return { sent: true, providerId: json?.messages?.[0]?.id, whatsappUrl };
      }

      // Try plain text message if inside 24h session window
      const textRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: cleaned,
          type: 'text',
          text: { body: fullText },
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (textRes.ok) {
        const json = (await textRes.json()) as any;
        return { sent: true, providerId: json?.messages?.[0]?.id, whatsappUrl };
      }

      return {
        sent: false,
        error: `WhatsApp provider returned HTTP ${templateRes.status}`,
        whatsappUrl,
      };
    } catch (err: any) {
      return { sent: false, error: err?.message || 'WhatsApp request failed', whatsappUrl };
    }
  }

  /**
   * Automated check run every 60s (via JobsService) and on /api/jobs/run cron:
   *  - 1 day before scheduled appointment
   *  - 6 hours before on the same day
   *  - Post-deliverable / Draft Due reminder on WhatsApp to the manager
   */
  async checkScheduledReminders(): Promise<{ reminded1D: number; reminded6H: number; draftAlerts: number }> {
    let reminded1D = 0;
    let reminded6H = 0;
    let draftAlerts = 0;

    try {
      const agencies = await this.db.agency.findMany({ select: { id: true } });
      const agencyIds = agencies.length > 0 ? agencies.map((a) => a.id) : ['mad-o-media'];
      const now = Date.now();
      const ONE_DAY_MS = 24 * 60 * 60 * 1000;
      const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
      const appUrl = process.env.APP_URL || '';

      for (const agencyId of agencyIds) {
        const store = await this.loadOps(agencyId);
        if (!store.schedules.length) continue;
        let dirty = false;

        // Pre-fetch fallback manager recipients (Admin / SMM) once if needed
        let fallbackUserIds: string[] | null = null;
        const getFallbackUsers = async () => {
          if (fallbackUserIds !== null) return fallbackUserIds;
          try {
            const users = await this.db.user.findMany({
              where: { agencyId, active: true },
              include: { role: true },
            });
            fallbackUserIds = users
              .filter((u) => {
                if (u.role.isSuperAdmin) return true;
                const r = u.role.name.toLowerCase();
                return r.includes('admin') || r.includes('smm') || r.includes('social media') || r.includes('developer');
              })
              .map((u) => u.id);
          } catch {
            fallbackUserIds = [];
          }
          return fallbackUserIds;
        };

        for (const sched of store.schedules) {
          if (sched.status === 'CANCELLED' || sched.status === 'PAID') continue;

          const schedTime = new Date(sched.scheduledAt).getTime();
          if (Number.isNaN(schedTime)) continue;
          const diffMs = schedTime - now;
          const formattedWhen = formatScheduleDateIST(sched.scheduledAt);
          const recipientIds = sched.managerUserId ? [sched.managerUserId] : await getFallbackUsers();

          // 1. 1-Day Before Reminder (between 6h and 24h before scheduled time)
          if (
            sched.status === 'SCHEDULED' &&
            !sched.remind1DaySentAt &&
            diffMs <= ONE_DAY_MS &&
            diffMs > SIX_HOURS_MS
          ) {
            sched.remind1DaySentAt = new Date(now).toISOString();
            sched.updatedAt = sched.remind1DaySentAt;
            dirty = true;
            reminded1D++;

            const msg = `${sched.influencerName} is scheduled for ${sched.brand} tomorrow (${formattedWhen})${sched.location ? ` at ${sched.location}` : ''}. Deliverables: ${sched.deliverables || 'As agreed'}.`;

            if (recipientIds.length > 0) {
              await this.db
                .atomic(async (tx) => {
                  await this.notifications.emit(
                    tx,
                    recipientIds,
                    {
                      event: 'influencer.reminder_1d',
                      title: `📅 Tomorrow: ${sched.influencerName} × ${sched.brand}`,
                      body: msg,
                      href: '/influencer-marketing',
                      key: `inf:1d:${sched.id}`,
                    },
                    agencyId
                  );
                })
                .catch(() => {});
            }

            if (sched.email) {
              await this.sendEmailViaResend({
                to: sched.email,
                subject: `Reminder (Tomorrow): ${sched.brand} Collaboration — ${formattedWhen}`,
                bodyText: `Hi ${sched.influencerName},\n\nThis is a friendly reminder that your collaboration with ${sched.brand} is scheduled for tomorrow:\n\nDate & Time: ${formattedWhen}\nLocation: ${sched.location || 'To be confirmed'}\nDeliverables: ${sched.deliverables || 'As agreed'}\n\nLooking forward to working together!\n\nWarm regards,\n${sched.managerName || 'Mad O Media Team'}`,
                brand: sched.brand,
                influencerName: sched.influencerName,
              }).catch(() => {});
            }

            if (sched.managerWhatsapp) {
              await this.sendWhatsAppToManager({
                phone: sched.managerWhatsapp,
                title: `📅 1-Day Reminder: ${sched.influencerName} × ${sched.brand}`,
                message: msg,
                link: appUrl ? `${appUrl}/influencer-marketing` : undefined,
              }).catch(() => {});
            }

            await this.addHistory(store, {
              agencyId,
              influencerKey: sched.influencerKey,
              influencerName: sched.influencerName,
              instaId: sched.instaId,
              brand: sched.brand,
              scheduleId: sched.id,
              type: 'REMINDER_1D',
              title: '1-Day Before Reminder Sent',
              details: msg,
              eventDate: new Date(now).toISOString(),
              deliverable: sched.deliverables,
              actorName: 'System Reminder',
            });
          }

          // 2. 6-Hour Before Same-Day Reminder (between -1h and 6h before scheduled time)
          if (
            sched.status === 'SCHEDULED' &&
            !sched.remind6HourSentAt &&
            diffMs <= SIX_HOURS_MS &&
            diffMs > -60 * 60 * 1000
          ) {
            sched.remind6HourSentAt = new Date(now).toISOString();
            sched.updatedAt = sched.remind6HourSentAt;
            dirty = true;
            reminded6H++;

            const msg = `Happening in under 6 hours: ${sched.influencerName} for ${sched.brand} at ${formattedWhen}${sched.location ? ` (${sched.location})` : ''}. Deliverables: ${sched.deliverables || 'As agreed'}.`;

            if (recipientIds.length > 0) {
              await this.db
                .atomic(async (tx) => {
                  await this.notifications.emit(
                    tx,
                    recipientIds,
                    {
                      event: 'influencer.reminder_6h',
                      title: `⏰ In 6 Hours: ${sched.influencerName} × ${sched.brand}`,
                      body: msg,
                      href: '/influencer-marketing',
                      key: `inf:6h:${sched.id}`,
                    },
                    agencyId
                  );
                })
                .catch(() => {});
            }

            if (sched.email) {
              await this.sendEmailViaResend({
                to: sched.email,
                subject: `Reminder (Today - 6 hrs to go): ${sched.brand} Collaboration`,
                bodyText: `Hi ${sched.influencerName},\n\nQuick reminder that your collaboration with ${sched.brand} is coming up today in less than 6 hours!\n\nDate & Time: ${formattedWhen}\nLocation: ${sched.location || 'To be confirmed'}\nDeliverables: ${sched.deliverables || 'As agreed'}\n\nPlease reach out if you need any assistance.\n\nWarm regards,\n${sched.managerName || 'Mad O Media Team'}`,
                brand: sched.brand,
                influencerName: sched.influencerName,
              }).catch(() => {});
            }

            if (sched.managerWhatsapp) {
              await this.sendWhatsAppToManager({
                phone: sched.managerWhatsapp,
                title: `⏰ 6-Hour Same-Day Reminder: ${sched.influencerName} × ${sched.brand}`,
                message: msg,
                link: appUrl ? `${appUrl}/influencer-marketing` : undefined,
              }).catch(() => {});
            }

            await this.addHistory(store, {
              agencyId,
              influencerKey: sched.influencerKey,
              influencerName: sched.influencerName,
              instaId: sched.instaId,
              brand: sched.brand,
              scheduleId: sched.id,
              type: 'REMINDER_6H',
              title: '6-Hour Same-Day Reminder Sent',
              details: msg,
              eventDate: new Date(now).toISOString(),
              deliverable: sched.deliverables,
              actorName: 'System Reminder',
            });
          }

          // 3. Auto WhatsApp Draft Follow-up Alert to Manager when draftDueAt passes
          if (
            sched.draftDueAt &&
            !sched.whatsappManagerSentAt &&
            !sched.draftReminderSentAt &&
            (sched.status === 'SCHEDULED' || sched.status === 'DELIVERED')
          ) {
            const draftDueTime = new Date(sched.draftDueAt).getTime();
            if (!Number.isNaN(draftDueTime) && draftDueTime <= now) {
              sched.whatsappManagerSentAt = new Date(now).toISOString();
              sched.updatedAt = sched.whatsappManagerSentAt;
              dirty = true;
              draftAlerts++;

              const draftMsg = `Draft follow-up due for ${sched.influencerName} (${sched.brand}). Deliverable: ${sched.deliverables || 'As agreed'}. Please collect the draft for review.`;

              if (recipientIds.length > 0) {
                await this.db
                  .atomic(async (tx) => {
                    await this.notifications.emit(
                      tx,
                      recipientIds,
                      {
                        event: 'influencer.draft_due',
                        title: `📲 Draft Reminder: ${sched.influencerName} × ${sched.brand}`,
                        body: draftMsg,
                        href: '/influencer-marketing',
                        key: `inf:draft:${sched.id}`,
                      },
                      agencyId
                    );
                  })
                  .catch(() => {});
              }

              let waResult: any = null;
              if (sched.managerWhatsapp) {
                waResult = await this.sendWhatsAppToManager({
                  phone: sched.managerWhatsapp,
                  title: `📲 Draft Due Reminder: ${sched.influencerName} × ${sched.brand}`,
                  message: draftMsg,
                  link: appUrl ? `${appUrl}/influencer-marketing` : undefined,
                }).catch(() => null);
              }

              await this.addHistory(store, {
                agencyId,
                influencerKey: sched.influencerKey,
                influencerName: sched.influencerName,
                instaId: sched.instaId,
                brand: sched.brand,
                scheduleId: sched.id,
                type: 'WHATSAPP_REMINDER',
                title: 'Auto Draft Due Reminder (Manager)',
                details: waResult?.sent
                  ? `${draftMsg} (Sent to manager WhatsApp ${sched.managerWhatsapp})`
                  : `${draftMsg} (Notification sent; open Influencer Marketing to send 1-click WhatsApp)`,
                eventDate: new Date(now).toISOString(),
                deliverable: sched.deliverables,
                actorName: 'System Reminder',
              });
            }
          }
        }

        if (dirty) {
          await this.saveOps(agencyId, store, 'System Reminder');
        }
      }
    } catch (err: any) {
      console.warn('[Agency OS] Influencer reminder check notice:', err?.message || err);
    }

    return { reminded1D, reminded6H, draftAlerts };
  }
}
