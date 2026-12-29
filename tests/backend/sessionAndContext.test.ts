import { describe, expect, it } from 'vitest';
import { ContextManager } from '../../backend/src/services/session/contextManager.js';
import { ConversationManager } from '../../backend/src/services/session/conversationManager.js';
import {
  isValidOpaqueSessionToken,
  SessionManager,
} from '../../backend/src/services/session/sessionManager.js';
import { MockSummarisationProvider } from '../../backend/src/services/session/summarisation/MockSummarisationProvider.js';
import { TokenBudgetManager } from '../../backend/src/services/session/tokenBudgetManager.js';
import {
  CapacityExceededError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../backend/src/utils/errors.js';

describe('SessionManager', () => {
  it('generates opaque 256-bit tokens, enforces idle/absolute expiry, and cleans up conversations', () => {
    let now = 1_700_000_000_000;
    const conversations = new ConversationManager(
      {
        maxConversationsPerSession: 3,
        maxMessagesPerConversation: 10,
        maxMessageChars: 200,
      },
      () => now,
    );

    const sessions = new SessionManager(
      {
        idleTimeoutMs: 60_000,
        absoluteTimeoutMs: 180_000,
        maxActiveSessions: 2,
        cleanupIntervalMs: 300_000,
      },
      {
        clock: () => now,
        getConversationCount: (ref) => conversations.countBySession(ref),
        onSessionInvalidated: (ref) =>
          conversations.deleteConversationsBySession(ref),
      },
    );

    const created = sessions.createSession({
      displayName: 'Aarav Demo',
      department: 'BCA',
      role: 'student',
    });

    expect(isValidOpaqueSessionToken(created.sessionToken)).toBe(true);
    expect(created.sessionToken).not.toContain('Aarav');
    expect(created.sessionToken).not.toContain('BCA');
    expect(created.tokenType).toBe('Bearer');

    const conv = conversations.createConversation(created.session.sessionRef);
    expect(conversations.countBySession(created.session.sessionRef)).toBe(1);

    // Touch before idle timeout to extend idle window
    now += 45_000;
    const validated = sessions.validateSession(created.sessionToken);
    expect(validated.conversationCount).toBe(1);

    // Exceed idle timeout
    now += 61_000;
    expect(() => sessions.validateSession(created.sessionToken)).toThrow(
      UnauthorizedError,
    );
    expect(
      conversations.getConversation(
        created.session.sessionRef,
        conv.conversationId,
      ),
    ).toBeNull();
    expect(sessions.getActiveSessionCount()).toBe(0);

    // Verify absolute expiration even with continuous activity
    const s2 = sessions.createSession({
      displayName: 'Meera Demo',
      department: 'BBA',
      role: 'student',
    });
    now += 50_000;
    sessions.validateSession(s2.sessionToken);
    now += 50_000;
    sessions.validateSession(s2.sessionToken);
    now += 50_000;
    sessions.validateSession(s2.sessionToken);
    now += 31_000; // 181s total > 180s absolute limit
    expect(() => sessions.validateSession(s2.sessionToken)).toThrow(
      UnauthorizedError,
    );
  });

  it('enforces max active sessions and invalidates sessions on logout', () => {
    let now = 1_700_000_000_000;
    const sessions = new SessionManager(
      {
        idleTimeoutMs: 60_000,
        absoluteTimeoutMs: 120_000,
        maxActiveSessions: 2,
        cleanupIntervalMs: 300_000,
      },
      { clock: () => now },
    );

    const a = sessions.createSession({
      displayName: 'Student One',
      department: 'BCA',
      role: 'student',
    });
    const b = sessions.createSession({
      displayName: 'Student Two',
      department: 'CS',
      role: 'student',
    });

    expect(a.sessionToken).not.toBe(b.sessionToken);
    expect(() =>
      sessions.createSession({
        displayName: 'Student Three',
        department: 'BBA',
        role: 'guest',
      }),
    ).toThrow(CapacityExceededError);

    expect(sessions.revokeSession(a.sessionToken)).toBe(true);
    expect(sessions.revokeSession(a.sessionToken)).toBe(false);
    expect(() => sessions.validateSession(a.sessionToken)).toThrow(
      UnauthorizedError,
    );

    // Capacity is freed after logout
    const c = sessions.createSession({
      displayName: 'Student Three',
      department: 'BBA',
      role: 'guest',
    });
    expect(isValidOpaqueSessionToken(c.sessionToken)).toBe(true);

    // Expiration cleanup sweeps expired sessions
    now += 121_000;
    expect(sessions.cleanupExpired()).toBe(2);
  });
});

describe('ConversationManager, TokenBudgetManager & ContextManager', () => {
  it('enforces message validation, bounds, ordering, and cross-session isolation', () => {
    const manager = new ConversationManager({
      maxConversationsPerSession: 1,
      maxMessagesPerConversation: 2,
      maxMessageChars: 40,
    });

    const convA = manager.createConversation('sess-a');
    expect(() => manager.createConversation('sess-a')).toThrow(
      CapacityExceededError,
    );

    const m1 = manager.addMessage({
      sessionRef: 'sess-a',
      conversationId: convA.conversationId,
      role: 'user',
      content: 'First question about BCA',
    });
    const m2 = manager.addMessage({
      sessionRef: 'sess-a',
      conversationId: convA.conversationId,
      role: 'assistant',
      content: 'First placeholder reply',
    });

    const loaded = manager.getConversation('sess-a', convA.conversationId);
    expect(loaded?.messages.map((m) => m.messageId)).toEqual([
      m1.messageId,
      m2.messageId,
    ]);

    // Session B cannot read or write Session A's conversation
    expect(manager.getConversation('sess-b', convA.conversationId)).toBeNull();
    expect(() =>
      manager.addMessage({
        sessionRef: 'sess-b',
        conversationId: convA.conversationId,
        role: 'user',
        content: 'Intrusion attempt',
      }),
    ).toThrow(NotFoundError);

    // Message count and size bounds
    expect(() =>
      manager.addMessage({
        sessionRef: 'sess-a',
        conversationId: convA.conversationId,
        role: 'user',
        content: 'Third message exceeds limit',
      }),
    ).toThrow(CapacityExceededError);

    const convB = manager.createConversation('sess-b');
    expect(() =>
      manager.addMessage({
        sessionRef: 'sess-b',
        conversationId: convB.conversationId,
        role: 'user',
        content: 'x'.repeat(41),
      }),
    ).toThrow(ValidationError);
  });

  it('triggers rollover via SummarisationProvider and reconstructs summary + recent messages without duplicates', async () => {
    const budgetManager = new TokenBudgetManager({
      maxContextTokens: 320,
      systemPromptReserveTokens: 60,
      responseReserveTokens: 60,
      rolloverTriggerRatio: 0.7,
      recentMessageCount: 2,
    });
    const conversations = new ConversationManager({
      maxConversationsPerSession: 3,
      maxMessagesPerConversation: 20,
      maxMessageChars: 500,
    });
    const contextManager = new ContextManager(budgetManager);
    const mockSummariser = new MockSummarisationProvider();

    const conv = conversations.createConversation('sess-rollover');
    const addedIds: string[] = [];

    for (let i = 1; i <= 5; i += 1) {
      const msg = conversations.addMessage({
        sessionRef: 'sess-rollover',
        conversationId: conv.conversationId,
        role: i % 2 === 1 ? 'user' : 'assistant',
        content: `Turn ${i}: detailed campus syllabus inquiry about Northstar Institute of Technology attendance and examination schedules for rollover testing ${i}.`,
      });
      addedIds.push(msg.messageId);
    }

    const owned = conversations.requireOwnedConversation(
      'sess-rollover',
      conv.conversationId,
    );
    const beforeSnapshot = budgetManager.getSnapshot(null, owned.messages);
    expect(beforeSnapshot.needsRollover).toBe(true);

    const rollover = await contextManager.rolloverIfNeeded(
      owned,
      mockSummariser,
      'Follow-up question about exam dates',
      'req-rollover-01',
    );
    expect(rollover.rolledOver).toBe(true);
    expect(rollover.summarisedCount).toBe(3);
    expect(rollover.remainingMessageCount).toBe(2);
    expect(rollover.summary?.version).toBe(1);
    expect(rollover.summary?.provider).toBe('mock');
    expect(rollover.summary?.isMockSummary).toBe(true);
    expect(owned.archivedMessageCount).toBe(3);

    const afterSnapshot = budgetManager.getSnapshot(
      owned.summary,
      owned.messages,
    );
    expect(afterSnapshot.activeContextTokens).toBeLessThan(
      beforeSnapshot.activeContextTokens,
    );

    const active = contextManager.buildActiveContext(
      owned,
      'Follow-up question about exam dates',
    );
    expect(active.previousSummary?.coveredMessageIds).toEqual(
      addedIds.slice(0, 3),
    );
    expect(active.recentMessages.map((m) => m.messageId)).toEqual(
      addedIds.slice(3),
    );

    // No message ID appears in both summary and recent messages
    const coveredSet = new Set(active.previousSummary?.coveredMessageIds ?? []);
    expect(active.recentMessages.some((m) => coveredSet.has(m.messageId))).toBe(
      false,
    );

    // Running rollover again immediately with no new eligible turns is a no-op
    const second = await contextManager.rolloverIfNeeded(owned, mockSummariser);
    expect(second.rolledOver).toBe(false);
  });
});
