import type {
  LoginInput,
  MockAuthSession,
  MockUserProfile,
  SignUpInput,
  StoredConversation,
  UserPreferences,
} from './types';

/**
 * DEMO / DEVELOPMENT-ONLY MOCK AUTHENTICATION & CHAT PERSISTENCE.
 *
 * WARNING:
 * - This module simulates Sign Up, Login, session persistence across page
 *   reloads, and per-user chat history using browser `localStorage`.
 * - It does NOT provide cryptographic security or real institutional identity
 *   verification and MUST be replaced with a verified backend auth provider
 *   before any real production launch.
 * - Raw passwords are never stored; only a simple non-reversible demo
 *   fingerprint is kept to simulate password verification locally.
 */

const USERS_KEY = 'campusgenie_mock_users_v1';
const SESSION_KEY = 'campusgenie_mock_session_v1';
const CHATS_KEY_PREFIX = 'campusgenie_mock_chats_v1_';
const PREFS_KEY_PREFIX = 'campusgenie_mock_prefs_v1_';

interface StoredMockAccount {
  profile: MockUserProfile;
  demoPasscodeFingerprint: string;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: 'light',
  defaultLanguage: 'en',
  defaultDepartmentFilter: 'All',
  enterToSend: true,
};

const SEED_DEMO_EMAIL = 'ananya@northstar.edu';

function isStorageAvailable(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.localStorage !== 'undefined'
    );
  } catch {
    return false;
  }
}

function readJson<T>(key: string, fallback: T): T {
  if (!isStorageAvailable()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (!isStorageAvailable()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted sandboxes.
  }
}

function removeKey(key: string): void {
  if (!isStorageAvailable()) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage cleanup errors.
  }
}

/**
 * Simple non-cryptographic demo fingerprint strictly for mock UI matching.
 * Never use this pattern for real authentication!
 */
function computeDemoFingerprint(email: string, secret: string): string {
  const input = `cg-demo-mock:${email.trim().toLowerCase()}:${secret}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `demo_${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function createId(prefix: string): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadAccounts(): StoredMockAccount[] {
  const existing = readJson<StoredMockAccount[]>(USERS_KEY, []);
  if (existing.length > 0) {
    return existing;
  }
  // Seed one clearly fictional Northstar demo student account for easy testing.
  const seeded: StoredMockAccount[] = [
    {
      profile: {
        userId: 'demo-user-northstar-1',
        fullName: 'Ananya Rao',
        email: SEED_DEMO_EMAIL,
        department: 'BCA',
        role: 'student',
        createdAt: '2026-08-01T09:00:00.000Z',
        isMockDemoAccount: true,
      },
      demoPasscodeFingerprint: computeDemoFingerprint(
        SEED_DEMO_EMAIL,
        'demo1234',
      ),
    },
  ];
  return seeded;
}

function saveAccounts(accounts: StoredMockAccount[]): void {
  writeJson(USERS_KEY, accounts);
}

export class MockAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MockAuthError';
  }
}

export function deriveConversationTitle(firstMessage: string): string {
  const cleaned = firstMessage.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New conversation';
  if (cleaned.length <= 48) return cleaned;
  return `${cleaned.slice(0, 45).trimEnd()}...`;
}

export const DEMO_ACCOUNT_HINT = {
  email: SEED_DEMO_EMAIL,
  note: 'Seeded local demo account password: demo1234',
} as const;

