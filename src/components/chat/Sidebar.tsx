import {
  LogOut,
  MessageSquare,
  PanelLeftClose,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type {
  MockUserProfile,
  StoredConversation,
} from '../../services/mockAuth';

interface SidebarProps {
  user: MockUserProfile;
  conversations: StoredConversation[];
  activeConversationId: string | null;
  isOpenMobile: boolean;
  isCollapsedDesktop: boolean;
  isBusy: boolean;
  onCloseMobile: () => void;
  onCollapseDesktop: () => void;
  onNewChat: () => void;
  onSelectConversation: (conversationId: string) => void;
  onDeleteConversation: (conversationId: string) => void;
  onOpenSettings: () => void;
  onOpenAccount: () => void;
  onLogout: () => void;
}

function formatShortDateOrTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'CG'
  );
}

export function Sidebar({
  user,
  conversations,
  activeConversationId,
  isOpenMobile,
  isCollapsedDesktop,
  isBusy,
  onCloseMobile,
  onCollapseDesktop,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onOpenSettings,
  onOpenAccount,
  onLogout,
}: SidebarProps) {
  const content = (
    <div className="flex h-full flex-col bg-[var(--color-sidebar)] text-[var(--color-ink)]">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
        <span className="font-display text-base font-bold tracking-tight whitespace-nowrap text-[var(--color-ink)]">
          CampusGenie
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onCollapseDesktop}
            aria-label="Collapse sidebar"
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)] lg:flex"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)] lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 1. New Chat */}
      <div className="shrink-0 px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          disabled={isBusy}
          className="flex min-h-[40px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>New Chat</span>
        </button>
      </div>

      {/* 2. Recent Chats */}
      <div className="flex min-h-0 flex-1 flex-col px-3 pt-1">
        <div className="flex items-center justify-between px-1.5 pb-1.5">
          <h2 className="text-xs font-medium text-[var(--color-ink-subtle)]">
            Recent Chats
          </h2>
          {conversations.length > 0 && (
            <span className="font-mono text-[11px] tabular-nums text-[var(--color-ink-subtle)]">
              {conversations.length}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto pb-3">
          {conversations.length === 0 ? (
            <p className="px-1.5 py-3 text-xs leading-relaxed text-[var(--color-ink-subtle)]">
              Your conversations are saved here automatically.
            </p>
          ) : (
            <ul className="space-y-1">
              {conversations.map((conv) => {
                const isActive = conv.conversationId === activeConversationId;
                return (
                  <li key={conv.conversationId} className="group relative">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.conversationId);
                        onCloseMobile();
                      }}
                      aria-current={isActive ? 'true' : undefined}
                      className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl py-2 pl-2.5 pr-9 text-left transition-colors ${
                        isActive
                          ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                          : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      <MessageSquare
                        className="h-3.5 w-3.5 shrink-0 opacity-70"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium">
                          {conv.title}
                        </span>
                        <span className="block text-[11px] tabular-nums text-[var(--color-ink-subtle)]">
                          {conv.messages.length}{' '}
                          {conv.messages.length === 1 ? 'message' : 'messages'}
                          {conv.updatedAt
                            ? ` · ${formatShortDateOrTime(conv.updatedAt)}`
                            : ''}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteConversation(conv.conversationId)}
                      disabled={isBusy}
                      aria-label={`Delete chat ${conv.title}`}
                      className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--color-ink-subtle)] transition-colors hover:bg-[var(--color-danger-bg)] hover:text-[var(--color-danger-text)] disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* 3. Settings */}
      <div className="shrink-0 border-t border-[var(--color-hairline)] px-3 py-2">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="flex min-h-[40px] w-full items-center gap-2.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-sm font-medium text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]"
        >
          <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Settings</span>
        </button>
      </div>

      {/* 4. User Account */}
      <div className="shrink-0 border-t border-[var(--color-hairline)] p-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onOpenAccount();
              onCloseMobile();
            }}
            aria-label="Open user account"
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-[var(--color-hover)]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent-soft)] font-display text-xs font-bold text-[var(--color-accent)]">
              {getInitials(user.fullName)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-[var(--color-ink)]">
                {user.fullName}
              </span>
              <span className="block truncate text-[11px] text-[var(--color-ink-subtle)]">
                {user.email}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            disabled={isBusy}
            aria-label="Log out"
            title="Log out"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-danger-bg)] hover:text-[var(--color-danger-text)] disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {!isCollapsedDesktop && (
        <aside
          aria-label="Chat navigation"
          className="hidden h-full w-[272px] shrink-0 border-r border-[var(--color-hairline)] transition-[width] duration-200 lg:block"
        >
          {content}
        </aside>
      )}

      {isOpenMobile && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Chat menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] border-r border-[var(--color-hairline)] shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
