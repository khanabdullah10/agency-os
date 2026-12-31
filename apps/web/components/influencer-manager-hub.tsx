'use client';

import React, { useMemo, useState } from 'react';
import {
  Mail,
  Calendar,
  Clock,
  Bell,
  MessageCircle,
  History,
  CheckCircle2,
  X,
  Send,
  ExternalLink,
  Download,
  IndianRupee,
  FileText,
  MapPin,
  Sparkles,
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  AlertCircle,
  Building2,
  Eye,
  Pencil,
  Gift,
  CreditCard,
} from 'lucide-react';
import { api } from '@/lib/api';
import { toast } from 'sonner';

export interface CreatorRowContext {
  row: number;
  name: string;
  instaId: string;
  phone: string;
  email: string;
  genre?: string;
  age?: string;
  gender?: string;
  city?: string;
  address?: string;
  followers?: string;
  brand: string;
  reel: string;
  story: string;
  status: string;
  collaborationType: 'Paid' | 'Barter';
}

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
  scheduledAt: string;
  location: string;
  draftDueAt?: string;
  managerUserId?: string;
  managerName?: string;
  managerEmail?: string;
  managerWhatsapp?: string;
  status: 'SCHEDULED' | 'DELIVERED' | 'DRAFT_REMINDED' | 'PAID' | 'CANCELLED';
  paymentStatus: 'UNPAID' | 'PAID' | 'BARTER';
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
  type:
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
  title: string;
  details: string;
  eventDate: string;
  amount?: string;
  deliverable?: string;
  actorName: string;
  meta?: Record<string, any>;
  createdAt: string;
}

export interface InfluencerOpsPayload {
  brands?: string[];
  schedules: InfluencerSchedule[];
  history: InfluencerHistoryEntry[];
  emailConfigured: boolean;
  whatsappConfigured: boolean;
  managerDefaults: {
    id: string;
    name: string;
    email: string;
    whatsapp: string;
  };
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
  return cleanName ? `nm:${cleanName}` : '';
}

function buildDefaultTerms(collabType: 'Paid' | 'Barter', brand: string, amount?: string): string {
  const paymentClause =
    collabType === 'Barter'
      ? '1. Collaboration Type: 100% Barter / PR Gifting. Complimentary brand products/experience will be provided in exchange for the agreed organic content deliverables.'
      : `1. Commercials & Payment: Total agreed fee is ${amount || 'as confirmed on call'}. Payment will be processed within 15–30 business days after the content goes live and invoice is submitted.`;

  return `${paymentClause}
2. Draft & Approval: Creator must share the draft video/content for brand & agency review prior to publishing. No content may go live without written approval.
3. Revisions: Up to 2 reasonable rounds of edits/revisions may be requested to align with the brand brief.
4. Timelines: Shoot/visit and final posting dates must be strictly adhered to. Any delay must be communicated at least 24 hours in advance.
5. Usage & Exclusivity: ${brand} and Mad O Media may repost the approved content organically on brand social handles with creator credit.
6. Guidelines & Compliance: Content must be original, free of copyrighted music issues, avoid competitor branding, and remain live on the creator's profile for at least 90 days.
7. Confidentiality: Campaign briefs, pricing, and unreleased product details are strictly confidential.`;
}

function isRealBrandName(name?: string): boolean {
  const clean = String(name || '').trim().toLowerCase();
  return Boolean(
    clean &&
      clean !== 'general' &&
      clean !== 'brand campaign' &&
      clean !== 'master influencers' &&
      clean !== 'paid collaboration' &&
      clean !== 'barter collaboration'
  );
}

function buildEmailSubjectTemplate(brand: string, creatorName: string, collabType: 'Paid' | 'Barter'): string {
  const displayBrand = brand.trim() || 'Brand Campaign';
  return `Collaboration Brief & Terms — ${displayBrand} × ${creatorName || 'Creator'} (${collabType})`;
}

