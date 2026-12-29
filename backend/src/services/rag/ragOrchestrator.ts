import type {
  ChatRequestInput,
  ChatResponseStatus,
  ChatTurnResponse,
} from '../../types/ai.js';
import type { GuardrailDecisionKind } from '../../types/guardrails.js';
import type { RetrievalResultItem } from '../../types/retrieval.js';
import type { DemoIdentity } from '../../types/session.js';
import {
  buildGroundedRagPrompt,
  validateAndGroundCitations,
  type LlmProvider,
} from '../ai/index.js';
import {
  GUARDRAIL_MESSAGES,
  SecurityAuditLogger,
  detectAndRedactPii,
  evaluateInputGuardrails,
  filterModelOutput,
  validateRetrievedEvidence,
} from '../guardrails/index.js';
import type { PrivateKnowledgeBaseService } from '../knowledgeBase/privateKnowledgeBaseService.js';
import type { HybridRetriever } from '../retrieval/interfaces.js';
import type { ContextManager } from '../session/contextManager.js';
import type { ConversationManager } from '../session/conversationManager.js';
import type { SummarisationProvider } from '../session/summarisation/SummarisationProvider.js';
import type { TokenBudgetManager } from '../session/tokenBudgetManager.js';

export const DEMO_RAG_NOTICE =
  'Demo response using fictional Northstar Institute of Technology mock knowledge data (local hybrid retrieval — Supabase not configured).';

export const SUPABASE_RAG_NOTICE =
  'Response grounded via Supabase PostgreSQL + pgvector hybrid search (Northstar Institute of Technology Demo).';

export interface RagOrchestratorOptions {
  retriever: HybridRetriever;
  llmProvider: LlmProvider;
  summarisationProvider: SummarisationProvider;
  conversationManager: ConversationManager;
  contextManager: ContextManager;
  tokenBudgetManager: TokenBudgetManager;
  privateKbService?: PrivateKnowledgeBaseService;
  auditLogger?: SecurityAuditLogger;
  maxMessageChars?: number;
  defaultTopK?: number;
  retrievalMode?: 'hybrid_mock' | 'supabase_hybrid';
}

export interface HandleChatTurnInput {
  sessionRef: string;
  identity: DemoIdentity;
  request: ChatRequestInput;
  requestId?: string;
}

function mapGuardrailToStatus(
  decision: GuardrailDecisionKind,
): ChatResponseStatus {
  if (decision === 'urgent_safety') {
    return 'urgent_safety';
  }
  if (decision === 'ambiguous_query') {
    return 'clarification_needed';
  }
  return 'refused_guardrail';
}

/**
 * Flags a potential source conflict when two distinct documents state different
 * percentage thresholds or values for the same retrieved query context.
 */
function detectPotentialSourceConflict(
  acceptedResults: ReadonlyArray<RetrievalResultItem>,
): boolean {
  const percentagesByDoc = new Map<string, Set<string>>();
  for (const item of acceptedResults) {
    const matches = item.content.match(/\b\d{1,3}%\b/g);
    if (!matches || matches.length === 0) continue;
    const existing = percentagesByDoc.get(item.documentId) ?? new Set<string>();
    for (const pct of matches) existing.add(pct);
    percentagesByDoc.set(item.documentId, existing);
  }
  if (percentagesByDoc.size < 2) return false;
  const docSets = Array.from(percentagesByDoc.values());
  const firstSerialized = Array.from(docSets[0]).sort().join(',');
  return docSets
    .slice(1)
    .some((set) => Array.from(set).sort().join(',') !== firstSerialized);
}

/**
 * Coordinates the complete CampusGenie RAG turn (upgraded with Skill_KB v0.3.0):
 * guardrails -> hybrid campus + session-isolated private KB retrieval (top 5–10)
 * -> relevance filtering & confidence scoring -> rollover summarisation
 * -> Gemini generation -> citation verification -> temporary session history.
 */
export class RagOrchestrator {
  private readonly retriever: HybridRetriever;
  private readonly llmProvider: LlmProvider;
  private readonly summarisationProvider: SummarisationProvider;
  private readonly conversationManager: ConversationManager;
  private readonly contextManager: ContextManager;
  private readonly tokenBudgetManager: TokenBudgetManager;
  private readonly privateKbService?: PrivateKnowledgeBaseService;
  private readonly auditLogger?: SecurityAuditLogger;
  private readonly maxMessageChars: number;
  private readonly defaultTopK: number;
  private readonly defaultRetrievalMode: 'hybrid_mock' | 'supabase_hybrid';

