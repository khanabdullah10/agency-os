'use client';
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Pusher from 'pusher-js';
import { toast } from 'sonner';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Toaster } from 'sonner';
import * as Menu from '@radix-ui/react-dropdown-menu';
import {
  LayoutDashboard,
  Building2,
  CalendarDays,
  Layers3,
  CheckSquare2,
  CircleCheck,
  MessageSquare,
  Users,
  FolderOpen,
  Send,
  BarChart3,
  Activity,
  Bell,
  Settings,
  Search,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu as MenuIcon,
  X,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowRight,
  Sparkles,
  LockKeyhole,
  Eye,
  EyeOff,
  Sun,
  Moon,
  User as UserIcon,
  FileSpreadsheet,
  CalendarCheck,
  Smartphone,
  Share,
  PlusSquare,
  Users2,
} from 'lucide-react';
import { api, Actor, AppContext, useApp, useResource, useMutation, csrf } from '@/lib/api';
import { initials, label, playNotificationTone } from '@/lib/utils';
import { Button } from './ui/button';
import { Avatar, Field, Modal, Loading, FormFooter } from './shared';
import { Dashboard } from './dashboard';
import { ContentList, CalendarView } from './content-list';
import { ContentDetail } from './content-detail';
import { ClientsView, ClientDetail, TeamView } from './people';
import { TasksView, ApprovalsView, PublishingView, DriveView, ActivityView, NotificationsView, SettingsView, ReportsView } from './operations';
import { ChatView } from './chat';
import { SpreadsheetView } from './sheets';
import { AttendanceView } from './attendance';
import { CreativeStudioView } from './creative-studio';
import { InfluencerMarketingView, isInfluencerRole } from './influencer-marketing';
import { InfluencerPublicIntakeForm } from './influencer-intake';
import { CreateForm } from './forms';
import MadOMediaLogo from './MadOMediaLogo';
import { useTheme } from './ThemeProvider';

// Side panel items with vibrant distinct colors
const nav = [
  { href: '/dashboard', name: 'Overview', icon: LayoutDashboard, permission: 'content.view', group: 'Workspace', color: '#38bdf8' }, // Sky
  { href: '/clients', name: 'Clients', icon: Building2, permission: 'client.view', group: 'Workspace', color: '#a855f7' }, // Purple
  { href: '/calendar', name: 'Calendar', icon: CalendarDays, permission: 'content.view', group: 'Workspace', color: '#f59e0b' }, // Amber
  { href: '/content', name: 'Content', icon: Layers3, permission: 'content.view', group: 'Workspace', color: '#10b981' }, // Emerald
  { href: '/tasks', name: 'Tasks', icon: CheckSquare2, permission: 'task.view', group: 'Workspace', color: '#6366f1' }, // Indigo
  { href: '/records', name: 'Social Media Calendar', icon: FileSpreadsheet, permission: 'content.view', group: 'Workspace', color: '#0f9d58' }, // Sheets Green
  { href: '/influencer-marketing', name: 'Influencer Marketing', icon: Users2, permission: 'content.view', group: 'Workspace', color: '#ec4899' }, // Magenta / Pink
  { href: '/approvals', name: 'Approvals', icon: CircleCheck, permission: 'content.view', group: 'Workspace', color: '#f43f5e' }, // Rose
  { href: '/chat', name: 'Messages', icon: MessageSquare, permission: 'chat.view', group: 'Studio', color: '#06b6d4' }, // Cyan
  { href: '/creative-studio', name: 'Creative Studio', icon: Sparkles, permission: 'content.view', group: 'Studio', color: '#ec4899' }, // Pink
  { href: '/attendance', name: 'Attendance', icon: CalendarCheck, permission: 'content.view', group: 'Studio', color: '#10b981' }, // Emerald
  { href: '/team', name: 'Team', icon: Users, permission: 'employee.view', group: 'Studio', color: '#f97316' }, // Orange
  { href: '/drive', name: 'Drive links', icon: FolderOpen, permission: 'drive.view', group: 'Studio', color: '#eab308' }, // Yellow
  { href: '/publishing', name: 'Publishing', icon: Send, permission: 'publish.view', group: 'Studio', color: '#ec4899' }, // Pink
  { href: '/reports', name: 'Reports', icon: BarChart3, permission: 'report.view', group: 'Studio', color: '#8b5cf6' }, // Violet
  { href: '/activity', name: 'Activity', icon: Activity, permission: 'activity.view', group: 'Studio', color: '#14b8a6' }, // Teal
];

