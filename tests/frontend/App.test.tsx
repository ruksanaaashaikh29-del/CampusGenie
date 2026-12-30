// @vitest-environment jsdom
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { mockAuthService } from '../../src/services/mockAuth';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const HEALTH_READY = {
  status: 'ok',
  service: 'campusgenie-api',
  institution: 'Northstar Institute of Technology (Demo)',
  environment: 'test',
  version: '0.1.0',
  requestId: 'req-health-1',
  timestamp: '2026-12-29T00:00:00.000Z',
  integrations: {
    gemini: 'configured',
    supabase: 'not_configured',
    rag: 'hybrid_mock',
  },
};

const CREATED_SESSION = {
  status: 'ok',
  sessionToken: 'tok-test-in-memory-only',
  tokenType: 'Bearer',
  requestId: 'req-sess-1',
  session: {
    sessionRef: 'sess-ref-1',
    identity: {
      displayName: 'Meera Nair',
      department: 'BCA',
      role: 'student',
    },
    createdAt: '2026-12-29T10:00:00.000Z',
    lastActiveAt: '2026-12-29T10:00:00.000Z',
    idleExpiresAt: '2026-12-29T10:30:00.000Z',
    expiresAt: '2026-12-29T14:00:00.000Z',
    conversationCount: 0,
    demoNotice: 'Temporary demo session',
  },
};

const SAMPLE_CHAT_RESPONSE = {
  conversationId: '11111111-1111-4111-8111-111111111111',
  messageId: 'msg-asst-1',
  status: 'answered',
  guardrailDecision: 'allow',
  answer:
    'Minimum attendance is **75%** [NIT-EXAM-RULES-2026-01, EXAM-ATT-001].',
  citations: [
    {
      citationLabel: '[NIT-EXAM-RULES-2026-01, EXAM-ATT-001]',
      sourceReference: {
        documentId: 'NIT-EXAM-RULES-2026-01',
        documentTitle: 'Exam & Attendance Rules',
        documentVersion: '1.0',
        chunkId: 'chunk-att-1',
        sectionTitle: 'EXAM-ATT-001 — Minimum Attendance',
      },
    },
  ],
  removedFabricatedCitations: ['[NIT-FAKE-001, X]'],
  hasPendingConfirmation: true,
  pendingItems: ['Condonation fee amount pending confirmation'],
  confidence: {
    level: 'high',
    explanation:
      'Multiple relevant chunks directly address your question with strong keyword alignment.',
  },
  rolledOver: false,
  summaryVersion: null,
  contextBudget: {
    maxContextTokens: 4096,
    reservedTokens: 1280,
    availableContextTokens: 2816,
    rolloverTriggerTokens: 2112,
    summaryTokens: 0,
    recentMessagesTokens: 40,
    totalHistoryTokens: 40,
    activeContextTokens: 40,
    remainingTokens: 2776,
    needsRollover: false,
  },
  isMockRetrieval: true,
  retrievalMode: 'hybrid_mock',
  demoNotice: 'Demo data',
  requestId: 'req-chat-1',
};

