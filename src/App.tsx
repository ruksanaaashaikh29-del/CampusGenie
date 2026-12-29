import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  ImageUp,
  Menu,
  MessageCircle,
  PanelLeftOpen,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { AccountModal } from './components/auth/AccountModal';
import { AuthModal } from './components/auth/AuthModal';
import { ChatComposer } from './components/chat/ChatComposer';
import { ChatMessageList } from './components/chat/ChatMessageList';
import { HelpPrivacyModal } from './components/chat/HelpPrivacyModal';
import { Sidebar } from './components/chat/Sidebar';
import { VoiceInputModal } from './components/chat/VoiceInputModal';
import { WelcomeView } from './components/chat/WelcomeView';
import { EventsView } from './components/events/EventsView';
import { LandingPage } from './components/landing/LandingPage';
import { NoticeReaderView } from './components/notice/NoticeReaderView';
import { StudyPlannerView } from './components/planner/StudyPlannerView';
import { SettingsModal } from './components/settings/SettingsModal';
import {
  ApiClientError,
  createDemoSession,
  deleteConversation,
  endDemoSession,
  fetchHealthStatus,
  sendChatMessage,
} from './services/apiClient';
import {
  DEFAULT_USER_PREFERENCES,
  deriveConversationTitle,
  mockAuthService,
  type MockAuthSession,
  type StoredConversation,
  type UserPreferences,
} from './services/mockAuth';
import type {
  ClientHealthResponse,
  DemoDepartment,
  DepartmentFilterOption,
  SessionFeedbackVote,
  SessionPublicInfo,
  SupportedLanguage,
  UiChatMessage,
  WorkspaceView,
} from './types/api';

type HealthState =
  | { status: 'loading' }
  | { status: 'ready'; data: ClientHealthResponse }
  | { status: 'error'; message: string };

interface ActiveBackendSession {
  token: string;
  info: SessionPublicInfo;
}

interface ChatErrorState {
  message: string;
  isAuthExpired: boolean;
  retryPrompt?: string;
}

interface SendContext {
  token: string;
  userId: string;
  departmentFilter: DepartmentFilterOption;
  language: SupportedLanguage;
  localConversationId: string | null;
  priorMessages: UiChatMessage[];
}

const VIEW_TABS: Array<{
  id: WorkspaceView;
  label: string;
  Icon: typeof MessageCircle;
}> = [
  { id: 'chat', label: 'Chat', Icon: MessageCircle },
  { id: 'events', label: 'Events', Icon: CalendarDays },
  { id: 'planner', label: 'Study Planner', Icon: CalendarRange },
  { id: 'notice', label: 'Notice Reader', Icon: ImageUp },
];

function formatFriendlyError(error: unknown): {
  message: string;
  isAuthExpired: boolean;
  retryable: boolean;
} {
  if (error instanceof ApiClientError) {
    if (error.statusCode === 401) {
      return {
        message:
          'Your background demo session expired. Reconnect to keep chatting.',
        isAuthExpired: true,
        retryable: false,
      };
    }
    if (error.statusCode === 429) {
      return {
        message:
          'Too many requests were sent in a short time. Please wait a moment and try again.',
        isAuthExpired: false,
        retryable: true,
      };
    }
    if (error.code === 'AI_NOT_CONFIGURED' || error.statusCode === 503) {
      return {
        message:
          'The assistant service is currently unavailable or not configured on the server.',
        isAuthExpired: false,
        retryable: true,
      };
    }
    return {
      message: error.message || 'Unable to process your request.',
      isAuthExpired: false,
      retryable: error.statusCode >= 500 || error.statusCode === 0,
    };
  }
  return {
    message:
      'Something went wrong while contacting the server. Please try again.',
    isAuthExpired: false,
    retryable: true,
  };
}