export function AgencyApp() {
  const [actor, setActor] = useState<Actor | null>(null);
  const [ready, setReady] = useState(false);
  const [epoch, setEpoch] = useState(0);
  const [form, setForm] = useState<{ kind: string; initial?: any } | null>(null);
  const router = useRouter();
  const path = usePathname();
  const { isDark } = useTheme();

  const refresh = useCallback(() => setEpoch((v) => v + 1), []);
  const load = useCallback(
    () =>
      api<Actor>('/auth/me')
        .then(setActor)
        .catch(() => setActor(null))
        .finally(() => setReady(true)),
    []
  );

  useEffect(() => {
    load();
    const reset = () => {
      setActor(null);
      setReady(true);
    };
    window.addEventListener('agency-session-expired', reset);
    return () => window.removeEventListener('agency-session-expired', reset);
  }, [load]);

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' });
    setActor(null);
    router.push('/login');
  };

  if (!ready)
    return (
      <div className="boot">
        <MadOMediaLogo size="lg" theme={isDark ? 'dark' : 'light'} />
        <Loading />
      </div>
    );

  if (
    path === '/influencer-barter' ||
    path === '/barter-intake' ||
    path === '/forms/barter'
  ) {
    return <InfluencerPublicIntakeForm initialMode="barter" />;
  }

  if (path === '/influencer-intake' || path === '/forms/influencer') {
    return <InfluencerPublicIntakeForm initialMode="commercial" />;
  }

  if (!actor)
    return (
      <>
        <Login
          onLogin={async () => {
            await load();
            router.push('/dashboard');
          }}
        />
        <Toaster richColors position="bottom-right" />
      </>
    );

  const context = {
    actor,
    epoch,
    refresh,
    can: (p: string) => actor.isSuperAdmin || actor.permissions.includes(p),
    logout,
    openForm: (kind: string, initial?: any) => setForm({ kind, initial }),
  };

  return (
    <AppContext.Provider value={context}>
      {actor.mustChangePassword ? (
        <PasswordGate onDone={load} />
      ) : (
        <Shell>
          {path.startsWith('/content/') ? (
            <ContentDetail id={Number(path.split('/')[2])} />
          ) : path.startsWith('/clients/') ? (
            actor.isClient ? <Dashboard /> : <ClientDetail id={path.split('/')[2]} />
          ) : (
            ({
              '/dashboard': <Dashboard />,
              '/calendar': <CalendarView />,
              '/content': <ContentList />,
              '/clients': actor.isClient ? <Dashboard /> : <ClientsView />,
              '/tasks': actor.isClient ? <Dashboard /> : <TasksView />,
              '/records': actor.isClient ? <Dashboard /> : <SpreadsheetView />,
              '/influencer-marketing': actor.isClient ? <Dashboard /> : <InfluencerMarketingView />,
              '/influencer-intake': <InfluencerPublicIntakeForm initialMode="commercial" />,
              '/influencer-barter': <InfluencerPublicIntakeForm initialMode="barter" />,
              '/barter-intake': <InfluencerPublicIntakeForm initialMode="barter" />,
              '/attendance': actor.isClient ? <Dashboard /> : <AttendanceView />,
              '/approvals': <ApprovalsView />,
              '/chat': actor.isClient ? <Dashboard /> : <ChatView />,
              '/creative-studio': actor.isClient ? <Dashboard /> : <CreativeStudioView />,
              '/team': actor.isClient ? <Dashboard /> : <TeamView />,
              '/drive': <DriveView />,
              '/publishing': actor.isClient ? <Dashboard /> : <PublishingView />,
              '/reports': <ReportsView />,
              '/activity': actor.isClient ? <Dashboard /> : <ActivityView />,
              '/notifications': <NotificationsView />,
              '/settings': <SettingsView />,
            } as Record<string, React.ReactNode>)[path] || <Dashboard />
          )}
        </Shell>
      )}
      <Modal
        open={!!form}
        onOpenChange={(v) => !v && setForm(null)}
        title={
          form?.kind === 'client'
            ? 'Make room for a new client'
            : form?.kind === 'user'
            ? 'Invite a team member'
            : form?.kind === 'profile'
            ? 'Edit profile & photo'
            : form?.kind === 'task'
            ? 'Create a task'
            : form?.kind === 'drive'
            ? 'Add a Drive link'
            : form?.kind === 'metrics'
            ? 'Feed post metrics'
            : 'Plan something great'
        }
        description={
          form?.kind === 'client'
            ? 'Build their brief, bring the right team together, and open their workspace.'
            : form?.kind === 'content'
            ? 'One content item. Every step of production, connected.'
            : form?.kind === 'profile'
            ? 'Update your profile photo and display name.'
            : form?.kind === 'metrics'
            ? 'Record cumulative impressions, views, and engagements for reporting.'
            : undefined
        }
        wide={form?.kind === 'client' || form?.kind === 'content' || form?.kind === 'user' || form?.kind === 'metrics'}
      >
        {form && <CreateForm kind={form.kind} initial={form.initial} onDone={() => setForm(null)} />}
      </Modal>
      <Toaster richColors position="bottom-right" />
    </AppContext.Provider>
  );
}