export const mockAuthService = {
  signUp(input: SignUpInput): MockAuthSession {
    const fullName = input.fullName.trim();
    const email = normalizeEmail(input.email);
    if (fullName.length < 2 || fullName.length > 60) {
      throw new MockAuthError('Enter your full name (2 to 60 characters).');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new MockAuthError('Enter a valid email address.');
    }
    if (input.password.length < 6) {
      throw new MockAuthError('Password must be at least 6 characters.');
    }

    const accounts = loadAccounts();
    if (accounts.some((acc) => acc.profile.email === email)) {
      throw new MockAuthError(
        'An account with this email already exists in local demo storage. Please log in instead.',
      );
    }

    const profile: MockUserProfile = {
      userId: createId('demo-user'),
      fullName,
      email,
      department: input.department,
      role: input.role,
      createdAt: new Date().toISOString(),
      isMockDemoAccount: true,
    };

    const nextAccounts: StoredMockAccount[] = [
      ...accounts,
      {
        profile,
        demoPasscodeFingerprint: computeDemoFingerprint(email, input.password),
      },
    ];
    saveAccounts(nextAccounts);

    const session: MockAuthSession = {
      user: profile,
      authenticatedAt: new Date().toISOString(),
      isMockSession: true,
    };
    writeJson(SESSION_KEY, session);
    return session;
  },

  login(input: LoginInput): MockAuthSession {
    const email = normalizeEmail(input.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new MockAuthError('Enter a valid email address.');
    }
    if (input.password.length < 6) {
      throw new MockAuthError('Enter your password (minimum 6 characters).');
    }

    const accounts = loadAccounts();
    const match = accounts.find((acc) => acc.profile.email === email);
    if (!match) {
      throw new MockAuthError(
        'No local demo account found for that email. Switch to Sign up to create one.',
      );
    }

    const expected = computeDemoFingerprint(email, input.password);
    if (match.demoPasscodeFingerprint !== expected) {
      throw new MockAuthError(
        'Incorrect email or password for this demo account.',
      );
    }

    const session: MockAuthSession = {
      user: match.profile,
      authenticatedAt: new Date().toISOString(),
      isMockSession: true,
    };
    writeJson(SESSION_KEY, session);
    return session;
  },

  getCurrentSession(): MockAuthSession | null {
    const session = readJson<MockAuthSession | null>(SESSION_KEY, null);
    if (!session || !session.user?.userId || !session.user?.email) {
      return null;
    }
    return session;
  },

  updateProfile(
    userId: string,
    updates: Partial<Pick<MockUserProfile, 'fullName' | 'department'>>,
  ): MockUserProfile {
    const accounts = loadAccounts();
    const index = accounts.findIndex((acc) => acc.profile.userId === userId);
    const currentSession = this.getCurrentSession();

    const baseProfile =
      index >= 0 ? accounts[index].profile : currentSession?.user;
    if (!baseProfile) {
      throw new MockAuthError('Active demo account was not found.');
    }

    const updated: MockUserProfile = {
      ...baseProfile,
      ...(updates.fullName && updates.fullName.trim().length >= 2
        ? { fullName: updates.fullName.trim() }
        : {}),
      ...(updates.department ? { department: updates.department } : {}),
    };

    if (index >= 0) {
      accounts[index] = { ...accounts[index], profile: updated };
      saveAccounts(accounts);
    }

    if (currentSession && currentSession.user.userId === userId) {
      writeJson(SESSION_KEY, { ...currentSession, user: updated });
    }
    return updated;
  },

  logout(): void {
    removeKey(SESSION_KEY);
  },

  getPreferences(userId: string): UserPreferences {
    const saved = readJson<Partial<UserPreferences>>(
      `${PREFS_KEY_PREFIX}${userId}`,
      {},
    );
    return {
      ...DEFAULT_USER_PREFERENCES,
      ...saved,
    };
  },

  savePreferences(userId: string, prefs: UserPreferences): void {
    writeJson(`${PREFS_KEY_PREFIX}${userId}`, prefs);
  },

  listConversations(userId: string): StoredConversation[] {
    const list = readJson<StoredConversation[]>(
      `${CHATS_KEY_PREFIX}${userId}`,
      [],
    );
    return list.sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );
  },

  saveConversation(userId: string, conversation: StoredConversation): void {
    const existing = this.listConversations(userId);
    const filtered = existing.filter(
      (item) => item.conversationId !== conversation.conversationId,
    );
    const next = [conversation, ...filtered].slice(0, 50);
    writeJson(`${CHATS_KEY_PREFIX}${userId}`, next);
  },

  deleteConversation(userId: string, conversationId: string): void {
    const existing = this.listConversations(userId);
    const next = existing.filter(
      (item) => item.conversationId !== conversationId,
    );
    writeJson(`${CHATS_KEY_PREFIX}${userId}`, next);
  },

  clearConversations(userId: string): void {
    removeKey(`${CHATS_KEY_PREFIX}${userId}`);
  },
};
