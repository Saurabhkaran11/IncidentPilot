import { AnimatePresence, motion } from 'motion/react';
import {
  Bot,
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronRight,
  Gauge,
  History,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Settings as SettingsIcon,
  ShieldCheck,
  Siren,
  Sun,
  Workflow,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';

import { hasOperatorToken, setOperatorToken } from '../api';
import { useAuth } from '../auth';
import type { Account } from '../auth';
import { popoverVariants, spring } from '../motion';
import { onRouteChange, paths } from '../router';
import type { Route } from '../router';
import type { Capabilities, IncidentListItem } from '../types';
import { CommandPalette } from './CommandPalette';
import { EnvironmentControl } from './EnvironmentDrawer';
import { Wordmark } from './Wordmark';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0][0], parts[parts.length - 1][0]] : [parts[0]?.[0] ?? '?'];
  return letters.join('').toUpperCase();
}

/**
 * Live mode needs the 30-minute operator token the API prints at startup.
 * It is held in memory for this tab only -- never stored, never in a URL.
 */
export function TokenControl({ onChange }: { onChange?: () => void } = {}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [set, setSet] = useState(hasOperatorToken);

  return open ? (
    <form
      className="token-form"
      onSubmit={(event) => {
        event.preventDefault();
        setOperatorToken(value);
        setSet(Boolean(value.trim()));
        setValue('');
        setOpen(false);
        onChange?.();
      }}
    >
      <label htmlFor="operator-token" className="visually-hidden">
        Operator bearer token
      </label>
      <input
        id="operator-token"
        type="password"
        autoComplete="off"
        autoFocus
        placeholder="Operator token"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <button type="submit" className="button small primary">
        Use token
      </button>
      <button type="button" className="button small" onClick={() => setOpen(false)}>
        Cancel
      </button>
    </form>
  ) : (
    <button
      type="button"
      className="button small"
      onClick={() => setOpen(true)}
      title="Kept in memory for this tab only. Never stored, never in a URL."
    >
      {set ? 'Operator token set' : 'Set operator token'}
    </button>
  );
}