describe('CampusGenie Redesigned UI & Auth Journey', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    document.documentElement.classList.remove('dark');
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders minimal landing page without a sidebar before authentication', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(HEALTH_READY));

    render(<App />);

    expect(
      screen.getByRole('heading', { name: 'What can I help you find?' }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Ask CampusGenie a question'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('complementary', { name: 'Chat navigation' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeInTheDocument();
  });

  it('shows an accessible alert on the landing page when /api/health fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(
        {
          status: 'error',
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Backend unavailable',
          },
        },
        503,
      ),
    );

    render(<App />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Backend unavailable');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('validates password visibility toggle and confirm-password mismatch on Sign up', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(HEALTH_READY));

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    const passwordInput = screen.getByLabelText('Password') as HTMLInputElement;
    expect(passwordInput.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput.type).toBe('text');

    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Meera Nair' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'meera@northstar.edu' },
    });
    fireEvent.change(passwordInput, { target: { value: 'secret12' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'mismatch' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Passwords do not match.',
    );
  });

  it('preserves first landing message through Sign up, auto-sends to /api/chat, saves Recent Chat, toggles Settings dark mode, and logs out', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith('/api/health')) {
          return jsonResponse(HEALTH_READY);
        }
        if (url.endsWith('/api/auth/session')) {
          return jsonResponse(CREATED_SESSION, 201);
        }
        if (url.endsWith('/api/chat')) {
          return jsonResponse(SAMPLE_CHAT_RESPONSE);
        }
        return jsonResponse({ status: 'ok', message: 'Ended' });
      });

    render(<App />);

    // First-time visitor enters a message and clicks Send on landing page.
    fireEvent.change(screen.getByLabelText('Ask CampusGenie a question'), {
      target: { value: 'What is the minimum attendance rule?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

    // Auth modal opens preserving the visitor's message.
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('What is the minimum attendance rule?');

    // Complete Sign up.
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Meera Nair' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'meera@northstar.edu' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'secret12' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'secret12' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Create account & send message' }),
    );

    // Original message is automatically processed and grounded answer renders.
    expect(await screen.findByText('75%')).toBeInTheDocument();
    expect(screen.getByText('Pending confirmation')).toBeInTheDocument();
    expect(screen.getByText(/Confidence:\s*high/i)).toBeInTheDocument();

    // Auto-saved in Recent Chats with title derived from first message.
    const sidebar = screen.getByRole('complementary', {
      name: 'Chat navigation',
    });
    expect(sidebar).toHaveTextContent('New Chat');
    expect(sidebar).toHaveTextContent('Recent Chats');
    expect(sidebar).toHaveTextContent('What is the minimum attendance rule?');
    expect(sidebar).toHaveTextContent('Settings');
    expect(sidebar).toHaveTextContent('Meera Nair');

    // Verify Bearer token passed to /api/chat and NOT stored in localStorage.
    const chatCalls = fetchSpy.mock.calls.filter(([url]) =>
      String(url).endsWith('/api/chat'),
    );
    expect(chatCalls).toHaveLength(1);
    const headers = new Headers(chatCalls[0]?.[1]?.headers);
    expect(headers.get('Authorization')).toBe('Bearer tok-test-in-memory-only');
    expect(Object.values(window.localStorage).join(' ')).not.toContain(
      'tok-test-in-memory-only',
    );

    // Toggle Dark theme inside Settings modal.
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dark' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));

    // New Chat clears current view without deleting saved conversation.
    fireEvent.click(screen.getByRole('button', { name: 'New Chat' }));
    expect(
      await screen.findByRole('heading', {
        name: 'How can I help, Meera Nair?',
      }),
    ).toBeInTheDocument();
    expect(sidebar).toHaveTextContent('What is the minimum attendance rule?');

    // Account modal Logout returns to Landing Page and clears dark class.
    fireEvent.click(screen.getByRole('button', { name: 'Open user account' }));
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Log out' })[1] as HTMLElement,
    );

    expect(
      await screen.findByRole('heading', { name: 'What can I help you find?' }),
    ).toBeInTheDocument();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('restores a returning authenticated session directly into the chat workspace with saved chats', async () => {
    const session = mockAuthService.signUp({
      fullName: 'Rohan Kulkarni',
      email: 'rohan@northstar.edu',
      password: 'password123',
      department: 'CS',
      role: 'student',
    });
    mockAuthService.saveConversation(session.user.userId, {
      conversationId: 'conv-saved-1',
      title: 'CS Semester 1 syllabus overview',
      messages: [
        {
          id: 'u-1',
          role: 'user',
          content: 'CS Semester 1 syllabus overview',
          timestamp: '2026-12-28T10:00:00.000Z',
          citations: [],
          removedFabricatedCitations: [],
          hasPendingConfirmation: false,
          pendingItems: [],
        },
        {
          id: 'a-1',
          role: 'assistant',
          content: 'Core subjects include Programming Fundamentals.',
          timestamp: '2026-12-28T10:00:05.000Z',
          citations: [],
          removedFabricatedCitations: [],
          hasPendingConfirmation: false,
          pendingItems: [],
          isMockRetrieval: true,
        },
      ],
      createdAt: '2026-12-28T10:00:00.000Z',
      updatedAt: '2026-12-28T10:00:05.000Z',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/health')) {
        return jsonResponse(HEALTH_READY);
      }
      if (url.endsWith('/api/auth/session')) {
        return jsonResponse(CREATED_SESSION, 201);
      }
      return jsonResponse({ status: 'ok' });
    });

    render(<App />);

    expect(
      await screen.findByRole('heading', {
        name: 'How can I help, Rohan Kulkarni?',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('CS Semester 1 syllabus overview'),
    ).toBeInTheDocument();

    // Clicking saved conversation reopens its messages immediately.
    fireEvent.click(screen.getByText('CS Semester 1 syllabus overview'));
    expect(
      await screen.findByText(
        'Core subjects include Programming Fundamentals.',
      ),
    ).toBeInTheDocument();

    // Delete individual conversation removes it from Recent Chats.
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Delete chat CS Semester 1 syllabus overview',
      }),
    );
    await waitFor(() => {
      expect(
        screen.queryByText('CS Semester 1 syllabus overview'),
      ).not.toBeInTheDocument();
    });
  });

  it('shows a reconnect button when background session expires on /api/chat (401)', async () => {
    mockAuthService.login({
      email: 'ananya@northstar.edu',
      password: 'demo1234',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/health')) {
        return jsonResponse(HEALTH_READY);
      }
      if (url.endsWith('/api/auth/session')) {
        return jsonResponse(CREATED_SESSION, 201);
      }
      if (url.endsWith('/api/chat')) {
        return jsonResponse(
          {
            status: 'error',
            error: {
              code: 'UNAUTHORIZED',
              message: 'Session expired',
            },
          },
          401,
        );
      }
      return jsonResponse({ status: 'ok' });
    });

    render(<App />);

    await screen.findByRole('heading', {
      name: 'How can I help, Ananya Rao?',
    });

    fireEvent.change(screen.getByLabelText('Ask a campus question'), {
      target: { value: 'Attendance policy?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('background demo session expired');
    expect(
      screen.getByRole('button', { name: 'Reconnect session' }),
    ).toBeInTheDocument();
  });

  it('hides Private Knowledge Base from the workspace navigation while keeping core tools', async () => {
    mockAuthService.login({
      email: 'ananya@northstar.edu',
      password: 'demo1234',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/health')) {
        return jsonResponse(HEALTH_READY);
      }
      if (url.endsWith('/api/auth/session')) {
        return jsonResponse(CREATED_SESSION, 201);
      }
      return jsonResponse({ status: 'ok' });
    });

    render(<App />);
    await screen.findByRole('heading', {
      name: 'How can I help, Ananya Rao?',
    });

    const workspaceNav = screen.getByRole('navigation', {
      name: 'Workspace tools',
    });
    expect(
      within(workspaceNav).queryByRole('button', { name: /Knowledge Base/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Private Knowledge Base' }),
    ).not.toBeInTheDocument();
    expect(
      within(workspaceNav).getByRole('button', { name: /Chat/i }),
    ).toBeInTheDocument();
    expect(
      within(workspaceNav).getByRole('button', { name: /Events/i }),
    ).toBeInTheDocument();
    expect(
      within(workspaceNav).getByRole('button', { name: /Study Planner/i }),
    ).toBeInTheDocument();
    expect(
      within(workspaceNav).getByRole('button', { name: /Notice Reader/i }),
    ).toBeInTheDocument();
  });

  it('requests microphone access, records audio, transcribes, and inserts transcript into chat', async () => {
    mockAuthService.login({
      email: 'ananya@northstar.edu',
      password: 'demo1234',
    });

    const stopTrack = vi.fn();
    const getUserMediaMock = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: stopTrack }],
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: getUserMediaMock },
    });

    class MockMediaRecorder {
      public state: 'inactive' | 'recording' = 'inactive';
      public mimeType = 'audio/webm';
      public ondataavailable: ((ev: { data: Blob }) => void) | null = null;
      public onstop: (() => void) | null = null;
      public static isTypeSupported(mime: string) {
        return mime === 'audio/webm';
      }
      public start() {
        this.state = 'recording';
      }
      public stop() {
        this.state = 'inactive';
        this.ondataavailable?.({
          data: new Blob(['fake-audio-bytes'], { type: 'audio/webm' }),
        });
        this.onstop?.();
      }
    }
    vi.stubGlobal('MediaRecorder', MockMediaRecorder);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/health')) {
        return jsonResponse(HEALTH_READY);
      }
      if (url.endsWith('/api/auth/session')) {
        return jsonResponse(CREATED_SESSION, 201);
      }
      if (url.endsWith('/api/voice/transcribe')) {
        return jsonResponse({
          status: 'ok',
          transcription: {
            transcript: 'What is the minimum attendance rule?',
            languageHint: 'en',
            modelId: 'gemini-3.5-transcribe',
            privacyNote: 'Processed transiently.',
          },
          requestId: 'req-voice-1',
        });
      }
      return jsonResponse({ status: 'ok' });
    });

    try {
      render(<App />);
      await screen.findByRole('heading', {
        name: 'How can I help, Ananya Rao?',
      });

      fireEvent.click(screen.getByRole('button', { name: 'Open voice input' }));
      expect(
        await screen.findByRole('heading', { name: 'Voice Input' }),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Start recording' }));
      await waitFor(() => {
        expect(getUserMediaMock).toHaveBeenCalledWith({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
      });

      fireEvent.click(await screen.findByRole('button', { name: /Stop \(/i }));
      expect(
        await screen.findByDisplayValue('What is the minimum attendance rule?'),
      ).toBeInTheDocument();
      expect(stopTrack).toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'Insert into chat' }));
      await waitFor(() => {
        expect(screen.getByLabelText('Ask a campus question')).toHaveValue(
          'What is the minimum attendance rule?',
        );
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('surfaces a clear API configuration alert when health returns HTML or auth hits 405 without VITE_API_BASE_URL', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/health')) {
        return new Response('<!doctype html><html><body>SPA</body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        });
      }
      if (url.endsWith('/api/auth/session')) {
        return new Response('Method Not Allowed', {
          status: 405,
          headers: { 'Content-Type': 'text/plain' },
        });
      }
      return jsonResponse({ status: 'ok' });
    });

    render(<App />);

    expect(
      await screen.findByText(
        /VITE_API_BASE_URL.*received HTML instead of JSON/i,
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Use sample demo account/i }),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Log in' }));

    expect(
      await within(dialog).findByText(
        /CampusGenie backend API URL is not configured \(VITE_API_BASE_URL\)/i,
      ),
    ).toBeInTheDocument();
  });
});