export default function App() {
  const [health, setHealth] = useState<HealthState>({ status: 'loading' });

  // Mock authentication & persisted per-user state (development/demo only)
  const [mockSession, setMockSession] = useState<MockAuthSession | null>(() =>
    mockAuthService.getCurrentSession(),
  );
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    const existing = mockAuthService.getCurrentSession();
    return existing
      ? mockAuthService.getPreferences(existing.user.userId)
      : DEFAULT_USER_PREFERENCES;
  });
  const [savedConversations, setSavedConversations] = useState<
    StoredConversation[]
  >(() => {
    const existing = mockAuthService.getCurrentSession();
    return existing
      ? mockAuthService.listConversations(existing.user.userId)
      : [];
  });

  // Ephemeral backend API session token (kept strictly in memory)
  const [backendSession, setBackendSession] =
    useState<ActiveBackendSession | null>(null);
  const [isConnectingBackend, setIsConnectingBackend] = useState(false);

  // Pre-auth landing & modal state
  const [draftLandingMessage, setDraftLandingMessage] = useState('');
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>(
    'signup',
  );
  const [authExternalError, setAuthExternalError] = useState<string | null>(
    null,
  );

  // Workspace state
  const [activeView, setActiveView] = useState<WorkspaceView>('chat');
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [messages, setMessages] = useState<UiChatMessage[]>([]);
  const [composerValue, setComposerValue] = useState('');
  const [departmentFilter, setDepartmentFilter] =
    useState<DepartmentFilterOption>(() => {
      const existing = mockAuthService.getCurrentSession();
      return existing
        ? mockAuthService.getPreferences(existing.user.userId)
            .defaultDepartmentFilter
        : 'All';
    });
  const [language, setLanguage] = useState<SupportedLanguage>(() => {
    const existing = mockAuthService.getCurrentSession();
    return existing
      ? mockAuthService.getPreferences(existing.user.userId).defaultLanguage
      : 'en';
  });
  const [feedbackVotes, setFeedbackVotes] = useState<
    Record<string, SessionFeedbackVote | undefined>
  >({});

  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<ChatErrorState | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);

  const activeAbortRef = useRef<AbortController | null>(null);
  const backendConvIdMapRef = useRef<Map<string, string>>(new Map());
  const backendSessionPromiseRef =
    useRef<Promise<ActiveBackendSession | null> | null>(null);

  // Sync Tailwind dark mode class: Landing stays clean Light Mode pre-auth.
  useEffect(() => {
    const enableDark = Boolean(mockSession && preferences.theme === 'dark');
    document.documentElement.classList.toggle('dark', enableDark);
  }, [mockSession, preferences.theme]);

  const checkHealth = useCallback(async () => {
    setHealth({ status: 'loading' });
    try {
      const data = await fetchHealthStatus();
      setHealth({ status: 'ready', data });
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to reach the CampusGenie API.';
      setHealth({ status: 'error', message });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchHealthStatus(controller.signal)
      .then((data) => setHealth({ status: 'ready', data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          error instanceof Error
            ? error.message
            : 'Unable to reach the CampusGenie API.';
        setHealth({ status: 'error', message });
      });

    return () => {
      controller.abort();
      activeAbortRef.current?.abort();
    };
  }, []);

  const ensureBackendSession = useCallback(
    async (
      sessionToBridge: MockAuthSession,
    ): Promise<ActiveBackendSession | null> => {
      if (backendSessionPromiseRef.current) {
        return backendSessionPromiseRef.current;
      }

      setIsConnectingBackend(true);
      const promise = createDemoSession({
        displayName: sessionToBridge.user.fullName,
        department: sessionToBridge.user.department,
        role: sessionToBridge.user.role,
      })
        .then((res) => {
          const next: ActiveBackendSession = {
            token: res.sessionToken,
            info: res.session,
          };
          setBackendSession(next);
          backendConvIdMapRef.current.clear();
          return next;
        })
        .catch(() => null)
        .finally(() => {
          backendSessionPromiseRef.current = null;
          setIsConnectingBackend(false);
        });

      backendSessionPromiseRef.current = promise;
      return promise;
    },
    [],
  );

  // Silently mint a fresh ephemeral backend token for returning authenticated users.
  useEffect(() => {
    if (mockSession && !backendSession && !backendSessionPromiseRef.current) {
      void ensureBackendSession(mockSession);
    }
  }, [mockSession, backendSession, ensureBackendSession]);

  const executeSendTurn = useCallback(
    async (rawText: string, ctx: SendContext) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      activeAbortRef.current?.abort();
      const controller = new AbortController();
      activeAbortRef.current = controller;

      setActiveView('chat');
      const nowIso = new Date().toISOString();
      const optimisticId = `local-user-${Date.now()}`;
      const userMessage: UiChatMessage = {
        id: optimisticId,
        role: 'user',
        content: trimmed,
        timestamp: nowIso,
        citations: [],
        removedFabricatedCitations: [],
        hasPendingConfirmation: false,
        pendingItems: [],
      };

      const nextWithUser = [...ctx.priorMessages, userMessage];
      setMessages(nextWithUser);
      setComposerValue('');
      setChatError(null);
      setIsSending(true);

      const liveBackendConvId = ctx.localConversationId
        ? backendConvIdMapRef.current.get(ctx.localConversationId)
        : undefined;

      try {
        const response = await sendChatMessage(
          ctx.token,
          {
            message: trimmed,
            ...(liveBackendConvId ? { conversationId: liveBackendConvId } : {}),
            ...(ctx.departmentFilter !== 'All'
              ? { departmentFilter: ctx.departmentFilter }
              : {}),
            language: ctx.language,
          },
          controller.signal,
        );

        const resolvedLocalConvId =
          ctx.localConversationId ?? response.conversationId;
        backendConvIdMapRef.current.set(
          resolvedLocalConvId,
          response.conversationId,
        );

        const assistantMessage: UiChatMessage = {
          id: response.messageId,
          role: 'assistant',
          content: response.answer,
          timestamp: new Date().toISOString(),
          status: response.status,
          citations: response.citations,
          removedFabricatedCitations: response.removedFabricatedCitations,
          hasPendingConfirmation: response.hasPendingConfirmation,
          pendingItems: response.pendingItems,
          confidence: response.confidence,
          hasConflictingSources: response.hasConflictingSources,
          rolledOver: response.rolledOver,
          summaryVersion: response.summaryVersion,
          isMockRetrieval: response.isMockRetrieval,
        };

        const fullMessages = [...nextWithUser, assistantMessage];
        setActiveConversationId(resolvedLocalConvId);
        setMessages(fullMessages);

        // Auto-save conversation under the authenticated mock user.
        const firstUserText =
          fullMessages.find((msg) => msg.role === 'user')?.content ?? trimmed;
        const existingSaved = mockAuthService
          .listConversations(ctx.userId)
          .find((item) => item.conversationId === resolvedLocalConvId);

        const record: StoredConversation = {
          conversationId: resolvedLocalConvId,
          title: existingSaved?.title ?? deriveConversationTitle(firstUserText),
          messages: fullMessages,
          createdAt: existingSaved?.createdAt ?? nowIso,
          updatedAt: new Date().toISOString(),
          summaryVersion: response.summaryVersion,
        };
        mockAuthService.saveConversation(ctx.userId, record);
        setSavedConversations(mockAuthService.listConversations(ctx.userId));
      } catch (error: unknown) {
        if (controller.signal.aborted) return;
        const friendly = formatFriendlyError(error);
        setMessages(ctx.priorMessages);
        setComposerValue(trimmed);
        setChatError({
          message: friendly.message,
          isAuthExpired: friendly.isAuthExpired,
          retryPrompt: friendly.retryable ? trimmed : undefined,
        });
      } finally {
        if (activeAbortRef.current === controller) {
          activeAbortRef.current = null;
        }
        setIsSending(false);
      }
    },
    [],
  );

  const handleSendMessage = useCallback(
    async (rawText: string) => {
      if (!mockSession || isSending) return;
      const trimmed = rawText.trim();
      if (!trimmed) return;

      let activeBackend = backendSession;
      if (!activeBackend) {
        activeBackend = await ensureBackendSession(mockSession);
        if (!activeBackend) {
          setChatError({
            message:
              'Unable to connect to the CampusGenie API. Please try again.',
            isAuthExpired: false,
            retryPrompt: trimmed,
          });
          return;
        }
      }

      await executeSendTurn(trimmed, {
        token: activeBackend.token,
        userId: mockSession.user.userId,
        departmentFilter,
        language,
        localConversationId: activeConversationId,
        priorMessages: messages,
      });
    },
    [
      mockSession,
      isSending,
      backendSession,
      ensureBackendSession,
      executeSendTurn,
      departmentFilter,
      language,
      activeConversationId,
      messages,
    ],
  );

  const handleReconnectBackend = useCallback(async () => {
    if (!mockSession) return;
    setChatError(null);
    const refreshed = await ensureBackendSession(mockSession);
    if (!refreshed) {
      setChatError({
        message: 'Could not reconnect to the CampusGenie API. Please retry.',
        isAuthExpired: true,
      });
    }
  }, [mockSession, ensureBackendSession]);

  const handleLandingSubmit = useCallback((message: string) => {
    setPendingMessage(message);
    setAuthExternalError(null);
    setAuthModalMode('signup');
    setAuthModalOpen(true);
  }, []);

  const handleOpenAuthModal = useCallback((mode: 'login' | 'signup') => {
    setAuthExternalError(null);
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const handleAuthenticated = useCallback(
    async (nextMockSession: MockAuthSession) => {
      setAuthExternalError(null);
      setIsConnectingBackend(true);
      try {
        const res = await createDemoSession({
          displayName: nextMockSession.user.fullName,
          department: nextMockSession.user.department,
          role: nextMockSession.user.role,
        });

        const freshBackend: ActiveBackendSession = {
          token: res.sessionToken,
          info: res.session,
        };
        const userPrefs = mockAuthService.getPreferences(
          nextMockSession.user.userId,
        );
        const userChats = mockAuthService.listConversations(
          nextMockSession.user.userId,
        );

        backendConvIdMapRef.current.clear();
        setBackendSession(freshBackend);
        setMockSession(nextMockSession);
        setPreferences(userPrefs);
        setDepartmentFilter(userPrefs.defaultDepartmentFilter);
        setLanguage(userPrefs.defaultLanguage);
        setSavedConversations(userChats);
        setActiveView('chat');
        setActiveConversationId(null);
        setMessages([]);
        setFeedbackVotes({});
        setChatError(null);

        const queuedPrompt = pendingMessage;
        setAuthModalOpen(false);
        setPendingMessage(null);
        setDraftLandingMessage('');

        if (queuedPrompt) {
          await executeSendTurn(queuedPrompt, {
            token: freshBackend.token,
            userId: nextMockSession.user.userId,
            departmentFilter: userPrefs.defaultDepartmentFilter,
            language: userPrefs.defaultLanguage,
            localConversationId: null,
            priorMessages: [],
          });
        }
      } catch (error: unknown) {
        // Keep user on the auth modal cleanly if the backend session fails.
        mockAuthService.logout();
        const friendly = formatFriendlyError(error);
        setAuthExternalError(friendly.message);
        throw new Error(friendly.message, { cause: error });
      } finally {
        setIsConnectingBackend(false);
      }
    },
    [pendingMessage, executeSendTurn],
  );

  const handleLogout = useCallback(async () => {
    activeAbortRef.current?.abort();
    if (backendSession) {
      try {
        await endDemoSession(backendSession.token);
      } catch {
        // Proceed with local logout even if backend session already expired.
      }
    }
    mockAuthService.logout();
    backendConvIdMapRef.current.clear();
    setBackendSession(null);
    setMockSession(null);
    setPreferences(DEFAULT_USER_PREFERENCES);
    setSavedConversations([]);
    setActiveView('chat');
    setActiveConversationId(null);
    setMessages([]);
    setComposerValue('');
    setDraftLandingMessage('');
    setPendingMessage(null);
    setFeedbackVotes({});
    setChatError(null);
    setIsMobileSidebarOpen(false);
    setIsSettingsOpen(false);
    setIsAccountOpen(false);
    setIsHelpOpen(false);
    setIsVoiceOpen(false);
  }, [backendSession]);

  const handleNewChat = useCallback(() => {
    activeAbortRef.current?.abort();
    setActiveView('chat');
    setActiveConversationId(null);
    setMessages([]);
    setChatError(null);
  }, []);

  const handleSelectConversation = useCallback(
    (conversationId: string) => {
      const target = savedConversations.find(
        (item) => item.conversationId === conversationId,
      );
      if (!target) return;
      activeAbortRef.current?.abort();
      setActiveView('chat');
      setActiveConversationId(target.conversationId);
      setMessages(target.messages);
      setChatError(null);
    },
    [savedConversations],
  );

  const handleDeleteConversation = useCallback(
    (conversationId: string) => {
      if (!mockSession) return;
      mockAuthService.deleteConversation(
        mockSession.user.userId,
        conversationId,
      );
      setSavedConversations(
        mockAuthService.listConversations(mockSession.user.userId),
      );

      const mappedBackendId = backendConvIdMapRef.current.get(conversationId);
      if (mappedBackendId && backendSession) {
        backendConvIdMapRef.current.delete(conversationId);
        void deleteConversation(backendSession.token, mappedBackendId).catch(
          () => {
            // Local deletion already succeeded; ignore expired backend session.
          },
        );
      }

      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
        setMessages([]);
        setChatError(null);
      }
    },
    [mockSession, backendSession, activeConversationId],
  );

  const handleClearHistory = useCallback(() => {
    if (!mockSession) return;
    mockAuthService.clearConversations(mockSession.user.userId);
    backendConvIdMapRef.current.clear();
    setSavedConversations([]);
    setActiveConversationId(null);
    setMessages([]);
    setChatError(null);
  }, [mockSession]);

  const handleUpdatePreferences = useCallback(
    (next: UserPreferences) => {
      setPreferences(next);
      setDepartmentFilter(next.defaultDepartmentFilter);
      setLanguage(next.defaultLanguage);
      if (mockSession) {
        mockAuthService.savePreferences(mockSession.user.userId, next);
      }
    },
    [mockSession],
  );

  const handleSaveProfile = useCallback(
    (updates: { fullName: string; department: DemoDepartment }) => {
      if (!mockSession) return;
      const updatedProfile = mockAuthService.updateProfile(
        mockSession.user.userId,
        updates,
      );
      setMockSession({ ...mockSession, user: updatedProfile });
    },
    [mockSession],
  );

  const handleJumpToChatWithPrompt = useCallback((prompt: string) => {
    setActiveView('chat');
    setComposerValue(prompt);
  }, []);

  const handleVoiceInsert = useCallback(
    (text: string, sendNow: boolean) => {
      if (sendNow) {
        void handleSendMessage(text);
      } else {
        setActiveView('chat');
        setComposerValue((prev) => (prev ? `${prev} ${text}` : text));
      }
    },
    [handleSendMessage],
  );

  const handleVoteFeedback = useCallback(
    (messageId: string, vote: SessionFeedbackVote) => {
      setFeedbackVotes((prev) => ({
        ...prev,
        [messageId]: prev[messageId] === vote ? undefined : vote,
      }));
    },
    [],
  );

  const handleStage07AuthExpired = useCallback(() => {
    setChatError({
      message:
        'Your background demo session expired. Reconnect to keep using CampusGenie tools.',
      isAuthExpired: true,
    });
    void handleReconnectBackend();
  }, [handleReconnectBackend]);

  const healthErrorMessage = health.status === 'error' ? health.message : null;

  return (
    <div className="h-full w-full bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--color-accent)] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      {!mockSession ? (
        <>
          <LandingPage
            draftMessage={draftLandingMessage}
            onChangeDraft={setDraftLandingMessage}
            onSubmitFirstMessage={handleLandingSubmit}
            onOpenAuth={handleOpenAuthModal}
            apiErrorMessage={healthErrorMessage}
            onRetryHealth={checkHealth}
          />
          {authModalOpen && (
            <AuthModal
              key={`auth-${authModalMode}`}
              isOpen
              initialMode={authModalMode}
              pendingMessage={pendingMessage}
              isBusyBackend={isConnectingBackend}
              externalError={authExternalError}
              onClose={() => {
                setAuthModalOpen(false);
                setAuthExternalError(null);
              }}
              onAuthenticated={handleAuthenticated}
            />
          )}
        </>
      ) : (
        <div className="flex h-full w-full overflow-hidden">
          <Sidebar
            user={mockSession.user}
            conversations={savedConversations}
            activeConversationId={activeConversationId}
            isOpenMobile={isMobileSidebarOpen}
            isCollapsedDesktop={isSidebarCollapsed}
            isBusy={isSending}
            onCloseMobile={() => setIsMobileSidebarOpen(false)}
            onCollapseDesktop={() => setIsSidebarCollapsed(true)}
            onNewChat={handleNewChat}
            onSelectConversation={handleSelectConversation}
            onDeleteConversation={handleDeleteConversation}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onOpenAccount={() => setIsAccountOpen(true)}
            onLogout={() => void handleLogout()}
          />

          <main
            id="main-content"
            className="flex min-w-0 flex-1 flex-col bg-[var(--color-canvas)]"
          >
            <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(true)}
                  aria-label="Open navigation menu"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)] lg:hidden"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </button>
                {isSidebarCollapsed && (
                  <button
                    type="button"
                    onClick={() => setIsSidebarCollapsed(false)}
                    aria-label="Expand sidebar"
                    className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)] lg:flex"
                  >
                    <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}

                <nav
                  aria-label="Workspace tools"
                  className="flex items-center gap-1 overflow-x-auto"
                >
                  {VIEW_TABS.map(({ id, label, Icon }) => {
                    const isCurrent = activeView === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-current={isCurrent ? 'page' : undefined}
                        onClick={() => setActiveView(id)}
                        className={`flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 sm:text-sm ${
                          isCurrent
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                            : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]'
                        }`}
                      >
                        <Icon
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="hidden sm:inline">{label}</span>
                        <span className="sm:hidden">
                          {id === 'planner'
                            ? 'Planner'
                            : id === 'notice'
                              ? 'Notice'
                              : label}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              <button
                type="button"
                onClick={handleNewChat}
                aria-label="Start new chat"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--color-accent)] transition-colors hover:bg-[var(--color-accent-soft)] lg:hidden"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>
            </header>

            {activeView === 'events' && (
              <div className="flex flex-1 flex-col overflow-y-auto">
                {backendSession ? (
                  <EventsView
                    sessionToken={backendSession.token}
                    onAskAboutEvent={handleJumpToChatWithPrompt}
                    onAuthExpired={handleStage07AuthExpired}
                  />
                ) : (
                  <div className="flex flex-1 items-center justify-center p-8 text-sm text-[var(--color-ink-muted)]">
                    Connecting to campus events...
                  </div>
                )}
              </div>
            )}

            {activeView === 'planner' && (
              <div className="flex flex-1 flex-col overflow-y-auto">
                {backendSession ? (
                  <StudyPlannerView
                    sessionToken={backendSession.token}
                    defaultDepartment={mockSession.user.department}
                    onAuthExpired={handleStage07AuthExpired}
                  />
                ) : (
                  <div className="flex flex-1 items-center justify-center p-8 text-sm text-[var(--color-ink-muted)]">
                    Connecting to study planner...
                  </div>
                )}
              </div>
            )}

            {activeView === 'notice' && (
              <div className="flex flex-1 flex-col overflow-y-auto">
                {backendSession ? (
                  <NoticeReaderView
                    sessionToken={backendSession.token}
                    onAskFollowUp={handleJumpToChatWithPrompt}
                    onAuthExpired={handleStage07AuthExpired}
                  />
                ) : (
                  <div className="flex flex-1 items-center justify-center p-8 text-sm text-[var(--color-ink-muted)]">
                    Connecting to notice reader...
                  </div>
                )}
              </div>
            )}

            {activeView === 'chat' && (
              <>
                <div className="flex flex-1 flex-col overflow-y-auto">
                  {messages.length === 0 && !isSending ? (
                    <WelcomeView
                      displayName={mockSession.user.fullName}
                      onSelectPrompt={(prompt) =>
                        void handleSendMessage(prompt)
                      }
                      disabled={isSending}
                    />
                  ) : (
                    <ChatMessageList
                      messages={messages}
                      isLoading={isSending}
                      feedbackVotes={feedbackVotes}
                      onVoteFeedback={handleVoteFeedback}
                    />
                  )}
                </div>

                {chatError && (
                  <div className="shrink-0 px-4 pb-2 sm:px-6">
                    <div
                      role="alert"
                      className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-2.5 text-sm text-[var(--color-danger-text)]"
                    >
                      <span>{chatError.message}</span>
                      {chatError.isAuthExpired ? (
                        <button
                          type="button"
                          onClick={() => void handleReconnectBackend()}
                          className="whitespace-nowrap rounded-md bg-[var(--color-danger-text)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                        >
                          Reconnect session
                        </button>
                      ) : (
                        chatError.retryPrompt && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleSendMessage(
                                chatError.retryPrompt ?? '',
                              )
                            }
                            className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--color-danger-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-danger-text)] hover:bg-[var(--color-danger-bg)]"
                          >
                            <RotateCcw
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Retry</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}

                <ChatComposer
                  value={composerValue}
                  onChange={setComposerValue}
                  onSubmit={(text) => void handleSendMessage(text)}
                  isLoading={isSending}
                  departmentFilter={departmentFilter}
                  language={language}
                  onChangeLanguage={setLanguage}
                  onOpenVoice={() => setIsVoiceOpen(true)}
                  onOpenNotice={() => setActiveView('notice')}
                  enterToSend={preferences.enterToSend}
                />
              </>
            )}
          </main>

          <SettingsModal
            isOpen={isSettingsOpen}
            preferences={preferences}
            conversationCount={savedConversations.length}
            onClose={() => setIsSettingsOpen(false)}
            onUpdatePreferences={handleUpdatePreferences}
            onClearHistory={handleClearHistory}
            onOpenHelp={() => setIsHelpOpen(true)}
          />

          {isAccountOpen && (
            <AccountModal
              key={`acct-${mockSession.user.userId}-${mockSession.user.fullName}-${mockSession.user.department}`}
              isOpen
              user={mockSession.user}
              onClose={() => setIsAccountOpen(false)}
              onSaveProfile={handleSaveProfile}
              onLogout={() => void handleLogout()}
            />
          )}

          <HelpPrivacyModal
            isOpen={isHelpOpen}
            onClose={() => setIsHelpOpen(false)}
          />

          {backendSession && (
            <VoiceInputModal
              isOpen={isVoiceOpen}
              sessionToken={backendSession.token}
              language={language}
              onClose={() => setIsVoiceOpen(false)}
              onInsertTranscript={handleVoiceInsert}
              onAuthExpired={handleStage07AuthExpired}
            />
          )}
        </div>
      )}
    </div>
  );
}