function Login({ onLogin }: { onLogin: () => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const { toggleTheme, isDark } = useTheme();

  return (
    <div
      className={`relative min-h-[100dvh] w-full overflow-hidden flex flex-col justify-between transition-colors duration-300 font-sans ${
        isDark ? 'bg-[#070708] text-white' : 'bg-[#faf9f7] text-stone-900'
      }`}
    >
      {/* Background Ambient Glows */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {isDark ? (
          <>
            <div className="absolute -top-32 -left-32 h-[500px] w-[500px] rounded-full bg-gradient-to-br from-[#FF1E56]/20 via-[#00B4FF]/15 to-transparent blur-[130px] animate-pulse" />
            <div className="absolute -bottom-32 -right-32 h-[550px] w-[550px] rounded-full bg-gradient-to-tl from-[#FF8A00]/20 via-[#00B4FF]/15 to-transparent blur-[140px]" />
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[400px] w-[600px] rounded-full bg-[#00B4FF]/10 blur-[150px]" />
            <div
              className="absolute inset-0 opacity-[0.03]"
              style={{
                backgroundImage: 'radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)',
                backgroundSize: '32px 32px',
              }}
            />
          </>
        ) : (
          <>
            <div className="absolute -top-32 -left-32 h-[500px] w-[500px] rounded-full bg-gradient-to-br from-rose-200/35 via-sky-200/30 to-transparent blur-[120px]" />
            <div className="absolute -bottom-32 -right-32 h-[550px] w-[550px] rounded-full bg-gradient-to-tl from-amber-200/35 via-cyan-200/30 to-transparent blur-[130px]" />
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[450px] w-[650px] rounded-full bg-indigo-100/40 blur-[140px]" />
            <div
              className="absolute inset-0 opacity-[0.04]"
              style={{
                backgroundImage: 'radial-gradient(circle at 1px 1px, #000000 1px, transparent 0)',
                backgroundSize: '32px 32px',
              }}
            />
          </>
        )}
      </div>

      {/* Top Header Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4 sm:px-8 shrink-0">
        <div className="flex items-center gap-2">
          <MadOMediaLogo size="sm" theme={isDark ? 'dark' : 'light'} badgeText="OS" />
        </div>

        {/* Theme Toggle Button */}
        <button
          onClick={toggleTheme}
          type="button"
          title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
          className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 shadow-xs ${
            isDark
              ? 'border border-white/15 bg-white/[0.06] text-zinc-200 hover:bg-white/10 hover:border-white/25'
              : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 hover:border-stone-300'
          }`}
        >
          {isDark ? (
            <>
              <Sun className="h-4 w-4 text-amber-400" />
              <span>Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-indigo-600" />
              <span>Dark Mode</span>
            </>
          )}
        </button>
      </header>

      {/* Centered Modern Login Card */}
      <main className="relative z-10 mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center px-4 py-6">
        <div
          className={`relative rounded-2xl sm:rounded-3xl p-6 sm:p-7 transition-all duration-300 backdrop-blur-2xl ${
            isDark
              ? 'border border-white/10 bg-zinc-950/85 shadow-[0_20px_70px_rgba(0,0,0,0.8),0_0_50px_rgba(0,180,255,0.1)]'
              : 'border border-stone-200/90 bg-white/90 shadow-[0_20px_50px_rgba(28,25,23,0.06)]'
          }`}
        >
          {/* Top Accent Gradient Line */}
          <div
            className="absolute inset-x-8 top-0 h-[2px]"
            style={{
              background: isDark
                ? 'linear-gradient(90deg, transparent, #FF1E56, #00B4FF, transparent)'
                : 'linear-gradient(90deg, transparent, #FF1E56, #0284C7, transparent)',
            }}
          />

          {/* Card Header */}
          <div className="text-center flex flex-col items-center">
            <div className="mb-2 flex justify-center">
              <MadOMediaLogo variant="icon" theme={isDark ? 'dark' : 'light'} size="md" />
            </div>

            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase ${
                isDark ? 'border border-sky-500/30 bg-sky-500/10 text-sky-300' : 'border border-sky-200 bg-sky-50 text-sky-700'
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
              Agency Operating System
            </div>

            <h1
              className="mt-3 text-xl sm:text-2xl font-extrabold tracking-tight"
              style={{ fontFamily: "'Space Grotesk', system-ui, sans-serif" }}
            >
              Welcome to <span style={{ color: isDark ? '#00B4FF' : '#0284C7' }}>MAD O MEDIA</span>
            </h1>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1">
              Your connected creative workflow, all in one place.
            </p>
          </div>

          {/* Form */}
          <form
            className="mt-6 space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              setPending(true);
              const f = new FormData(e.currentTarget);
              try {
                await api('/auth/login', {
                  method: 'POST',
                  body: JSON.stringify({ email: f.get('email'), password: f.get('password') }),
                });
                toast.success('Welcome back! Successfully signed in.');
                playNotificationTone();
                onLogin();
              } catch (err: any) {
                setError(err.message || 'Invalid email or password');
              } finally {
                setPending(false);
              }
            }}
          >
            <Field label="Work email">
              <input
                name="email"
                type="email"
                placeholder="you@madomedia.com"
                autoComplete="username"
                required
                className="w-full rounded-xl border border-stone-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 px-3.5 py-2.5 text-xs sm:text-sm text-stone-900 dark:text-zinc-100 placeholder-stone-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </Field>

            <Field label="Password">
              <div className="relative">
                <input
                  name="password"
                  type={show ? 'text' : 'password'}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-xl border border-stone-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 px-3.5 py-2.5 text-xs sm:text-sm text-stone-900 dark:text-zinc-100 placeholder-stone-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 dark:text-zinc-500 dark:hover:text-zinc-300 transition-colors"
                  aria-label={show ? 'Hide password' : 'Show password'}
                >
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>

            {error && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={pending}
              style={{
                background: 'linear-gradient(135deg, #ec4899 0%, #a855f7 50%, #4f46e5 100%)',
                color: '#ffffff',
              }}
              className="w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs sm:text-sm font-semibold shadow-md shadow-purple-600/30 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-purple-600/40 active:translate-y-0 disabled:opacity-50"
            >
              {pending ? (
                'Signing in…'
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          {/* Footer Footnote */}
          <div className="mt-5 text-center">
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-stone-400 dark:text-zinc-500">
              <LockKeyhole size={12} />
              Private and secure agency workspace.
            </p>
          </div>
        </div>
      </main>

      {/* Footer Copyright */}
      <footer className="relative z-10 py-3 text-center text-[10px] text-stone-400 dark:text-zinc-600">
        © {new Date().getFullYear()} MAD O MEDIA. All rights reserved.
      </footer>
    </div>
  );
}

function PasswordGate({ onDone }: { onDone: () => void }) {
  const { mutate, pending } = useMutation();
  const { isDark } = useTheme();

  return (
    <div className="boot">
      <div className="password-gate">
        <MadOMediaLogo size="md" theme={isDark ? 'dark' : 'light'} />
        <h1 className="mt-4">Make this account yours.</h1>
        <p>Choose a new password before entering your workspace.</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
              await mutate('/auth/password', Object.fromEntries(f));
              onDone();
            } catch {}
          }}
        >
          <Field label="Temporary password">
            <input name="currentPassword" type="password" required autoComplete="current-password" />
          </Field>
          <Field label="New password" hint="Use at least 12 characters.">
            <input name="newPassword" type="password" minLength={12} required autoComplete="new-password" />
          </Field>
          <FormFooter pending={pending} submit="Set my password" />
        </form>
      </div>
    </div>
  );
}

const sessionToastedNoticeIds = new Set<string>();

const getSessionToastedIds = (): Set<string> => {
  if (typeof window === 'undefined') return sessionToastedNoticeIds;
  try {
    const raw = sessionStorage.getItem('mado_toasted_ids');
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) arr.forEach((id: string) => sessionToastedNoticeIds.add(id));
    }
  } catch {}
  return sessionToastedNoticeIds;
};

const recordToastedNoticeId = (id: string) => {
  sessionToastedNoticeIds.add(id);
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem('mado_toasted_ids', JSON.stringify([...sessionToastedNoticeIds].slice(-300)));
    } catch {}
  }
};

function Shell({ children }: { children: React.ReactNode }) {
  const { actor, can, logout, refresh, openForm, epoch } = useApp();
  const path = usePathname();
  const { toggleTheme, isDark } = useTheme();
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('agency_sidebar_collapsed');
      if (saved === 'true') {
        setSidebarCollapsed(true);
      }
    } catch {}
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('agency_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleSidebar]);
  const router = useRouter();
  const [notices, setNotices] = useState<any[]>([]);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isStandalone, setIsStandalone] = useState(true);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  useEffect(() => {
    const checkStandalone = () => {
      const isIOSStandalone =
        typeof window !== 'undefined' && (window.navigator as any).standalone === true;
      const standalone =
        typeof window !== 'undefined' &&
        (window.matchMedia('(display-mode: standalone)').matches ||
          isIOSStandalone ||
          document.referrer.includes('android-app://'));
      setIsStandalone(Boolean(standalone));

      if (typeof document !== 'undefined') {
        const isApple =
          /iPad|iPhone|iPod/.test(navigator.userAgent) ||
          (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        if (isApple && (isIOSStandalone || window.matchMedia('(display-mode: standalone)').matches)) {
          document.documentElement.classList.add('ios-standalone');
        }
      }
    };
    checkStandalone();

    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsStandalone(false);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setIsStandalone(true);
          setDeferredPrompt(null);
        }
      } catch {}
    } else {
      setInstallModalOpen(true);
    }
  };

  const cleanNoticeBody = (body: string = '') => body.replace(/^CNT-\d+\s*·\s*/i, '');

  const fetchNotices = useCallback(async (isPolling = false) => {
    try {
      const data = await api<any[]>('/notifications');
      if (Array.isArray(data)) {
        const toasted = getSessionToastedIds();
        const isFirstLoadOfSession = typeof window !== 'undefined' && !sessionStorage.getItem('mado_session_started');

        if (isFirstLoadOfSession) {
          sessionStorage.setItem('mado_session_started', '1');
          // On fresh login / brand new session: pre-mark all existing notifications so they don't flood the screen
          data.forEach((n: any) => recordToastedNoticeId(n.id));

          // Only toast if there's a fresh unattended notification created in the last 2 hours (max 1 toast)
          const recentCutoff = Date.now() - 2 * 3600000;
          const freshUnread = data.filter((n: any) => !n.readAt && new Date(n.createdAt).getTime() > recentCutoff);
          if (freshUnread.length > 0) {
            const first = freshUnread[0];
            setTimeout(() => {
              toast.info(first.title, {
                description: cleanNoticeBody(first.body),
                duration: 6000,
                action: first.href ? { label: 'Open', onClick: () => router.push(first.href) } : undefined,
              });
              playNotificationTone();
            }, 600);
          }
        } else if (isPolling) {
          // During live polling / realtime: ONLY toast genuinely new, incoming notices
          let hasNew = false;
          for (const n of data) {
            if (!toasted.has(n.id) && !n.readAt) {
              recordToastedNoticeId(n.id);
              hasNew = true;
              toast.info(n.title, {
                description: cleanNoticeBody(n.body),
                duration: 6000,
                action: n.href ? { label: 'Open', onClick: () => router.push(n.href) } : undefined,
              });
            }
          }
          if (hasNew) {
            playNotificationTone();
          }
        }

        // Always ensure all known notification IDs are recorded so they never fire on navigation
        data.forEach((n: any) => toasted.add(n.id));
        setNotices(data);
      }
    } catch {}
  }, [router]);

  useEffect(() => {
    fetchNotices(false);
  }, [fetchNotices, epoch]);

  // Super Admin 3-month attendance archive notification check
  const archiveCheckedRef = useRef(false);
  useEffect(() => {
    if (!actor?.isSuperAdmin || archiveCheckedRef.current) return;
    archiveCheckedRef.current = true;
    api('/attendance/archive-status')
      .then((data: any) => {
        if (data?.hasArchive && data.olderThan90DaysCount > 0) {
          setTimeout(() => {
            toast.warning('3 Months of Attendance Data Stored', {
              description: `${data.olderThan90DaysCount} employee attendance records are older than 3 months. Please download the archive and flush the data.`,
              duration: 10000,
              action: {
                label: 'Download & Flush',
                onClick: () => router.push('/attendance'),
              },
            });
            playNotificationTone();
          }, 1500);
        }
      })
      .catch(() => {});
  }, [actor, router]);

  // Unlock browser audio context on first user interaction so notification tones never get missed
  useEffect(() => {
    const unlock = () => {
      try {
        const audio = new Audio('/mado-notification.mp3?v=3');
        audio.load();
      } catch {}
      window.removeEventListener('click', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
    window.addEventListener('click', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    window.addEventListener('touchstart', unlock, { once: true });
    return () => {
      window.removeEventListener('click', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
  }, []);

  // Seamless live polling every 4 seconds for instant updates without refresh
  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchNotices(true);
      }
    }, 4000);
    const onFocus = () => fetchNotices(true);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchNotices]);

  // Auto-sync Web Push Subscription & Mobile Notifications
  const [showPushBanner, setShowPushBanner] = useState(false);

  useEffect(() => {
    if (!actor || typeof window === 'undefined') return;
    if ('Notification' in window && 'serviceWorker' in navigator) {
      if (Notification.permission === 'granted') {
        import('@/lib/push-notifications').then(({ subscribeToPush }) => {
          subscribeToPush().catch(() => {});
        });
      } else if (Notification.permission === 'default') {
        const timer = setTimeout(() => {
          const dismissed = sessionStorage.getItem('push_banner_dismissed');
          if (!dismissed) setShowPushBanner(true);
        }, 2500);
        return () => clearTimeout(timer);
      }
    }
  }, [actor?.id]);

  const handleEnablePush = async () => {
    try {
      const { subscribeToPush } = await import('@/lib/push-notifications');
      const res = await subscribeToPush();
      if (res.success) {
        toast.success('Mobile push notifications active for your device!');
        setShowPushBanner(false);
      } else {
        toast.error(res.message);
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not enable push notifications.');
    }
  };

  // Pusher realtime notification channel binding
  useEffect(() => {
    if (!actor?.id) return;
    let pusherClient: any = null;
    api('/chat/config')
      .then((cfg) => {
        if (cfg?.enabled && cfg?.key) {
          pusherClient = new Pusher(cfg.key, {
            cluster: cfg.cluster,
            channelAuthorization: {
              endpoint: '/api/chat/authorize',
              transport: 'ajax',
              headers: { 'X-Agency-Request': '1', 'X-CSRF-Token': csrf() },
            },
          });
          const userChan = pusherClient.subscribe('private-user-' + actor.id);
          userChan.bind('notification', () => {
            fetchNotices(true);
            refresh();
          });
        }
      })
      .catch(() => {});
    return () => {
      pusherClient?.disconnect?.();
    };
  }, [actor?.id, fetchNotices, refresh]);

  const { data: contentList } = useResource<any[]>(can('content.view') ? '/content' : null);
  const { data: taskList } = useResource<any[]>(can('task.view') ? '/tasks' : null);
  const unread = notices?.filter((n) => !n.readAt).length || 0;

  // Calculate pending tasks requiring attention from the current actor
  const pendingTasks = useMemo(() => {
    if (!taskList?.length) return 0;
    return taskList.filter((t) => {
      if (['COMPLETED', 'CANCELLED'].includes(t.status)) return false;
      if (t.assigneeId === actor?.id) return true;
      if (can('task.assign') && t.status === 'FOR_REVIEW') return true;
      return false;
    }).length;
  }, [taskList, actor?.id, can]);

  // Calculate pending approvals specifically waiting for the current actor's role
  const pendingApprovals = useMemo(() => {
    if (!contentList?.length) return 0;
    return contentList.filter((c) => {
      const isApprovalState = [
        'INTERNAL_SCRIPT_REVIEW',
        'CLIENT_SCRIPT_REVIEW',
        'INTERNAL_EDIT_REVIEW',
        'INTERNAL_APPROVED',
        'CLIENT_REVIEW',
      ].includes(c.status);
      if (!isApprovalState) return false;

      // Client role check
      if (actor.isClient) {
        return (
          (c.status === 'CLIENT_SCRIPT_REVIEW' || c.status === 'CLIENT_REVIEW') &&
          can('content.approve_client')
        );
      }

      // Client stage reviews are waiting on client, not internal staff
      if (c.status.startsWith('CLIENT')) return false;

      // Super Admin approval stage
      if (c.reviewStage === 'SUPER_ADMIN') {
        return actor.isSuperAdmin;
      }

      // Admin review stage check
      if (c.reviewStage === 'ADMIN') {
        return can('approval.admin');
      }

      // Super Admin has oversight on all internal reviews
      if (actor.isSuperAdmin) return true;

      // Dedicated SMM review stage check
      if (can('content.approve')) {
        const smmId = c.assignees?.smm;
        return can('content.edit_all') || smmId === actor.id || !smmId;
      }

      return false;
    }).length;
  }, [contentList, actor, can]);

  useEffect(() => {
    setMobile(false);
  }, [path]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setSearch((v) => !v);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 60000);
    return () => clearInterval(timer);
  }, [refresh]);

  const title = nav.find((n) => path.startsWith(n.href))?.name || label(path.split('/')[1] || 'Overview');
  const isFullHeightView = path.startsWith('/records') || path.startsWith('/influencer-marketing');

  return (
    <div className={`app ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {/* Mobile backdrop */}
      <button
        className={'sidebar-backdrop ' + (mobile ? 'visible' : '')}
        aria-label="Close navigation"
        onClick={() => setMobile(false)}
      />

      {/* Sleek Sidebar with Colored Icons */}
      <aside className={'sidebar ' + (mobile ? 'open' : '') + (sidebarCollapsed ? ' collapsed' : '')}>
        <div className={`sidebar-brand-row flex items-center ${sidebarCollapsed ? 'justify-center py-4 px-2' : 'justify-between pr-3'}`}>
          <Link
            href="/dashboard"
            onClick={() => setMobile(false)}
            className={`sidebar-brand ${sidebarCollapsed ? 'p-0 flex items-center justify-center' : 'grow'}`}
            title="MAD O MEDIA Agency OS"
          >
            <MadOMediaLogo
              size="sm"
              theme={isDark ? 'dark' : 'light'}
              variant={sidebarCollapsed ? 'icon' : 'full'}
              badgeText="OS"
            />
          </Link>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              title="Collapse sidebar (Ctrl+B)"
              aria-label="Collapse sidebar"
              className="hidden md:flex items-center justify-center h-7 w-7 rounded-lg text-stone-400 hover:text-stone-700 dark:text-zinc-500 dark:hover:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <PanelLeftClose size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobile(false)}
            title="Close navigation"
            aria-label="Close navigation"
            className="md:hidden flex items-center justify-center h-7 w-7 rounded-lg text-stone-400 hover:text-stone-700 dark:text-zinc-500 dark:hover:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="workspace-name">
          <span className="workspace-avatar">M</span>
          <div>
            <strong>Mad O Media</strong>
            <small>{actor.isClient ? 'Client Workspace' : 'Agency Workspace'}</small>
          </div>
          <span className="workspace-dot" />
        </div>

        <nav>
          {['Workspace', 'Studio'].map((group) => (
            <div className="nav-group" key={group}>
              <span className="nav-label">{group}</span>
              {nav
                .filter(
                  (n) =>
                    n.group === group &&
                    can(n.permission) &&
                    (!actor.isClient || !['/clients', '/team', '/tasks', '/publishing', '/activity', '/chat', '/attendance', '/creative-studio'].includes(n.href)) &&
                    (n.href !== '/influencer-marketing' || isInfluencerRole(actor))
                )
                .map((n) => {
                  const isActive = path.startsWith(n.href);
                  const hasApprovals = n.href === '/approvals' && pendingApprovals > 0;
                  const hasTasks = n.href === '/tasks' && pendingTasks > 0;
                  const isHighlighted = (hasApprovals || hasTasks) && !isActive;
                  const badgeCount = n.href === '/approvals' ? pendingApprovals : (n.href === '/tasks' ? pendingTasks : 0);
                  return (
                    <Link
                      key={n.href}
                      href={n.href}
                      onClick={() => setMobile(false)}
                      title={n.href === '/tasks' && !can('task.view_team') ? 'My tasks' : n.name}
                      className={
                        'nav-item group ' +
                        (isActive ? 'active' : '') +
                        (isHighlighted ? ' has-pending-approvals' : '')
                      }
                      style={{
                        backgroundColor: isActive
                          ? `${n.color}15`
                          : isHighlighted
                          ? `${n.color}0f`
                          : undefined,
                        borderLeft: isActive
                          ? `3px solid ${n.color}`
                          : isHighlighted
                          ? `3px solid ${n.color}`
                          : '3px solid transparent',
                      }}
                    >
                      {/* Colored icon container */}
                      <div
                        className="flex h-7 w-7 items-center justify-center rounded-lg transition-transform duration-150 group-hover:scale-105 shrink-0"
                        style={{
                          backgroundColor: `${n.color}18`,
                          color: n.color,
                        }}
                      >
                        <n.icon size={15} style={{ color: n.color }} />
                      </div>
                      <span className="truncate">
                        {n.href === '/tasks' && !can('task.view_team') ? 'My tasks' : n.name}
                      </span>
                      {badgeCount > 0 && (
                        <span
                          className="nav-approval-badge"
                          style={{
                            backgroundColor: `${n.color}22`,
                            color: n.color,
                            border: `1px solid ${n.color}45`,
                          }}
                        >
                          <span className="nav-approval-pulse" style={{ backgroundColor: n.color }} />
                          {badgeCount}
                        </span>
                      )}
                    </Link>
                  );
                })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          {/* Notifications with colored Blue icon */}
          <Link
            href="/notifications"
            onClick={() => setMobile(false)}
            className={'nav-item group ' + (path === '/notifications' ? 'active' : '')}
            style={{
              backgroundColor: path === '/notifications' ? '#3b82f615' : undefined,
              borderLeft: path === '/notifications' ? '3px solid #3b82f6' : '3px solid transparent',
            }}
          >
            <div
              className="flex h-7 w-7 items-center justify-center rounded-lg transition-transform duration-150 group-hover:scale-105 shrink-0"
              style={{ backgroundColor: '#3b82f618', color: '#3b82f6' }}
            >
              <Bell size={15} style={{ color: '#3b82f6' }} />
            </div>
            <span>Notifications</span>
            {unread > 0 && <span className="nav-count">{unread}</span>}
          </Link>

          {/* Settings with colored Slate icon */}
          {can('settings.manage') && (
            <Link
              href="/settings"
              className={'nav-item group ' + (path === '/settings' ? 'active' : '')}
              style={{
                backgroundColor: path === '/settings' ? '#64748b15' : undefined,
                borderLeft: path === '/settings' ? '3px solid #64748b' : '3px solid transparent',
              }}
            >
              <div
                className="flex h-7 w-7 items-center justify-center rounded-lg transition-transform duration-150 group-hover:scale-105 shrink-0"
                style={{ backgroundColor: '#64748b18', color: '#64748b' }}
              >
                <Settings size={15} style={{ color: '#64748b' }} />
              </div>
              <span>Settings</span>
            </Link>
          )}

          {/* Install App Option in Sidebar */}
          {!isStandalone && (
            <button
              type="button"
              onClick={() => {
                setMobile(false);
                handleInstallClick();
              }}
              className="nav-item group w-full text-left cursor-pointer transition-colors"
              style={{ borderLeft: '3px solid transparent' }}
            >
              <div
                className="flex h-7 w-7 items-center justify-center rounded-lg transition-transform duration-150 group-hover:scale-105 shrink-0"
                style={{ backgroundColor: '#ec489918', color: '#ec4899' }}
              >
                <Smartphone size={15} style={{ color: '#ec4899' }} />
              </div>
              <span className="font-semibold text-pink-600 dark:text-pink-400">Install App</span>
              <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-pink-500/15 text-pink-600 dark:text-pink-400">
                PWA
              </span>
            </button>
          )}

          <div className="sidebar-divider" />

          {sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              title="Expand sidebar (Ctrl+B)"
              aria-label="Expand sidebar"
              className="hidden md:flex items-center justify-center w-full h-8 mb-2 rounded-lg text-stone-400 hover:text-stone-700 dark:text-zinc-500 dark:hover:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <PanelLeftOpen size={16} />
            </button>
          )}

          {/* User Profile */}
          <Menu.Root>
            <Menu.Trigger asChild>
              <button className="profile" title={`${actor.name} (${actor.roleName})`}>
                <Avatar name={actor.name} color={actor.avatarColor || '#0284c7'} src={actor.avatarUrl} />
                <span>
                  <strong>{actor.name}</strong>
                  <small>{[...new Set((actor.roleName || '').split(',').map((s: string) => s.trim()).filter(Boolean))].join(', ')}</small>
                </span>
                <ChevronDown size={14} className="text-stone-400 dark:text-zinc-500" />
              </button>
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Content className="dropdown-menu" side="top" align="start">
                <Menu.Label className="px-2 py-1 text-[11px] font-semibold text-stone-500 dark:text-zinc-400">
                  {actor.email}
                </Menu.Label>
                <Menu.Item onSelect={() => openForm('profile')}>
                  <UserIcon size={15} /> Edit profile / photo
                </Menu.Item>
                <Menu.Item onSelect={() => logout()}>
                  <LogOut size={15} /> Sign out
                </Menu.Item>
              </Menu.Content>
            </Menu.Portal>
          </Menu.Root>
        </div>
      </aside>

      {/* Main Shell */}
      <div className={`main-shell ${isFullHeightView ? 'main-shell-full' : ''}`}>
        <header className="topbar">
          <div className="breadcrumbs flex items-center">
            <button
              className="icon-button mobile-toggle"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <MenuIcon size={20} />
            </button>
            <button
              type="button"
              className="hidden md:flex icon-button mr-1.5 text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors cursor-pointer"
              aria-label={sidebarCollapsed ? 'Open sidebar (Ctrl+B)' : 'Close sidebar (Ctrl+B)'}
              title={sidebarCollapsed ? 'Open sidebar (Ctrl+B)' : 'Close sidebar (Ctrl+B)'}
              onClick={toggleSidebar}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeft size={18} />}
            </button>
            <span className="breadcrumb-home text-xs text-stone-400 dark:text-zinc-500">Workspace</span>
            <ChevronRight size={13} className="text-stone-300 dark:text-zinc-700" />
            <strong>{title}</strong>
          </div>

          <div className="topbar-right">
            {/* Quick Search trigger */}
            <button className="search-trigger" onClick={() => setSearch(true)}>
              <Search size={15} />
              <span>Search anything…</span>
              <kbd>⌘ K</kbd>
            </button>

            {/* Theme Toggle Button (Light / Dark) */}
            <button
              id="theme-toggle"
              onClick={toggleTheme}
              type="button"
              title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
              className={`flex items-center justify-center rounded-full w-[30px] h-[30px] sm:w-auto sm:h-auto sm:px-2.5 sm:py-1 sm:gap-1.5 text-xs font-semibold transition-all duration-200 shrink-0 ${
                isDark
                  ? 'border border-zinc-700/80 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                  : 'border border-stone-200/80 bg-stone-50/80 text-stone-700 hover:bg-stone-100'
              }`}
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span className="hidden sm:inline text-[11px]">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                  <span className="hidden sm:inline text-[11px]">Dark</span>
                </>
              )}
            </button>

            <span className="header-divider" />

            {!actor.isClient && (
              <Link href="/chat" className="icon-button" aria-label="Open messages">
                <MessageSquare size={17} />
              </Link>
            )}

            <Link
              href="/notifications"
              className="icon-button notification-bell"
              aria-label={unread + ' unread notifications'}
            >
              <Bell size={17} />
              {unread > 0 && <i />}
            </Link>

            <Avatar name={actor.name} color={actor.avatarColor || '#0284c7'} size="small" src={actor.avatarUrl} />
          </div>
        </header>

        <main className={`main-content ${isFullHeightView ? 'main-content-full' : ''}`}>{children}</main>

        {!isFullHeightView && (
          <footer className="app-footer">
            <span>Connected Operating System for Creative Digital Agencies.</span>
            <span>
              <i /> MAD O MEDIA · Agency OS
            </span>
          </footer>
        )}
      </div>

      <SearchModal open={search} onClose={() => setSearch(false)} />
      {showPushBanner && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm p-4 rounded-xl shadow-2xl border border-pink-500/30 bg-stone-900/95 text-stone-100 backdrop-blur-md flex flex-col gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-pink-400 font-semibold text-sm">
              <Bell size={16} />
              <span>Mobile Notifications</span>
            </div>
            <button
              type="button"
              onClick={() => {
                sessionStorage.setItem('push_banner_dismissed', '1');
                setShowPushBanner(false);
              }}
              className="text-stone-400 hover:text-stone-200 p-1"
              aria-label="Dismiss"
            >
              <X size={14} />
            </button>
          </div>
          <p className="text-xs text-stone-300 leading-relaxed">
            Get instant alerts on your notification bar (iOS & Android) for every activity, comment, task, and script review.
          </p>
          <div className="flex items-center gap-2 justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                sessionStorage.setItem('push_banner_dismissed', '1');
                setShowPushBanner(false);
              }}
            >
              Later
            </Button>
            <Button
              size="sm"
              className="bg-pink-600 hover:bg-pink-500 text-white"
              onClick={handleEnablePush}
            >
              Enable Notifications
            </Button>
          </div>
        </div>
      )}
      <InstallAppModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />
    </div>
  );
}

function SearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const { data, loading } = useResource<any[]>(
    open && q.length >= 2 ? '/search?q=' + encodeURIComponent(q) : null
  );

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Find your flow"
      description="Search clients, content, tasks, and people."
    >
      <div className="search-field">
        <Search size={18} />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Try a client name or CNT-0012…"
        />
      </div>
      <div className="search-results">
        {q.length < 2 ? (
          <p>Type at least two characters to start searching.</p>
        ) : loading ? (
          <Loading />
        ) : !data?.length ? (
          <p>No results. Try another name or content ID.</p>
        ) : (
          data.map((r: any) => (
            <Link key={r.type + r.id} href={r.href} onClick={onClose}>
              <span>
                <small>{r.type}</small>
                <strong>{r.title}</strong>
              </span>
              <ArrowRight size={16} />
            </Link>
          ))
        )}
      </div>
    </Modal>
  );
}

function InstallAppModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [platform, setPlatform] = useState<'ios' | 'android'>('ios');

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      const isApple =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      setPlatform(isApple ? 'ios' : 'android');
    }
  }, [open]);

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Install Mad O Media App"
      description="Add Mad O Media to your home screen for full-screen mode, faster speeds, and instant notifications."
    >
      <div className="flex flex-col gap-4 py-2">
        {/* App Preview Card */}
        <div className="flex items-center gap-3.5 p-3.5 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-900/60">
          <div className="w-12 h-12 rounded-xl overflow-hidden shadow-sm shrink-0 bg-zinc-950 flex items-center justify-center border border-zinc-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon-192.png" alt="Mad O Media" className="w-10 h-10 object-contain" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-bold text-stone-900 dark:text-zinc-100 truncate">Mad O Media</h4>
            <p className="text-xs text-stone-500 dark:text-zinc-400">Agency Operating System</p>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-pink-500/10 text-pink-600 dark:text-pink-400 border border-pink-500/20 shrink-0">
            PWA App
          </span>
        </div>

        {/* Platform Switcher */}
        <div className="grid grid-cols-2 p-1 rounded-lg bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setPlatform('ios')}
            className={`py-1.5 rounded-md transition-all ${
              platform === 'ios'
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
            }`}
          >
            iOS (iPhone / iPad)
          </button>
          <button
            type="button"
            onClick={() => setPlatform('android')}
            className={`py-1.5 rounded-md transition-all ${
              platform === 'android'
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
            }`}
          >
            Android / Desktop
          </button>
        </div>

        {/* Steps */}
        {platform === 'ios' ? (
          <div className="space-y-2.5 text-xs text-stone-700 dark:text-zinc-300">
            <div className="flex items-start gap-3 p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-900/50 border border-stone-200/60 dark:border-zinc-800/60">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pink-500 text-[11px] font-bold text-white">
                1
              </span>
              <div>
                <p className="font-semibold text-stone-900 dark:text-zinc-100">Open in Safari</p>
                <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                  Ensure you are opening this page directly in Apple Safari.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-900/50 border border-stone-200/60 dark:border-zinc-800/60">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pink-500 text-[11px] font-bold text-white">
                2
              </span>
              <div>
                <p className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-1.5">
                  Tap the Share button <Share size={13} className="text-blue-500 inline shrink-0" />
                </p>
                <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                  Found in Safari’s bottom navigation bar (or top toolbar on iPad).
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-900/50 border border-stone-200/60 dark:border-zinc-800/60">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pink-500 text-[11px] font-bold text-white">
                3
              </span>
              <div>
                <p className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-1.5">
                  Select &quot;Add to Home Screen&quot; <PlusSquare size={13} className="text-blue-500 inline shrink-0" />
                </p>
                <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                  Scroll down the share sheet and tap &quot;Add to Home Screen&quot;, then tap &quot;Add&quot; at the top right.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 text-xs text-stone-700 dark:text-zinc-300">
            <div className="flex items-start gap-3 p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-900/50 border border-stone-200/60 dark:border-zinc-800/60">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pink-500 text-[11px] font-bold text-white">
                1
              </span>
              <div>
                <p className="font-semibold text-stone-900 dark:text-zinc-100">Open Browser Menu</p>
                <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                  In Chrome, Edge, or Samsung Internet, tap the three dots (<strong className="text-stone-700 dark:text-zinc-300">⋮</strong>) menu.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-900/50 border border-stone-200/60 dark:border-zinc-800/60">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pink-500 text-[11px] font-bold text-white">
                2
              </span>
              <div>
                <p className="font-semibold text-stone-900 dark:text-zinc-100">Tap &quot;Install App&quot; or &quot;Add to Home screen&quot;</p>
                <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                  Confirm the installation prompt to add Mad O Media directly onto your device app launcher.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <Button variant="default" size="sm" onClick={onClose} className="w-full sm:w-auto">
            Got it
          </Button>
        </div>
      </div>
    </Modal>
  );
}