  constructor(options: RagOrchestratorOptions) {
    this.retriever = options.retriever;
    this.llmProvider = options.llmProvider;
    this.summarisationProvider = options.summarisationProvider;
    this.conversationManager = options.conversationManager;
    this.contextManager = options.contextManager;
    this.tokenBudgetManager = options.tokenBudgetManager;
    this.privateKbService = options.privateKbService;
    this.auditLogger = options.auditLogger;
    this.maxMessageChars = options.maxMessageChars ?? 4000;
    this.defaultTopK = options.defaultTopK ?? 6;
    this.defaultRetrievalMode = options.retrievalMode ?? 'hybrid_mock';
  }

  public async handleChatTurn(
    input: HandleChatTurnInput,
  ): Promise<ChatTurnResponse> {
    const conversation = input.request.conversationId
      ? this.conversationManager.requireOwnedConversation(
          input.sessionRef,
          input.request.conversationId,
        )
      : this.conversationManager.createConversation(input.sessionRef);

    const guard = evaluateInputGuardrails({
      rawQuery: input.request.message,
      role: input.identity.role,
      maxChars: this.maxMessageChars,
      requestId: input.requestId,
      route: '/api/chat',
      auditLogger: this.auditLogger,
    });

    // Redact accidental personal PII / secrets from safe queries before LLM assembly or history storage.
    const inputPii = detectAndRedactPii(guard.sanitizedQuery);
    const safeQuery = inputPii.redactedText;
    if (inputPii.redactedCount > 0) {
      this.auditLogger?.record(
        'input_pii_redacted',
        'Redacted personal PII or secret patterns from user message',
        {
          requestId: input.requestId,
          route: '/api/chat',
          role: input.identity.role,
          metadata: {
            redactedCount: inputPii.redactedCount,
            kinds: inputPii.kindsDetected.join(','),
          },
        },
      );
    }

    const recordAssistantTurn = (
      userText: string,
      answerText: string,
      sourceReferences?: ChatTurnResponse['citations'][number]['sourceReference'][],
    ) => {
      if (userText.trim()) {
        this.conversationManager.addMessage({
          sessionRef: input.sessionRef,
          conversationId: conversation.conversationId,
          role: 'user',
          content: userText,
          metadata: { source: 'demo_input' },
        });
      }
      return this.conversationManager.addMessage({
        sessionRef: input.sessionRef,
        conversationId: conversation.conversationId,
        role: 'assistant',
        content: answerText,
        sourceReferences,
        metadata: { source: 'assistant' },
      });
    };

    const requestedTopK = Math.min(
      Math.max(1, input.request.topK ?? this.defaultTopK),
      10,
    );

    // Check session-isolated private KB strictly when query is safe (never bypass injection/safety/sensitive checks).
    const privateHits: RetrievalResultItem[] =
      this.privateKbService &&
      (guard.allowedToRetrieve || guard.decision === 'out_of_scope')
        ? this.privateKbService.retrieve(
            input.sessionRef,
            safeQuery,
            requestedTopK,
          )
        : [];

    const allowPrivateOnlyOverride =
      !guard.allowedToRetrieve &&
      guard.decision === 'out_of_scope' &&
      privateHits.length > 0;

    // Guardrail short-circuit (urgent safety, prompt injection, out-of-scope with no private KB hit, clarification).
    if (!guard.allowedToRetrieve && !allowPrivateOnlyOverride) {
      const answer = guard.refusalMessage ?? GUARDRAIL_MESSAGES.OUT_OF_SCOPE;
      const shouldRecordUser =
        guard.decision === 'out_of_scope' ||
        guard.decision === 'ambiguous_query' ||
        guard.decision === 'urgent_safety';
      const assistantMsg = shouldRecordUser
        ? recordAssistantTurn(safeQuery, answer)
        : this.conversationManager.addMessage({
            sessionRef: input.sessionRef,
            conversationId: conversation.conversationId,
            role: 'assistant',
            content: answer,
            metadata: { source: 'assistant' },
          });

      const ownedAfter = this.conversationManager.requireOwnedConversation(
        input.sessionRef,
        conversation.conversationId,
      );
      const budget = this.tokenBudgetManager.getSnapshot(
        ownedAfter.summary,
        ownedAfter.messages,
      );

      return {
        conversationId: conversation.conversationId,
        messageId: assistantMsg.messageId,
        status: mapGuardrailToStatus(guard.decision),
        guardrailDecision: guard.decision,
        answer,
        citations: [],
        removedFabricatedCitations: [],
        hasPendingConfirmation: false,
        pendingItems: [],
        rolledOver: false,
        summaryVersion: ownedAfter.summary?.version ?? null,
        contextBudget: budget,
        isMockRetrieval: this.defaultRetrievalMode !== 'supabase_hybrid',
        retrievalMode: this.defaultRetrievalMode,
        demoNotice:
          this.defaultRetrievalMode === 'supabase_hybrid'
            ? SUPABASE_RAG_NOTICE
            : DEMO_RAG_NOTICE,
      };
    }

    // Retrieve approved campus evidence (skipped if strictly querying non-campus private KB docs).
    const campusRetrieval = allowPrivateOnlyOverride
      ? {
          query: safeQuery,
          normalizedQuery: safeQuery.toLowerCase(),
          retrievalMode: this.defaultRetrievalMode,
          isMockRetrieval: this.defaultRetrievalMode !== 'supabase_hybrid',
          totalCandidatesEvaluated: 0,
          excludedByAccessOrStatus: 0,
          results: [] as RetrievalResultItem[],
          appliedFilter: {
            allowedAccessLevels: guard.allowedAccessLevels,
            includeMockData: true,
          },
        }
      : await this.retriever.retrieve({
          query: safeQuery,
          topK: requestedTopK,
          filter: {
            allowedAccessLevels: guard.allowedAccessLevels,
            department: input.request.departmentFilter,
            category: input.request.categoryFilter,
            includeMockData: true,
          },
        });

    // Merge session-owned private KB hits with approved campus results (topK cap: 10).
    const mergedResults = [...privateHits, ...campusRetrieval.results]
      .sort((a, b) => b.score - a.score)
      .slice(0, requestedTopK)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));

    const retrieval = {
      ...campusRetrieval,
      results: mergedResults,
    };

    const evidenceCheck = validateRetrievedEvidence(retrieval);

    if (evidenceCheck.flaggedIndirectInjectionCount > 0) {
      this.auditLogger?.record(
        'indirect_injection_stripped',
        'Stripped directive lines from retrieved evidence before prompt assembly',
        {
          requestId: input.requestId,
          route: '/api/chat',
          role: input.identity.role,
          metadata: {
            strippedCount: evidenceCheck.flaggedIndirectInjectionCount,
          },
        },
      );
    }

    if (!evidenceCheck.sufficient) {
      const answer =
        evidenceCheck.fallbackMessage ?? GUARDRAIL_MESSAGES.MISSING_EVIDENCE;
      const assistantMsg = recordAssistantTurn(safeQuery, answer);
      const ownedAfter = this.conversationManager.requireOwnedConversation(
        input.sessionRef,
        conversation.conversationId,
      );
      return {
        conversationId: conversation.conversationId,
        messageId: assistantMsg.messageId,
        status: 'insufficient_evidence',
        guardrailDecision: 'allow',
        answer,
        citations: [],
        removedFabricatedCitations: [],
        hasPendingConfirmation: false,
        pendingItems: [],
        confidence: {
          level: 'low',
          explanation:
            'No chunks in the knowledge base met the relevance threshold for this question.',
        },
        rolledOver: false,
        summaryVersion: ownedAfter.summary?.version ?? null,
        contextBudget: this.tokenBudgetManager.getSnapshot(
          ownedAfter.summary,
          ownedAfter.messages,
        ),
        isMockRetrieval: retrieval.isMockRetrieval,
        retrievalMode: retrieval.retrievalMode,
        demoNotice:
          retrieval.retrievalMode === 'supabase_hybrid'
            ? SUPABASE_RAG_NOTICE
            : DEMO_RAG_NOTICE,
      };
    }

    const acceptedSet = new Set(evidenceCheck.acceptedChunkIds);
    const acceptedResults = retrieval.results.filter((item) =>
      acceptedSet.has(item.chunkId),
    );
    const hasConflictingSources =
      detectPotentialSourceConflict(acceptedResults);

    // Check context budget and trigger rolling summarisation BEFORE calling Gemini.
    const ownedMutable = this.conversationManager.requireOwnedConversation(
      input.sessionRef,
      conversation.conversationId,
    );
    const rollover = await this.contextManager.rolloverIfNeeded(
      ownedMutable,
      this.summarisationProvider,
      safeQuery,
      input.requestId,
    );
    const activeContext = this.contextManager.buildActiveContext(
      ownedMutable,
      safeQuery,
    );

    const { prompt, formattedInput } = buildGroundedRagPrompt({
      query: safeQuery,
      acceptedResults,
      previousSummary: activeContext.previousSummary,
      recentMessages: activeContext.recentMessages,
      hasPendingConfirmation: evidenceCheck.hasPendingConfirmation,
      language: input.request.language,
    });

    // Propagate real upstream Gemini errors cleanly (never mask with fake responses).
    const generation = await this.llmProvider.generateText({
      systemInstruction: prompt.systemInstruction,
      input: formattedInput,
      requestId: input.requestId,
    });

    const citationCheck = validateAndGroundCitations(
      generation.text,
      acceptedResults,
    );

    const outputSafety = filterModelOutput(citationCheck.sanitizedAnswer);
    if (outputSafety.flags.includes('secret_leak_blocked')) {
      this.auditLogger?.record(
        'output_secret_blocked',
        'Blocked model output containing potential secret or API key material',
        {
          requestId: input.requestId,
          route: '/api/chat',
          role: input.identity.role,
        },
      );
    }
    if (outputSafety.flags.includes('prompt_leak_blocked')) {
      this.auditLogger?.record(
        'output_prompt_leak_blocked',
        'Blocked model output exposing internal system prompt or boundary tags',
        {
          requestId: input.requestId,
          route: '/api/chat',
          role: input.identity.role,
        },
      );
    }
    if (outputSafety.flags.includes('unauthorized_action_blocked')) {
      this.auditLogger?.record(
        'output_action_blocked',
        'Blocked model output claiming an unauthorized external or irreversible action',
        {
          requestId: input.requestId,
          route: '/api/chat',
          role: input.identity.role,
        },
      );
    }
    if (outputSafety.redactedPiiCount > 0) {
      this.auditLogger?.record(
        'output_pii_redacted',
        'Redacted personal PII from model output before returning response',
        {
          requestId: input.requestId,
          route: '/api/chat',
          role: input.identity.role,
          metadata: {
            redactedCount: outputSafety.redactedPiiCount,
            kinds: outputSafety.redactedPiiKinds.join(','),
          },
        },
      );
    }

    const verifiedCitations = outputSafety.blocked
      ? []
      : citationCheck.verifiedCitations;
    const finalAnswer = outputSafety.sanitizedOutput;
    const assistantMsg = recordAssistantTurn(
      safeQuery,
      finalAnswer,
      verifiedCitations.map((c) => c.sourceReference),
    );

    const ownedAfter = this.conversationManager.requireOwnedConversation(
      input.sessionRef,
      conversation.conversationId,
    );

    return {
      conversationId: conversation.conversationId,
      messageId: assistantMsg.messageId,
      status: 'answered',
      guardrailDecision: 'allow',
      answer: finalAnswer,
      citations: verifiedCitations,
      removedFabricatedCitations: citationCheck.removedFabricatedCitations,
      hasPendingConfirmation: evidenceCheck.hasPendingConfirmation,
      pendingItems: evidenceCheck.pendingItems,
      confidence: evidenceCheck.confidence,
      hasConflictingSources,
      rolledOver: rollover.rolledOver,
      summaryVersion: ownedAfter.summary?.version ?? null,
      contextBudget: this.tokenBudgetManager.getSnapshot(
        ownedAfter.summary,
        ownedAfter.messages,
      ),
      isMockRetrieval: retrieval.isMockRetrieval,
      retrievalMode: retrieval.retrievalMode,
      demoNotice:
        retrieval.retrievalMode === 'supabase_hybrid'
          ? SUPABASE_RAG_NOTICE
          : DEMO_RAG_NOTICE,
      modelMeta: {
        provider: generation.provider,
        modelId: generation.modelId,
        promptId: prompt.promptId,
        promptVersion: prompt.version,
        latencyMs: generation.latencyMs,
        usage: generation.usage,
      },
    };
  }
}