function buildEmailBodyTemplate(params: {
  creatorName: string;
  brand: string;
  collabType: 'Paid' | 'Barter';
  deliverables: string;
  amount: string;
  schedule?: InfluencerSchedule | null;
  managerName: string;
}): string {
  const displayBrand = params.brand.trim() || 'our upcoming brand campaign';
  const lineItems = [
    `• Brand / Campaign: ${params.brand.trim() || 'To be confirmed'}`,
    `• Collaboration Type: ${params.collabType}`,
    `• Deliverables: ${params.deliverables}`,
    `• Commercials: ${params.collabType === 'Barter' ? 'Barter / PR Gifting' : params.amount}`,
    params.schedule?.scheduledAt ? `• Scheduled Date & Time: ${formatDateTime(params.schedule.scheduledAt)}` : '',
    params.schedule?.location ? `• Location: ${params.schedule.location}` : '',
    params.schedule?.draftDueAt ? `• Draft Submission Due: ${formatDateTime(params.schedule.draftDueAt)}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return `Hi ${params.creatorName || 'there'},\n\nIt was great speaking with you! We are excited to confirm your collaboration with ${displayBrand} through Mad O Media.\n\nCollaboration Details:\n${lineItems}\n\nPlease review the Terms & Conditions below and reply with "Agreed" to confirm your slot.\n\nWarm regards,\n${params.managerName || 'Mad O Media Team'}\nMad O Media · Influencer Marketing`;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

function formatDateOnly(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

function toDatetimeLocalValue(iso?: string, addHours = 0): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + addHours * 3600000);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function buildWaUrl(phone: string | undefined, text: string): string {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  const clean = digits.length === 10 ? `91${digits}` : digits;
  const enc = encodeURIComponent(text);
  return clean ? `https://wa.me/${clean}?text=${enc}` : `https://wa.me/?text=${enc}`;
}

function buildGcalUrl(s: InfluencerSchedule): string {
  const start = new Date(s.scheduledAt);
  const end = new Date((Number.isNaN(start.getTime()) ? Date.now() : start.getTime()) + 3600000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${s.brand} x ${s.influencerName} (${s.collaborationType})`,
    dates: `${fmt(Number.isNaN(start.getTime()) ? new Date() : start)}/${fmt(end)}`,
    details: `Deliverables: ${s.deliverables || 'As agreed'}\nCommercial: ${s.commercialAmount || s.collaborationType}\nInstagram: ${s.instaId || 'N/A'}\nNotes: ${s.notes || ''}`,
    location: s.location || '',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

const HISTORY_BADGE_META: Record<
  InfluencerHistoryEntry['type'],
  { label: string; darkClass: string; lightClass: string; icon: React.ReactNode }
> = {
  EMAIL_TC_SENT: {
    label: 'Email & T&C',
    darkClass: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
    lightClass: 'bg-pink-50 text-pink-700 border-pink-200',
    icon: <Mail size={11} />,
  },
  SCHEDULED: {
    label: 'Scheduled',
    darkClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    lightClass: 'bg-sky-50 text-sky-700 border-sky-200',
    icon: <Calendar size={11} />,
  },
  REMINDER_1D: {
    label: '1-Day Reminder',
    darkClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    lightClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: <Bell size={11} />,
  },
  REMINDER_6H: {
    label: '6-Hr Reminder',
    darkClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    lightClass: 'bg-violet-50 text-violet-700 border-violet-200',
    icon: <Clock size={11} />,
  },
  DELIVERED: {
    label: 'Delivered',
    darkClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    lightClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 size={11} />,
  },
  DRAFT_REMINDER_SENT: {
    label: 'Draft Reminder',
    darkClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    lightClass: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: <Send size={11} />,
  },
  WHATSAPP_REMINDER: {
    label: 'WhatsApp',
    darkClass: 'bg-green-500/15 text-green-300 border-green-500/30',
    lightClass: 'bg-green-50 text-green-700 border-green-200',
    icon: <MessageCircle size={11} />,
  },
  PAYMENT_RECEIVED: {
    label: 'Got Paid',
    darkClass: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    lightClass: 'bg-teal-50 text-teal-700 border-teal-200',
    icon: <IndianRupee size={11} />,
  },
  CANCELLED: {
    label: 'Cancelled',
    darkClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    lightClass: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: <AlertCircle size={11} />,
  },
  NOTE: {
    label: 'Note',
    darkClass: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
    lightClass: 'bg-stone-100 text-stone-700 border-stone-300',
    icon: <FileText size={11} />,
  },
};

/* ============================================================================
 * 1. EDITABLE EMAIL + T&C COMPOSER MODAL
 * ============================================================================ */
export function InfluencerEmailModal({
  isDark,
  creator,
  schedule,
  ops,
  availableBrands = [],
  onClose,
  onSuccess,
}: {
  isDark: boolean;
  creator: CreatorRowContext;
  schedule?: InfluencerSchedule | null;
  ops: InfluencerOpsPayload;
  availableBrands?: string[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const brandOptions = useMemo(() => {
    const set = new Set<string>();
    [...availableBrands, ...(ops.brands || [])].forEach((b) => {
      const clean = String(b || '').trim();
      if (isRealBrandName(clean)) set.add(clean);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [availableBrands, ops.brands]);

  const rawInitialBrand = schedule?.brand || creator.brand || '';
  const initialBrand = isRealBrandName(rawInitialBrand) ? rawInitialBrand.trim() : '';
  const initialCollab: 'Paid' | 'Barter' = schedule?.collaborationType || creator.collaborationType || 'Paid';
  const paidAmountText =
    (schedule?.commercialAmount && schedule.commercialAmount !== 'Barter' ? schedule.commercialAmount : '') ||
    [creator.reel && creator.reel.toLowerCase() !== 'barter' ? `Reel: ${creator.reel}` : '', creator.story && creator.story.toLowerCase() !== 'barter' ? `Story: ${creator.story}` : '']
      .filter(Boolean)
      .join(' • ') ||
    'As discussed on call';
  const deliverables = schedule?.deliverables || '1 Instagram Reel + 2 Stories';

  const [selectedBrand, setSelectedBrand] = useState(initialBrand);
  const [isCustomBrand, setIsCustomBrand] = useState(
    Boolean(initialBrand && !brandOptions.includes(initialBrand))
  );
  const [collabType, setCollabType] = useState<'Paid' | 'Barter'>(initialCollab);

  const brand = selectedBrand.trim() || 'General';
  const amount = collabType === 'Barter' ? 'Barter / PR Gifting' : paidAmountText;

  const [to, setTo] = useState(schedule?.email || creator.email || '');
  const [subject, setSubject] = useState(
    buildEmailSubjectTemplate(brand, creator.name || 'Creator', initialCollab)
  );
  const [body, setBody] = useState(
    buildEmailBodyTemplate({
      creatorName: creator.name || 'there',
      brand,
      collabType: initialCollab,
      deliverables,
      amount: initialCollab === 'Barter' ? 'Barter / PR Gifting' : paidAmountText,
      schedule,
      managerName: ops.managerDefaults.name || 'Mad O Media Team',
    })
  );
  const [terms, setTerms] = useState(
    buildDefaultTerms(initialCollab, brand, initialCollab === 'Barter' ? 'Barter / PR Gifting' : paidAmountText)
  );
  const [attachCalendar, setAttachCalendar] = useState(Boolean(schedule));
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [sending, setSending] = useState(false);
  const [fallbackMailto, setFallbackMailto] = useState<string | null>(null);

  const regenerateTemplates = (nextBrand: string, nextCollab: 'Paid' | 'Barter') => {
    const resolvedBrand = nextBrand.trim() || 'General';
    const resolvedAmt = nextCollab === 'Barter' ? 'Barter / PR Gifting' : paidAmountText;
    setSubject(buildEmailSubjectTemplate(resolvedBrand, creator.name || 'Creator', nextCollab));
    setBody(
      buildEmailBodyTemplate({
        creatorName: creator.name || 'there',
        brand: resolvedBrand,
        collabType: nextCollab,
        deliverables,
        amount: resolvedAmt,
        schedule,
        managerName: ops.managerDefaults.name || 'Mad O Media Team',
      })
    );
    setTerms(buildDefaultTerms(nextCollab, resolvedBrand, resolvedAmt));
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!to.trim()) {
      toast.error('Please enter the influencer email address');
      return;
    }
    setSending(true);
    try {
      const res = await api<any>('/influencers/send-email', {
        method: 'POST',
        body: JSON.stringify({
          to: to.trim(),
          subject: subject.trim(),
          body: body.trim(),
          terms: terms.trim(),
          influencerName: creator.name,
          instaId: creator.instaId,
          phone: creator.phone,
          genre: creator.genre || '',
          age: creator.age || '',
          gender: creator.gender || '',
          city: creator.city || '',
          address: creator.address || '',
          followers: creator.followers || '',
          reel: collabType === 'Barter' ? 'Barter' : creator.reel,
          story: collabType === 'Barter' ? 'Barter' : creator.story,
          brand,
          collaborationType: collabType,
          deliverables,
          scheduleId: schedule?.id,
          attachCalendar,
          kind: 'tc_invite',
        }),
      });
      if (res?.sent) {
        toast.success(
          res?.addedToBrandSheet && res?.brandSheetName
            ? `Email sent & added to "${res.brandSheetName}" sheet`
            : `Email & T&C sent to ${to.trim()}`
        );
        onSuccess();
        onClose();
      } else {
        setFallbackMailto(res?.mailtoUrl || null);
        toast.info(
          res?.addedToBrandSheet && res?.brandSheetName
            ? `Logged & added to "${res.brandSheetName}" sheet`
            : 'Email logged in track history',
          {
            description: res?.error || 'Email provider not configured — click "Open in Email App" to send.',
          }
        );
        onSuccess();
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send email');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      onClick={onClose}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`max-w-2xl w-full max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
          isDark ? 'bg-[#141720] border-zinc-800 text-zinc-100' : 'bg-white border-stone-200 text-stone-900'
        }`}
      >
        <div className={`px-5 py-3.5 border-b flex items-center justify-between shrink-0 ${isDark ? 'border-zinc-800' : 'border-stone-200'}`}>
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${isDark ? 'bg-pink-500/15 text-pink-400' : 'bg-pink-100 text-pink-700'}`}>
              <Mail size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold">Send Editable Email &amp; T&amp;C</h3>
              <p className="text-[11px] text-zinc-400">
                {creator.name || 'Creator'} • {brand} ({collabType})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className={`inline-flex p-0.5 rounded-lg border text-[11px] ${isDark ? 'border-zinc-800 bg-zinc-900' : 'border-stone-200 bg-stone-100'}`}>
              <button
                type="button"
                onClick={() => setMode('edit')}
                className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 cursor-pointer ${
                  mode === 'edit' ? (isDark ? 'bg-zinc-800 text-pink-400' : 'bg-white text-pink-700 shadow-2xs') : 'text-zinc-400'
                }`}
              >
                <Pencil size={11} /> Edit
              </button>
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 cursor-pointer ${
                  mode === 'preview' ? (isDark ? 'bg-zinc-800 text-pink-400' : 'bg-white text-pink-700 shadow-2xs') : 'text-zinc-400'
                }`}
              >
                <Eye size={11} /> Preview
              </button>
            </div>
            <button type="button" onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-200 cursor-pointer">
              <X size={16} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSend} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 overflow-y-auto space-y-3.5 text-xs flex-1">
            {!ops.emailConfigured && (
              <div className={`p-2.5 rounded-lg border text-[11px] flex items-center gap-2 ${isDark ? 'border-amber-500/30 bg-amber-500/10 text-amber-300' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
                <AlertCircle size={13} className="shrink-0" />
                <span>
                  No email server configured yet (`SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` or `RESEND_API_KEY`). Clicking Send logs it in Track History and gives you a 1-click <strong>Open in Email App</strong> link.
                </span>
              </div>
            )}

            {mode === 'edit' ? (
              <>
                <div className={`p-3 rounded-xl border space-y-2.5 ${isDark ? 'border-sky-500/30 bg-sky-500/5' : 'border-sky-200 bg-sky-50/50'}`}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-sky-400 flex items-center gap-1">
                          <Building2 size={11} /> Select Brand / Client Sheet
                        </label>
                        {brandOptions.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setIsCustomBrand((v) => !v)}
                            className="text-[10px] font-semibold text-pink-400 hover:underline cursor-pointer"
                          >
                            {isCustomBrand ? '← Choose from list' : '+ New Brand'}
                          </button>
                        )}
                      </div>
                      {!isCustomBrand && brandOptions.length > 0 ? (
                        <select
                          value={selectedBrand}
                          onChange={(e) => {
                            if (e.target.value === '__CUSTOM__') {
                              setIsCustomBrand(true);
                              setSelectedBrand('');
                            } else {
                              setSelectedBrand(e.target.value);
                              regenerateTemplates(e.target.value, collabType);
                            }
                          }}
                          className={`w-full px-3 py-2 rounded-lg border text-xs font-semibold outline-hidden cursor-pointer ${
                            isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100 focus:border-sky-500' : 'border-stone-300 bg-white text-stone-900 focus:border-sky-500'
                          }`}
                        >
                          <option value="">General (no specific brand sheet)</option>
                          {brandOptions.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                          <option value="__CUSTOM__">+ Other / Enter new brand...</option>
                        </select>
                      ) : (
                        <input
                          type="text"
                          placeholder="e.g. Zara, Nike, Willow & Root"
                          value={selectedBrand}
                          onChange={(e) => {
                            setSelectedBrand(e.target.value);
                            regenerateTemplates(e.target.value, collabType);
                          }}
                          className={`w-full px-3 py-2 rounded-lg border text-xs font-semibold outline-hidden ${
                            isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100 focus:border-sky-500' : 'border-stone-300 bg-white text-stone-900 focus:border-sky-500'
                          }`}
                        />
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1 text-zinc-400">Collaboration Type</label>
                      <select
                        value={collabType}
                        onChange={(e) => {
                          const next = e.target.value as 'Paid' | 'Barter';
                          setCollabType(next);
                          regenerateTemplates(selectedBrand, next);
                        }}
                        className={`w-full px-3 py-2 rounded-lg border text-xs font-semibold outline-hidden cursor-pointer ${
                          isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100 focus:border-sky-500' : 'border-stone-300 bg-white text-stone-900 focus:border-sky-500'
                        }`}
                      >
                        <option value="Paid">Paid Collaboration</option>
                        <option value="Barter">Barter Collaboration</option>
                      </select>
                    </div>
                  </div>
                  {isRealBrandName(selectedBrand) && (
                    <p className={`text-[11px] flex items-center gap-1.5 ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                      <CheckCircle2 size={12} className="shrink-0" />
                      <span>
                        Template updated for <strong>{selectedBrand}</strong> ({collabType}). Sending will also add <strong>{creator.name || 'this creator'}</strong> to the <strong>{selectedBrand}</strong> sheet automatically.
                      </span>
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1 text-zinc-400">To (Influencer Email) *</label>
                    <input
                      type="email"
                      required
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                      placeholder="creator@example.com"
                      className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden ${
                        isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100 focus:border-pink-500' : 'border-stone-300 bg-white text-stone-900 focus:border-pink-500'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1 text-zinc-400">CC (Manager)</label>
                    <input
                      type="text"
                      readOnly
                      value={ops.managerDefaults.email || '—'}
                      className={`w-full px-3 py-2 rounded-lg border text-xs opacity-75 ${
                        isDark ? 'border-zinc-800 bg-zinc-900/50 text-zinc-300' : 'border-stone-200 bg-stone-50 text-stone-600'
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1 text-zinc-400">Subject *</label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs font-medium outline-hidden ${
                      isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100 focus:border-pink-500' : 'border-stone-300 bg-white text-stone-900 focus:border-pink-500'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1 text-zinc-400">Email Body (Editable) *</label>
                  <textarea
                    rows={8}
                    required
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs leading-relaxed outline-hidden resize-y ${
                      isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100 focus:border-pink-500' : 'border-stone-300 bg-white text-stone-900 focus:border-pink-500'
                    }`}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-pink-500">Terms &amp; Conditions (Editable)</label>
                    <button
                      type="button"
                      onClick={() => setTerms(buildDefaultTerms(collabType, brand, amount))}
                      className="text-[10px] text-zinc-400 hover:text-pink-400 cursor-pointer"
                    >
                      Reset default T&amp;C
                    </button>
                  </div>
                  <textarea
                    rows={7}
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs leading-relaxed outline-hidden resize-y ${
                      isDark ? 'border-pink-500/30 bg-pink-500/5 text-zinc-200 focus:border-pink-500' : 'border-pink-200 bg-pink-50/40 text-stone-800 focus:border-pink-500'
                    }`}
                  />
                </div>

                {schedule && (
                  <label className="flex items-center gap-2 text-xs cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={attachCalendar}
                      onChange={(e) => setAttachCalendar(e.target.checked)}
                      className="rounded accent-pink-600"
                    />
                    <span>Attach calendar invite (.ics) with 1-day before &amp; 6-hour before reminders</span>
                  </label>
                )}
              </>
            ) : (
              <div className="p-5 rounded-xl border bg-white text-zinc-900 space-y-4">
                <div className="border-b-2 border-pink-700 pb-3">
                  <p className="text-[10px] font-bold tracking-widest text-pink-700 uppercase">MAD O MEDIA · INFLUENCER CAMPAIGNS</p>
                  <h4 className="text-base font-bold mt-1">{subject}</h4>
                  <p className="text-[11px] text-zinc-500 mt-0.5">To: {to} • Brand: {brand}</p>
                </div>
                <div className="text-xs leading-relaxed whitespace-pre-wrap text-zinc-800">{body}</div>
                {terms.trim() && (
                  <div className="p-3.5 rounded-lg bg-pink-50 border border-pink-200 space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-pink-800">Terms &amp; Conditions</p>
                    <div className="text-[11px] leading-relaxed whitespace-pre-wrap text-zinc-700">{terms}</div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={`px-5 py-3 border-t flex items-center justify-between gap-2 shrink-0 flex-wrap ${isDark ? 'border-zinc-800 bg-zinc-900/40' : 'border-stone-200 bg-stone-50'}`}>
            <div className="flex items-center gap-2">
              {fallbackMailto && (
                <a
                  href={fallbackMailto}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <ExternalLink size={12} /> Open in Email App
                </a>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200' : 'bg-stone-200 hover:bg-stone-300 text-stone-700'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sending}
                className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-pink-600 hover:bg-pink-500 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Send size={13} />
                <span>{sending ? 'Sending...' : 'Send Email & T&C'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. SCHEDULE / APPOINT ON INFLUENCER CALENDAR MODAL
 * ============================================================================ */
export function InfluencerScheduleModal({
  isDark,
  creator,
  ops,
  availableBrands = [],
  onClose,
  onSuccess,
}: {
  isDark: boolean;
  creator: CreatorRowContext;
  ops: InfluencerOpsPayload;
  availableBrands?: string[];
  onClose: () => void;
  onSuccess: (created?: InfluencerSchedule) => void;
}) {
  const brandOptions = useMemo(() => {
    const set = new Set<string>();
    [...availableBrands, ...(ops.brands || [])].forEach((b) => {
      const clean = String(b || '').trim();
      if (isRealBrandName(clean)) set.add(clean);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [availableBrands, ops.brands]);

  const initialBrand = isRealBrandName(creator.brand) ? creator.brand.trim() : '';

  const defaultCommercial =
    creator.collaborationType === 'Barter'
      ? 'Barter'
      : [creator.reel ? `Reel: ${creator.reel}` : '', creator.story ? `Story: ${creator.story}` : '']
          .filter(Boolean)
          .join(' • ');

  const [influencerName, setInfluencerName] = useState(creator.name || '');
  const [email, setEmail] = useState(creator.email || '');
  const [phone, setPhone] = useState(creator.phone || '');
  const [brand, setBrand] = useState(initialBrand);
  const [isCustomBrand, setIsCustomBrand] = useState(
    Boolean(initialBrand && !brandOptions.includes(initialBrand)) || brandOptions.length === 0
  );
  const [collaborationType, setCollaborationType] = useState<'Paid' | 'Barter'>(creator.collaborationType || 'Paid');
  const [commercialAmount, setCommercialAmount] = useState(defaultCommercial);
  const [deliverables, setDeliverables] = useState('1 Instagram Reel + 2 Stories');
  const [scheduledAt, setScheduledAt] = useState(toDatetimeLocalValue(undefined, 26));
  const [draftDueAt, setDraftDueAt] = useState(toDatetimeLocalValue(undefined, 74));
  const [location, setLocation] = useState('');
  const [managerWhatsapp, setManagerWhatsapp] = useState(ops.managerDefaults.whatsapp || '');
  const [notes, setNotes] = useState('');
  const [sendCalendarEmail, setSendCalendarEmail] = useState(Boolean(creator.email));
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!influencerName.trim() || !brand.trim() || !scheduledAt) {
      toast.error('Please enter Creator Name, Brand, and Schedule Date & Time');
      return;
    }
    setSaving(true);
    try {
      const res = await api<any>('/influencers/schedules', {
        method: 'POST',
        body: JSON.stringify({
          influencerName: influencerName.trim(),
          instaId: creator.instaId,
          email: email.trim(),
          phone: phone.trim(),
          genre: creator.genre || '',
          age: creator.age || '',
          gender: creator.gender || '',
          city: creator.city || '',
          address: creator.address || '',
          followers: creator.followers || '',
          reel: collaborationType === 'Barter' ? 'Barter' : creator.reel,
          story: collaborationType === 'Barter' ? 'Barter' : creator.story,
          brand: brand.trim(),
          collaborationType,
          commercialAmount: collaborationType === 'Barter' ? 'Barter' : commercialAmount.trim(),
          deliverables: deliverables.trim(),
          scheduledAt: new Date(scheduledAt).toISOString(),
          draftDueAt: draftDueAt ? new Date(draftDueAt).toISOString() : undefined,
          location: location.trim(),
          managerWhatsapp: managerWhatsapp.trim(),
          notes: notes.trim(),
          sendCalendarEmail,
        }),
      });
      toast.success(
        res?.addedToBrandSheet && res?.brandSheetName
          ? `Scheduled & added to "${res.brandSheetName}" sheet`
          : `Scheduled ${influencerName.trim()} for ${brand.trim()}`,
        {
          description: 'Auto-reminders set for 1 day before and 6 hours before.',
        }
      );
      onSuccess(res?.schedule);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to schedule appointment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      onClick={onClose}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`max-w-lg w-full max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
          isDark ? 'bg-[#141720] border-zinc-800 text-zinc-100' : 'bg-white border-stone-200 text-stone-900'
        }`}
      >
        <div className={`px-5 py-3.5 border-b flex items-center justify-between shrink-0 ${isDark ? 'border-zinc-800' : 'border-stone-200'}`}>
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${isDark ? 'bg-sky-500/15 text-sky-400' : 'bg-sky-100 text-sky-700'}`}>
              <Calendar size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold">Schedule on Influencer Calendar</h3>
              <p className="text-[11px] text-zinc-400">Auto-reminders: 1 day before &amp; 6 hours before same day</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-200 cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 overflow-y-auto space-y-3 text-xs flex-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-zinc-400">Creator Name *</label>
                <input
                  type="text"
                  required
                  value={influencerName}
                  onChange={(e) => setInfluencerName(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-zinc-400">Brand / Client *</label>
                  {brandOptions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIsCustomBrand((v) => !v)}
                      className="text-[10px] font-semibold text-pink-400 hover:underline cursor-pointer"
                    >
                      {isCustomBrand ? '← Choose from list' : '+ New Brand'}
                    </button>
                  )}
                </div>
                {!isCustomBrand && brandOptions.length > 0 ? (
                  <select
                    required
                    value={brand}
                    onChange={(e) => {
                      if (e.target.value === '__CUSTOM__') {
                        setIsCustomBrand(true);
                        setBrand('');
                      } else {
                        setBrand(e.target.value);
                      }
                    }}
                    className={`w-full px-3 py-2 rounded-lg border text-xs font-semibold outline-hidden cursor-pointer ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100 focus:border-sky-500' : 'border-stone-300 bg-white focus:border-sky-500'}`}
                  >
                    <option value="">Select Brand / Client...</option>
                    {brandOptions.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                    <option value="__CUSTOM__">+ Other / Enter new brand...</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    placeholder="e.g. Zara, Nike, Willow & Root"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100 focus:border-sky-500' : 'border-stone-300 bg-white focus:border-sky-500'}`}
                  />
                )}
                {isRealBrandName(brand) && (
                  <p className="text-[10px] text-sky-400 mt-1">
                    Will also add {influencerName || 'creator'} to the <strong>{brand}</strong> sheet.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-zinc-400">Shoot / Visit Date &amp; Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-zinc-400">Draft Due Date (Manager WA Alert)</label>
                <input
                  type="datetime-local"
                  value={draftDueAt}
                  onChange={(e) => setDraftDueAt(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-zinc-400">Collaboration Type</label>
                <select
                  value={collaborationType}
                  onChange={(e) => setCollaborationType(e.target.value as 'Paid' | 'Barter')}
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                >
                  <option value="Paid">Paid Collaboration</option>
                  <option value="Barter">Barter Collaboration</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-zinc-400">Agreed Commercial</label>
                <input
                  type="text"
                  disabled={collaborationType === 'Barter'}
                  placeholder={collaborationType === 'Barter' ? 'Barter' : 'e.g. ₹25,000'}
                  value={collaborationType === 'Barter' ? 'Barter' : commercialAmount}
                  onChange={(e) => setCommercialAmount(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden disabled:opacity-60 ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-zinc-400">Deliverables</label>
                <input
                  type="text"
                  placeholder="e.g. 1 Reel + 2 Stories"
                  value={deliverables}
                  onChange={(e) => setDeliverables(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-zinc-400">Location / Venue</label>
                <input
                  type="text"
                  placeholder="e.g. Bandra Store / Remote"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-zinc-400">Influencer Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-emerald-500">Manager WhatsApp (Draft Alerts)</label>
                <input
                  type="tel"
                  placeholder="+91 98201 12345"
                  value={managerWhatsapp}
                  onChange={(e) => setManagerWhatsapp(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden ${isDark ? 'border-emerald-500/30 bg-zinc-900 text-zinc-100' : 'border-emerald-300 bg-white'}`}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1 text-zinc-400">Notes</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any call notes, brief links, or special instructions..."
                className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden resize-none ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
              />
            </div>

            <div className={`p-3 rounded-xl border flex flex-wrap items-center gap-2 text-[11px] ${isDark ? 'border-sky-500/25 bg-sky-500/5 text-sky-300' : 'border-sky-200 bg-sky-50 text-sky-800'}`}>
              <Bell size={13} className="shrink-0" />
              <span className="font-semibold">Automated Reminders Enabled:</span>
              <span className={`px-2 py-0.5 rounded-full font-semibold ${isDark ? 'bg-sky-500/20' : 'bg-sky-100'}`}>1 day before</span>
              <span className={`px-2 py-0.5 rounded-full font-semibold ${isDark ? 'bg-sky-500/20' : 'bg-sky-100'}`}>6 hrs before (same day)</span>
              <span className={`px-2 py-0.5 rounded-full font-semibold ${isDark ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-800'}`}>Draft WA to Manager</span>
            </div>

            {email.trim() && (
              <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={sendCalendarEmail}
                  onChange={(e) => setSendCalendarEmail(e.target.checked)}
                  className="rounded accent-sky-600"
                />
                <span>Email calendar invite (.ics) to {email.trim()} immediately</span>
              </label>
            )}
          </div>

          <div className={`px-5 py-3 border-t flex items-center justify-end gap-2 shrink-0 ${isDark ? 'border-zinc-800 bg-zinc-900/40' : 'border-stone-200 bg-stone-50'}`}>
            <button
              type="button"
              onClick={onClose}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200' : 'bg-stone-200 hover:bg-stone-300 text-stone-700'}`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              <Calendar size={13} />
              <span>{saving ? 'Scheduling...' : 'Appoint on Calendar'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. POST-DELIVERABLE DRAFT REMINDER + MANAGER WHATSAPP MODAL
 * ============================================================================ */
export function InfluencerDraftReminderModal({
  isDark,
  creator,
  schedule,
  ops,
  onClose,
  onSuccess,
}: {
  isDark: boolean;
  creator: CreatorRowContext;
  schedule?: InfluencerSchedule | null;
  ops: InfluencerOpsPayload;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const brand = schedule?.brand || creator.brand || 'Brand Campaign';
  const deliverables = schedule?.deliverables || 'as discussed';
  const influencerEmail = schedule?.email || creator.email || '';
  const influencerPhone = schedule?.phone || creator.phone || '';

  const [sendEmail, setSendEmail] = useState(Boolean(influencerEmail));
  const [emailSubject, setEmailSubject] = useState(
    `Draft Submission Reminder: ${brand} × ${creator.name || 'Creator'}`
  );
  const [emailBody, setEmailBody] = useState(
    `Hi ${creator.name || 'there'},\n\nHope you enjoyed working on the ${brand} collaboration!\n\nThis is a quick reminder to share the draft for your deliverable (${deliverables}) so our team can review and approve it before posting.\n\nPlease reply with the draft link at your earliest convenience.\n\nWarm regards,\n${ops.managerDefaults.name || 'Mad O Media Team'}`
  );
  const [sendWhatsappToManager, setSendWhatsappToManager] = useState(true);
  const [managerWhatsapp, setManagerWhatsapp] = useState(
    schedule?.managerWhatsapp || ops.managerDefaults.whatsapp || ''
  );
  const [managerWaMessage, setManagerWaMessage] = useState(
    `Follow up with ${creator.name || 'creator'} (${creator.instaId || influencerPhone || 'N/A'}) for the ${brand} draft! Deliverable: ${deliverables}.`
  );
  const [sending, setSending] = useState(false);
  const [links, setLinks] = useState<{ managerWa?: string; influencerWa?: string; mailto?: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const endpoint = schedule
        ? `/influencers/schedules/${schedule.id}/draft-reminder`
        : '/influencers/draft-reminder-quick';
      const res = await api<any>(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          influencerName: creator.name,
          instaId: creator.instaId,
          brand,
          email: influencerEmail,
          phone: influencerPhone,
          deliverables,
          sendEmail,
          emailSubject,
          emailBody,
          sendWhatsappToManager,
          managerWhatsapp,
          managerWhatsappMessage: managerWaMessage,
        }),
      });
      setLinks({
        managerWa: res?.managerWhatsappUrl,
        influencerWa: res?.influencerWhatsappUrl,
        mailto: res?.emailResult?.mailtoUrl,
      });
      toast.success('Draft reminder triggered & logged in track history');
      onSuccess();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send draft reminder');
    } finally {
      setSending(false);
    }
  };

  const previewManagerWaUrl = buildWaUrl(
    managerWhatsapp,
    `📲 Draft Reminder: ${creator.name} × ${brand}\n\n${managerWaMessage}`
  );
  const previewInfluencerWaUrl = buildWaUrl(
    influencerPhone,
    `Hi ${creator.name || 'there'}! Quick reminder to share the draft for ${brand} (${deliverables}). Thanks!`
  );

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      onClick={onClose}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`max-w-xl w-full max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
          isDark ? 'bg-[#141720] border-zinc-800 text-zinc-100' : 'bg-white border-stone-200 text-stone-900'
        }`}
      >
        <div className={`px-5 py-3.5 border-b flex items-center justify-between shrink-0 ${isDark ? 'border-zinc-800' : 'border-stone-200'}`}>
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${isDark ? 'bg-amber-500/15 text-amber-400' : 'bg-amber-100 text-amber-700'}`}>
              <MessageCircle size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold">Draft Reminder &amp; Manager WhatsApp</h3>
              <p className="text-[11px] text-zinc-400">{creator.name || 'Creator'} • {brand}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-200 cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
            {/* Section 1: WhatsApp reminder to Manager */}
            <div className={`p-3.5 rounded-xl border space-y-2.5 ${isDark ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-emerald-200 bg-emerald-50/50'}`}>
              <label className="flex items-center gap-2 font-bold text-emerald-500 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendWhatsappToManager}
                  onChange={(e) => setSendWhatsappToManager(e.target.checked)}
                  className="rounded accent-emerald-600"
                />
                <MessageCircle size={14} /> WhatsApp Reminder to Manager
              </label>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Manager WhatsApp Number</label>
                <input
                  type="tel"
                  value={managerWhatsapp}
                  onChange={(e) => setManagerWhatsapp(e.target.value)}
                  placeholder="+91 98201 12345"
                  className={`w-full px-3 py-1.5 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">WhatsApp Reminder Message</label>
                <textarea
                  rows={2}
                  value={managerWaMessage}
                  onChange={(e) => setManagerWaMessage(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-lg border text-xs outline-hidden resize-none ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                />
              </div>
              <div className="flex items-center gap-2 flex-wrap pt-0.5">
                <a
                  href={links?.managerWa || previewManagerWaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1"
                >
                  <MessageCircle size={12} /> Open Manager WhatsApp
                </a>
                <a
                  href={links?.influencerWa || previewInfluencerWaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 ${
                    isDark ? 'border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-200' : 'border-stone-300 bg-white hover:bg-stone-100 text-stone-700'
                  }`}
                >
                  <ExternalLink size={11} /> Message Influencer on WA
                </a>
              </div>
              {!ops.whatsappConfigured && (
                <p className="text-[10px] text-zinc-400">
                  Tip: Direct server-side WhatsApp auto-send uses `WHATSAPP_TOKEN` &amp; `WHATSAPP_PHONE_NUMBER_ID`. The 1-click button above always works instantly.
                </p>
              )}
            </div>

            {/* Section 2: Editable Draft Reminder Email to Influencer */}
            <div className={`p-3.5 rounded-xl border space-y-2.5 ${isDark ? 'border-amber-500/30 bg-amber-500/5' : 'border-amber-200 bg-amber-50/50'}`}>
              <label className="flex items-center gap-2 font-bold text-amber-500 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  disabled={!influencerEmail}
                  className="rounded accent-amber-600"
                />
                <Mail size={14} /> Email Draft Reminder to Influencer {influencerEmail ? `(${influencerEmail})` : '(No email)'}
              </label>
              {sendEmail && influencerEmail && (
                <>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className={`w-full px-3 py-1.5 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                  />
                  <textarea
                    rows={5}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className={`w-full px-3 py-1.5 rounded-lg border text-xs leading-relaxed outline-hidden resize-y ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                  />
                </>
              )}
              {links?.mailto && (
                <a
                  href={links.mailto}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold"
                >
                  <ExternalLink size={11} /> Open Draft Email in Mail App
                </a>
              )}
            </div>
          </div>

          <div className={`px-5 py-3 border-t flex items-center justify-end gap-2 shrink-0 ${isDark ? 'border-zinc-800 bg-zinc-900/40' : 'border-stone-200 bg-stone-50'}`}>
            <button
              type="button"
              onClick={onClose}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200' : 'bg-stone-200 hover:bg-stone-300 text-stone-700'}`}
            >
              Close
            </button>
            <button
              type="submit"
              disabled={sending}
              className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              <Send size={13} />
              <span>{sending ? 'Sending...' : 'Send & Log Reminder'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. INFLUENCER ACTION TRACK HISTORY MODAL
 * ============================================================================ */
export function InfluencerHistoryModal({
  isDark,
  creator,
  ops,
  onClose,
  onSuccess,
}: {
  isDark: boolean;
  creator: CreatorRowContext;
  ops: InfluencerOpsPayload;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const key = normalizeInfluencerKey(creator.instaId, creator.name, creator.email);
  const creatorHistory = useMemo(
    () => ops.history.filter((h) => h.influencerKey === key),
    [ops.history, key]
  );
  const creatorSchedules = useMemo(
    () => ops.schedules.filter((s) => s.influencerKey === key),
    [ops.schedules, key]
  );

  const [type, setType] = useState<InfluencerHistoryEntry['type']>('DELIVERED');
  const [brand, setBrand] = useState(
    creator.brand && creator.brand !== 'Paid Collaboration' && creator.brand !== 'Barter Collaboration'
      ? creator.brand
      : creatorSchedules[0]?.brand || ''
  );
  const [eventDate, setEventDate] = useState(toDatetimeLocalValue(undefined, 0).slice(0, 10));
  const [deliverable, setDeliverable] = useState('');
  const [amount, setAmount] = useState('');
  const [details, setDetails] = useState('');
  const [scheduleId, setScheduleId] = useState(creatorSchedules[0]?.id || '');
  const [saving, setSaving] = useState(false);

  const deliveredCount = creatorHistory.filter((h) => h.type === 'DELIVERED').length;
  const paidCount = creatorHistory.filter((h) => h.type === 'PAYMENT_RECEIVED').length;

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const titleMap: Record<string, string> = {
        DELIVERED: `Delivered: ${deliverable || 'Campaign Deliverable'}`,
        PAYMENT_RECEIVED: `Got Paid${amount ? ` — ${amount}` : ''}`,
        SCHEDULED: `Went to ${brand || 'Brand Campaign'}`,
        DRAFT_REMINDER_SENT: 'Draft Reminder Sent',
        WHATSAPP_REMINDER: 'WhatsApp Follow-up',
        NOTE: 'Manager Note',
      };
      await api('/influencers/history', {
        method: 'POST',
        body: JSON.stringify({
          influencerName: creator.name || 'Creator',
          instaId: creator.instaId,
          email: creator.email,
          brand: brand.trim() || creator.brand || 'General',
          scheduleId: scheduleId || undefined,
          type,
          title: titleMap[type] || 'Action Logged',
          details: details.trim() || (type === 'PAYMENT_RECEIVED' ? `Paid ${amount || 'agreed amount'}` : deliverable.trim()),
          eventDate: eventDate ? new Date(`${eventDate}T12:00:00`).toISOString() : undefined,
          amount: amount.trim(),
          deliverable: deliverable.trim(),
        }),
      });
      toast.success('Track history updated');
      setDeliverable('');
      setAmount('');
      setDetails('');
      onSuccess();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add history entry');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      onClick={onClose}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`max-w-2xl w-full max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
          isDark ? 'bg-[#141720] border-zinc-800 text-zinc-100' : 'bg-white border-stone-200 text-stone-900'
        }`}
      >
        <div className={`px-5 py-3.5 border-b flex items-center justify-between shrink-0 ${isDark ? 'border-zinc-800' : 'border-stone-200'}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`p-2 rounded-lg shrink-0 ${isDark ? 'bg-violet-500/15 text-violet-400' : 'bg-violet-100 text-violet-700'}`}>
              <History size={16} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">Track History — {creator.name || 'Creator'}</h3>
              <p className="text-[11px] text-zinc-400 truncate">
                {creator.instaId || creator.email || 'No handle'} • {creatorSchedules.length} Schedules • {deliveredCount} Delivered • {paidCount} Paid
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-200 cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
          {/* Quick-add milestone form */}
          <form onSubmit={handleLog} className={`p-3.5 rounded-xl border space-y-2.5 ${isDark ? 'border-zinc-800 bg-zinc-900/50' : 'border-stone-200 bg-stone-50'}`}>
            <div className="flex items-center justify-between">
              <strong className="text-xs font-bold flex items-center gap-1.5">
                <Plus size={13} className="text-pink-500" /> Log Action / Delivery / Payment
              </strong>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
              >
                <option value="DELIVERED">Delivered Content</option>
                <option value="PAYMENT_RECEIVED">Got Paid</option>
                <option value="SCHEDULED">Visited Brand / Shoot</option>
                <option value="NOTE">Call / Follow-up Note</option>
              </select>
              <input
                type="text"
                placeholder="Brand / Client"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
              />
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="What they delivered (e.g. 1 Reel + 2 Stories)"
                value={deliverable}
                onChange={(e) => setDeliverable(e.target.value)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
              />
              {type === 'PAYMENT_RECEIVED' ? (
                <input
                  type="text"
                  placeholder="Paid Amount (e.g. ₹25,000)"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs outline-hidden ${isDark ? 'border-teal-500/40 bg-zinc-900 text-teal-300' : 'border-teal-300 bg-white'}`}
                />
              ) : (
                creatorSchedules.length > 0 && (
                  <select
                    value={scheduleId}
                    onChange={(e) => setScheduleId(e.target.value)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
                  >
                    <option value="">Link to schedule (optional)</option>
                    {creatorSchedules.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.brand} — {formatDateOnly(s.scheduledAt)}
                      </option>
                    ))}
                  </select>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Notes (optional)"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className={`grow px-2.5 py-1.5 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
              />
              <button
                type="submit"
                disabled={saving}
                className="px-3.5 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Add Entry'}
              </button>
            </div>
          </form>

          {/* Timeline */}
          <div className="space-y-2.5">
            {creatorHistory.length === 0 ? (
              <div className={`p-8 text-center rounded-xl border border-dashed ${isDark ? 'border-zinc-800 text-zinc-500' : 'border-stone-300 text-stone-500'}`}>
                No track history yet for this creator. Send a T&amp;C email, schedule a campaign, or log an entry above!
              </div>
            ) : (
              creatorHistory.map((h) => {
                const meta = HISTORY_BADGE_META[h.type] || HISTORY_BADGE_META.NOTE;
                return (
                  <div
                    key={h.id}
                    className={`p-3 rounded-xl border space-y-1 ${isDark ? 'border-zinc-800 bg-zinc-900/40' : 'border-stone-200 bg-white'}`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${isDark ? meta.darkClass : meta.lightClass}`}>
                          {meta.icon} {meta.label}
                        </span>
                        <span className="font-bold text-xs">{h.title}</span>
                      </div>
                      <span className="text-[10px] text-zinc-400">{formatDateOnly(h.eventDate)}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap text-[11px] text-zinc-400">
                      <span className="inline-flex items-center gap-1 font-medium text-pink-400">
                        <Building2 size={10} /> {h.brand}
                      </span>
                      {h.deliverable && <span>• Deliverable: {h.deliverable}</span>}
                      {h.amount && <span className="text-teal-400 font-semibold">• Amount: {h.amount}</span>}
                      <span>• by {h.actorName}</span>
                    </div>
                    {h.details && <p className={`text-[11px] leading-relaxed ${isDark ? 'text-zinc-300' : 'text-stone-700'}`}>{h.details}</p>}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. FULL INFLUENCER CALENDAR & TRACKING HUB MODAL
 * ============================================================================ */
export function InfluencerCalendarHubModal({
  isDark,
  ops,
  onClose,
  onRefresh,
  onOpenEmail,
  onOpenDraftReminder,
  onOpenHistory,
}: {
  isDark: boolean;
  ops: InfluencerOpsPayload;
  onClose: () => void;
  onRefresh: () => void;
  onOpenEmail: (creator: CreatorRowContext, schedule?: InfluencerSchedule) => void;
  onOpenDraftReminder: (creator: CreatorRowContext, schedule?: InfluencerSchedule) => void;
  onOpenHistory: (creator: CreatorRowContext) => void;
}) {
  const [tab, setTab] = useState<'calendar' | 'schedules' | 'history'>('calendar');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [historySearch, setHistorySearch] = useState('');
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const toCreatorCtx = (s: InfluencerSchedule): CreatorRowContext => ({
    row: 0,
    name: s.influencerName,
    instaId: s.instaId,
    phone: s.phone,
    email: s.email,
    brand: s.brand,
    reel: s.collaborationType === 'Barter' ? 'Barter' : s.commercialAmount,
    story: s.collaborationType === 'Barter' ? 'Barter' : '',
    status: s.status,
    collaborationType: s.collaborationType,
  });

  const handleMarkDelivered = async (s: InfluencerSchedule) => {
    const summary = window.prompt('What did the influencer deliver?', s.deliverables || '1 Reel + 2 Stories');
    if (summary === null) return;
    try {
      await api(`/influencers/schedules/${s.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'DELIVERED',
          deliverableSummary: summary.trim() || s.deliverables,
        }),
      });
      toast.success(`Marked ${s.influencerName} as Delivered`);
      onRefresh();
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handleMarkPaid = async (s: InfluencerSchedule) => {
    const amt = window.prompt('Enter paid amount:', s.commercialAmount || '₹');
    if (amt === null) return;
    try {
      await api(`/influencers/schedules/${s.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'PAID',
          paymentStatus: 'PAID',
          paidAmount: amt.trim(),
        }),
      });
      toast.success(`Marked ${s.influencerName} as Paid (${amt.trim()})`);
      onRefresh();
    } catch {
      toast.error('Failed to update payment');
    }
  };

  const handleDeleteSchedule = async (s: InfluencerSchedule) => {
    if (!window.confirm(`Remove schedule for ${s.influencerName} × ${s.brand}?`)) return;
    try {
      await api(`/influencers/schedules/${s.id}`, { method: 'DELETE' });
      toast.success('Schedule deleted');
      onRefresh();
    } catch {
      toast.error('Failed to delete schedule');
    }
  };

  const filteredSchedules = useMemo(() => {
    if (statusFilter === 'ALL') return ops.schedules;
    return ops.schedules.filter((s) => s.status === statusFilter);
  }, [ops.schedules, statusFilter]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return ops.history;
    return ops.history.filter(
      (h) =>
        h.influencerName.toLowerCase().includes(q) ||
        h.brand.toLowerCase().includes(q) ||
        h.title.toLowerCase().includes(q) ||
        h.details.toLowerCase().includes(q) ||
        (h.deliverable || '').toLowerCase().includes(q)
    );
  }, [ops.history, historySearch]);

  // Calendar Grid Calculations
  const monthStart = new Date(calMonth.year, calMonth.month, 1);
  const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
  const startDayOfWeek = monthStart.getDay();
  const monthLabel = monthStart.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const eventsByDay = useMemo(() => {
    const map: Record<number, InfluencerSchedule[]> = {};
    ops.schedules.forEach((s) => {
      const d = new Date(s.scheduledAt);
      if (d.getFullYear() === calMonth.year && d.getMonth() === calMonth.month) {
        const day = d.getDate();
        if (!map[day]) map[day] = [];
        map[day].push(s);
      }
    });
    return map;
  }, [ops.schedules, calMonth]);

  const renderScheduleCard = (s: InfluencerSchedule) => (
    <div
      key={s.id}
      className={`p-3.5 rounded-xl border space-y-2.5 ${
        isDark ? 'border-zinc-800 bg-zinc-900/50' : 'border-stone-200 bg-white shadow-2xs'
      }`}
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <strong className="text-xs font-bold">{s.influencerName}</strong>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 ${s.collaborationType === 'Barter' ? (isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-100 text-amber-800') : (isDark ? 'bg-pink-500/15 text-pink-300' : 'bg-pink-100 text-pink-700')}`}>
              {s.collaborationType === 'Barter' ? <Gift size={10} /> : <CreditCard size={10} />}
              {s.brand}
            </span>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
              s.status === 'PAID'
                ? 'bg-teal-500/15 text-teal-400'
                : s.status === 'DELIVERED'
                ? 'bg-emerald-500/15 text-emerald-400'
                : s.status === 'DRAFT_REMINDED'
                ? 'bg-amber-500/15 text-amber-400'
                : 'bg-sky-500/15 text-sky-400'
            }`}>
              {s.status.replace('_', ' ')}
            </span>
          </div>
          <div className="flex items-center gap-3 flex-wrap text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1"><Clock size={11} /> {formatDateTime(s.scheduledAt)}</span>
            {s.location && <span className="inline-flex items-center gap-1"><MapPin size={11} /> {s.location}</span>}
            {s.deliverables && <span>• {s.deliverables}</span>}
            {s.commercialAmount && <span className="text-emerald-400 font-semibold">• {s.paidAmount || s.commercialAmount}</span>}
          </div>
        </div>
        <button
          type="button"
          onClick={() => handleDeleteSchedule(s)}
          className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
          title="Delete schedule"
        >
          <Trash2 size={13} />
        </button>
      </div>

      {/* Reminder Chips */}
      <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
        <span className={`px-2 py-0.5 rounded-full border font-medium ${s.remind1DaySentAt ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : isDark ? 'border-zinc-700 text-zinc-400' : 'border-stone-300 text-stone-500'}`}>
          {s.remind1DaySentAt ? '✓ 1d reminder sent' : '○ 1d before'}
        </span>
        <span className={`px-2 py-0.5 rounded-full border font-medium ${s.remind6HourSentAt ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : isDark ? 'border-zinc-700 text-zinc-400' : 'border-stone-300 text-stone-500'}`}>
          {s.remind6HourSentAt ? '✓ 6h reminder sent' : '○ 6h before'}
        </span>
        {s.draftDueAt && (
          <span className={`px-2 py-0.5 rounded-full border font-medium ${s.draftReminderSentAt || s.whatsappManagerSentAt ? 'border-amber-500/30 bg-amber-500/10 text-amber-400' : isDark ? 'border-zinc-700 text-zinc-400' : 'border-stone-300 text-stone-500'}`}>
            Draft Due: {formatDateOnly(s.draftDueAt)}
          </span>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-zinc-800/40">
        <button
          type="button"
          onClick={() => onOpenEmail(toCreatorCtx(s), s)}
          className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${isDark ? 'bg-pink-500/15 hover:bg-pink-500/25 text-pink-300' : 'bg-pink-50 hover:bg-pink-100 text-pink-700'}`}
        >
          <Mail size={11} /> Email T&amp;C
        </button>
        {s.status !== 'DELIVERED' && s.status !== 'PAID' && (
          <button
            type="button"
            onClick={() => handleMarkDelivered(s)}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${isDark ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'}`}
          >
            <CheckCircle2 size={11} /> Delivered
          </button>
        )}
        <button
          type="button"
          onClick={() => onOpenDraftReminder(toCreatorCtx(s), s)}
          className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${isDark ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300' : 'bg-amber-50 hover:bg-amber-100 text-amber-700'}`}
        >
          <MessageCircle size={11} /> Draft Reminder (WA)
        </button>
        {s.status !== 'PAID' && s.collaborationType !== 'Barter' && (
          <button
            type="button"
            onClick={() => handleMarkPaid(s)}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${isDark ? 'bg-teal-500/15 hover:bg-teal-500/25 text-teal-300' : 'bg-teal-50 hover:bg-teal-100 text-teal-700'}`}
          >
            <IndianRupee size={11} /> Got Paid
          </button>
        )}
        <button
          type="button"
          onClick={() => onOpenHistory(toCreatorCtx(s))}
          className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${isDark ? 'bg-violet-500/15 hover:bg-violet-500/25 text-violet-300' : 'bg-violet-50 hover:bg-violet-100 text-violet-700'}`}
        >
          <History size={11} /> History
        </button>
        <a
          href={buildGcalUrl(s)}
          target="_blank"
          rel="noreferrer"
          className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 ${isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}`}
        >
          <ExternalLink size={10} /> GCal
        </a>
        <a
          href={`/api/influencers/schedules/${s.id}/ics`}
          className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 ${isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}`}
        >
          <Download size={10} /> .ICS
        </a>
        <a
          href={buildWaUrl(
            s.managerWhatsapp || ops.managerDefaults.whatsapp,
            `📲 Reminder: ${s.influencerName} × ${s.brand}\nWhen: ${formatDateTime(s.scheduledAt)}\nDeliverable: ${s.deliverables || 'As agreed'}`
          )}
          target="_blank"
          rel="noreferrer"
          className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 ${isDark ? 'bg-green-500/15 hover:bg-green-500/25 text-green-300' : 'bg-green-50 hover:bg-green-100 text-green-700'}`}
        >
          <MessageCircle size={10} /> Mgr WA
        </a>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      onClick={onClose}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`max-w-5xl w-full max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
          isDark ? 'bg-[#141720] border-zinc-800 text-zinc-100' : 'bg-white border-stone-200 text-stone-900'
        }`}
      >
        {/* Header */}
        <div className={`px-5 py-3.5 border-b flex items-center justify-between shrink-0 ${isDark ? 'border-zinc-800' : 'border-stone-200'}`}>
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${isDark ? 'bg-sky-500/15 text-sky-400' : 'bg-sky-100 text-sky-700'}`}>
              <Calendar size={17} />
            </div>
            <div>
              <h3 className="text-sm font-bold">Influencer Calendar, Reminders &amp; Track History</h3>
              <p className="text-[11px] text-zinc-400">
                {ops.schedules.length} Scheduled Campaigns • {ops.history.length} History Logs • Auto-reminders: 1 day &amp; 6 hrs before
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-200 cursor-pointer">
            <X size={17} />
          </button>
        </div>

        {/* Tabs */}
        <div className={`px-5 pt-2.5 flex items-center gap-3 border-b shrink-0 ${isDark ? 'border-zinc-800 bg-zinc-900/30' : 'border-stone-200 bg-stone-50'}`}>
          <button
            type="button"
            onClick={() => setTab('calendar')}
            className={`pb-2 px-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 cursor-pointer ${
              tab === 'calendar' ? 'border-sky-500 text-sky-400' : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Calendar size={13} /> Calendar View
          </button>
          <button
            type="button"
            onClick={() => setTab('schedules')}
            className={`pb-2 px-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 cursor-pointer ${
              tab === 'schedules' ? 'border-pink-500 text-pink-400' : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Clock size={13} /> Campaign List ({ops.schedules.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`pb-2 px-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 cursor-pointer ${
              tab === 'history' ? 'border-violet-500 text-violet-400' : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <History size={13} /> All Track History ({ops.history.length})
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {tab === 'calendar' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold">{monthLabel}</h4>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCalMonth((p) => (p.month === 0 ? { year: p.year - 1, month: 11 } : { year: p.year, month: p.month - 1 }))
                    }
                    className={`p-1.5 rounded-lg border cursor-pointer ${isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-stone-300 hover:bg-stone-100'}`}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const n = new Date();
                      setCalMonth({ year: n.getFullYear(), month: n.getMonth() });
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-stone-300 hover:bg-stone-100'}`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCalMonth((p) => (p.month === 11 ? { year: p.year + 1, month: 0 } : { year: p.year, month: p.month + 1 }))
                    }
                    className={`p-1.5 rounded-lg border cursor-pointer ${isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-stone-300 hover:bg-stone-100'}`}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-zinc-400">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-1">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: startDayOfWeek }).map((_, i) => (
                  <div key={`pad-${i}`} className="min-h-[72px]" />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const dayEvents = eventsByDay[day] || [];
                  const isToday =
                    day === new Date().getDate() &&
                    calMonth.month === new Date().getMonth() &&
                    calMonth.year === new Date().getFullYear();
                  return (
                    <div
                      key={day}
                      className={`min-h-[78px] p-1.5 rounded-lg border space-y-1 ${
                        isToday
                          ? isDark
                            ? 'border-sky-500/60 bg-sky-500/10'
                            : 'border-sky-400 bg-sky-50'
                          : isDark
                          ? 'border-zinc-800 bg-zinc-900/40'
                          : 'border-stone-200 bg-stone-50/60'
                      }`}
                    >
                      <div className={`text-[10px] font-bold ${isToday ? 'text-sky-400' : 'text-zinc-400'}`}>{day}</div>
                      {dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setTab('schedules')}
                          className={`w-full text-left px-1.5 py-0.5 rounded text-[9px] font-semibold truncate cursor-pointer ${
                            ev.collaborationType === 'Barter'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-pink-500/20 text-pink-300'
                          }`}
                          title={`${ev.influencerName} × ${ev.brand} (${formatDateTime(ev.scheduledAt)})`}
                        >
                          {ev.influencerName} · {ev.brand}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>

              {ops.schedules.length === 0 && (
                <div className={`p-5 text-center rounded-xl border border-dashed text-[11px] ${isDark ? 'border-zinc-800 text-zinc-500' : 'border-stone-300 text-stone-500'}`}>
                  Select any creator row in the sheet and click <strong>Schedule</strong> to appoint them on the calendar.
                </div>
              )}
            </div>
          )}

          {tab === 'schedules' && (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {['ALL', 'SCHEDULED', 'DELIVERED', 'DRAFT_REMINDED', 'PAID'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                      statusFilter === st
                        ? 'bg-pink-600 border-pink-600 text-white'
                        : isDark
                        ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                        : 'border-stone-300 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>
              {filteredSchedules.length === 0 ? (
                <div className={`p-8 text-center rounded-xl border border-dashed ${isDark ? 'border-zinc-800 text-zinc-500' : 'border-stone-300 text-stone-500'}`}>
                  No scheduled campaigns match this filter yet.
                </div>
              ) : (
                <div className="space-y-2.5">{filteredSchedules.map(renderScheduleCard)}</div>
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-3">
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search by influencer, brand, deliverable, or payment..."
                className={`w-full px-3 py-2 rounded-lg border text-xs outline-hidden ${isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-100' : 'border-stone-300 bg-white'}`}
              />
              {filteredHistory.length === 0 ? (
                <div className={`p-8 text-center rounded-xl border border-dashed ${isDark ? 'border-zinc-800 text-zinc-500' : 'border-stone-300 text-stone-500'}`}>
                  No track history recorded yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredHistory.map((h) => {
                    const meta = HISTORY_BADGE_META[h.type] || HISTORY_BADGE_META.NOTE;
                    return (
                      <div key={h.id} className={`p-3 rounded-xl border space-y-1 ${isDark ? 'border-zinc-800 bg-zinc-900/40' : 'border-stone-200 bg-white'}`}>
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${isDark ? meta.darkClass : meta.lightClass}`}>
                              {meta.icon} {meta.label}
                            </span>
                            <strong className="text-xs">{h.influencerName}</strong>
                            <span className="text-pink-400 font-semibold text-[11px]">× {h.brand}</span>
                            <span className="text-zinc-300 text-[11px]">— {h.title}</span>
                          </div>
                          <span className="text-[10px] text-zinc-400">{formatDateOnly(h.eventDate)}</span>
                        </div>
                        <p className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-stone-600'}`}>
                          {h.details}
                          {h.amount ? ` • Amount: ${h.amount}` : ''}
                          {h.deliverable ? ` • Deliverable: ${h.deliverable}` : ''}
                          {` • by ${h.actorName}`}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