function AccountMenu({ account, onSignOut }: { account: Account; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    // Tabbing out of the menu closes it, the same as clicking away.
    const onFocusIn = (event: FocusEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [open]);

  return (
    <div className="account" ref={root}>
      <button
        type="button"
        ref={trigger}
        className="account-trigger"
        // The visible name is hidden on narrow screens, so the button always
        // carries its own label.
        aria-label={`Account menu for ${account.name}`}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="avatar" aria-hidden="true">
          {initials(account.name)}
        </span>
        <span className="account-text">
          <span className="account-name">{account.name}</span>
          <span className="account-workspace">{account.workspace}</span>
        </span>
        <ChevronDown size={14} aria-hidden="true" className={open ? 'chevron open' : 'chevron'} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            className="account-menu"
            variants={popoverVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <div className="account-summary">
              <p className="account-summary-name">{account.name}</p>
              <p>{account.email}</p>
            </div>
            <div className="account-role">
              <p className="account-menu-label">Role</p>
              <p className="role-line">
                <ShieldCheck size={15} aria-hidden="true" />
                Operator
              </p>
              <p className="account-menu-note">Starts runs, approves and rejects plans. Every account has this role for now.</p>
            </div>
            <div className="account-workspaces">
              <p className="account-menu-label">Workspace</p>
              <p className="account-workspace-current">
                <span className="workspace-mark" aria-hidden="true">
                  {account.workspace.trim().charAt(0).toUpperCase() || 'W'}
                </span>
                {account.workspace}
                <Check size={15} aria-label="Current workspace" />
              </p>
              <p className="account-menu-note">Each account has one workspace for now.</p>
            </div>
            <a className="account-menu-item" href={paths.settings}>
              <SettingsIcon size={15} aria-hidden="true" />
              Settings
            </a>
            <button type="button" className="account-menu-item" onClick={onSignOut}>
              <LogOut size={15} aria-hidden="true" />
              Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

type NavItem = { label: string; href: string; route: Route['name']; icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }> };

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Workspace',
    items: [
      { label: 'Overview', href: paths.overview, route: 'overview', icon: LayoutDashboard },
      { label: 'Incidents', href: paths.incidents, route: 'incidents', icon: Siren },
      { label: 'Pipelines', href: paths.pipelines, route: 'pipelines', icon: Workflow },
      { label: 'AI agents', href: paths.agents, route: 'agents', icon: Bot },
      { label: 'Playbooks', href: paths.playbooks, route: 'playbooks', icon: BookOpenCheck },
      { label: 'Integrations', href: paths.integrations, route: 'integrations', icon: Plug },
    ],
  },
  {
    label: 'Analytics',
    items: [
      { label: 'Performance', href: paths.performance, route: 'performance', icon: Gauge },
      { label: 'Execution history', href: paths.history, route: 'history', icon: History },
    ],
  },
  {
    label: 'Administration',
    items: [{ label: 'Settings', href: paths.settings, route: 'settings', icon: SettingsIcon }],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((group) => group.items.map((item) => ({ ...item, group: group.label })));

function Breadcrumbs({ route }: { route: Route }) {
  if (route.name === 'inspector') {
    return (
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <ol>
          <li>Workspace</li>
          <li>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">Collage inspector</span>
          </li>
        </ol>
      </nav>
    );
  }
  // A receipt belongs to an incident, so it sits under Incidents.
  const item = ALL_ITEMS.find((entry) => entry.route === (route.name === 'receipt' ? 'incidents' : route.name));
  if (!item) return null;
  if (route.name === 'receipt') {
    return (
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <ol>
          <li>{item.group}</li>
          <li>
            <ChevronRight size={14} aria-hidden="true" />
            <a href={item.href}>{item.label}</a>
          </li>
          <li>
            <ChevronRight size={14} aria-hidden="true" />
            <a href={paths.incident(route.incidentId)}>
              <code>{route.incidentId}</code>
            </a>
          </li>
          <li>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">Receipt</span>
          </li>
        </ol>
      </nav>
    );
  }
  const detail = (route.name === 'incidents' || route.name === 'pipelines') && route.incidentId ? route.incidentId : null;
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        <li>{item.group}</li>
        <li>
          <ChevronRight size={14} aria-hidden="true" />
          {detail ? <a href={item.href}>{item.label}</a> : <span aria-current="page">{item.label}</span>}
        </li>
        {detail && (
          <li>
            <ChevronRight size={14} aria-hidden="true" />
            <code aria-current="page">{detail}</code>
          </li>
        )}
      </ol>
    </nav>
  );
}

type Theme = 'dark' | 'light';
const THEME_KEY = 'incidentpilot.theme';
const SIDEBAR_KEY = 'incidentpilot.sidebar';

/**
 * A theme someone picked is kept. Until then the app follows the system:
 * Obsidian (dark) on a dark desktop, Porcelain (light) otherwise.
 */
function readTheme(): Theme {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** The adaptive glass toggle: two pressed-state buttons, one per look. */
function GlassToggle({ theme, onChange }: { theme: Theme; onChange: (theme: Theme) => void }) {
  return (
    <div className="glass-toggle" role="group" aria-label="Glass theme">
      <button type="button" aria-pressed={theme === 'light'} onClick={() => onChange('light')} title="Porcelain glass (light)">
        <Sun size={15} aria-hidden="true" />
        <span className="glass-toggle-text">Porcelain</span>
      </button>
      <button type="button" aria-pressed={theme === 'dark'} onClick={() => onChange('dark')} title="Obsidian glass (dark)">
        <Moon size={15} aria-hidden="true" />
        <span className="glass-toggle-text">Obsidian</span>
      </button>
    </div>
  );
}

interface Props {
  route: Route;
  capabilities: Capabilities | null;
  /** Shown as a count beside "Incidents" when something waits for a decision. */
  awaitingCount: number;
  /** True while the deployment mode is still being fetched. */
  checking: boolean;
  /** For the search palette. */
  incidents: IncidentListItem[];
  children: ReactNode;
}

export function AppShell({ route, capabilities, awaitingCount, checking, incidents, children }: Props) {
  const { account, signOut } = useAuth();
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === 'collapsed');
  // The off-canvas menu on narrow screens.
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? 'collapsed' : 'open');
  }, [collapsed]);

  // Navigating closes the phone menu.
  const wasOpen = useRef(false);
  // The new screen takes focus itself then, so the menu button must not.
  const closedByNavigation = useRef(false);
  useEffect(() => {
    return onRouteChange(() => {
      if (wasOpen.current) closedByNavigation.current = true;
      setDrawerOpen(false);
    });
  }, []);

  // "[" collapses or expands the sidebar, unless someone is typing.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '[' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      setCollapsed((value) => !value);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Move focus into the phone menu when it opens, and back when it closes.
  useEffect(() => {
    if (drawerOpen) {
      document.querySelector<HTMLElement>('.sidebar-close')?.focus();
    } else if (wasOpen.current && !closedByNavigation.current) {
      document.querySelector<HTMLElement>('.menu-button')?.focus({ preventScroll: true });
    }
    closedByNavigation.current = false;
    wasOpen.current = drawerOpen;
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  if (!account) return null;

  return (
    <div className="app" data-theme={theme} data-sidebar={collapsed ? 'collapsed' : 'open'} data-drawer={drawerOpen ? 'open' : 'closed'}>
      {/* A button, not a link, so using it never changes the address. */}
      <button type="button" className="skip-link" onClick={() => document.getElementById('content')?.focus()}>
        Skip to content
      </button>

      <aside className="sidebar" id="sidebar">
        <div className="sidebar-head">
          <Wordmark href={paths.overview} />
          <button
            type="button"
            className="icon-button sidebar-close"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <nav className="app-nav" aria-label="Main">
          {NAV_GROUPS.map((group) => (
            <div className="nav-group" key={group.label}>
              <h2 className="nav-group-label">{group.label}</h2>
              <ul>
                {group.items.map((item) => {
                  const current = route.name === item.route || (item.route === 'incidents' && route.name === 'receipt');
                  const Icon = item.icon;
                  return (
                    <li key={item.route}>
                      <a href={item.href} aria-current={current ? 'page' : undefined} title={collapsed ? item.label : undefined}>
                        {current && <motion.span className="app-nav-marker" layoutId="app-nav-marker" transition={spring} />}
                        <Icon size={17} aria-hidden={true} />
                        <span className="nav-label">{item.label}</span>
                        {item.route === 'incidents' && awaitingCount > 0 && (
                          <span className="nav-count">
                            {awaitingCount}
                            <span className="visually-hidden"> awaiting approval</span>
                          </span>
                        )}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <button
          type="button"
          className="sidebar-collapse"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-keyshortcuts="["
        >
          {collapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
          <span className="nav-label">Collapse</span>
          <kbd className="nav-label">[</kbd>
        </button>
      </aside>
      <button
        type="button"
        className="sidebar-scrim"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => setDrawerOpen(false)}
      />

      <div className="app-main">
        <header className="masthead">
          <button
            type="button"
            className="icon-button menu-button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            aria-controls="sidebar"
          >
            <Menu size={18} aria-hidden="true" />
          </button>
          <Breadcrumbs route={route} />
          <div className="masthead-spacer" />
          <CommandPalette incidents={incidents} />
          <EnvironmentControl capabilities={capabilities} checking={checking} />
          {capabilities?.mode === 'aws_live' && <TokenControl />}
          <a
            href={paths.inspector}
            className="icon-button inspector-link"
            aria-label="Collage inspector: all nine modules at a glance"
            aria-current={route.name === 'inspector' ? 'page' : undefined}
            title="Collage inspector"
          >
            <LayoutGrid size={17} aria-hidden="true" />
          </a>
          <GlassToggle theme={theme} onChange={setTheme} />
          <AccountMenu account={account} onSignOut={signOut} />
        </header>

        {children}
      </div>
    </div>
  );
}
