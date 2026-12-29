import 'dotenv/config';
import { loadConfig } from '../config/env.js';
import {
  SupabaseChunkRepository,
  SupabaseDocumentRepository,
  SupabaseRestClient,
} from '../repositories/supabase/index.js';
import { GeminiEmbeddingProvider } from '../services/ai/geminiEmbeddingProvider.js';
import { ingestKnowledgeBaseToSupabase } from '../services/knowledgeBase/supabaseIngestor.js';

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  if (!config.supabase.url || !config.supabase.serviceRoleKey) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set before running ingestion.',
    );
  }
  if (!config.gemini.apiKey) {
    throw new Error(
      'GEMINI_API_KEY must be set before generating knowledge-base embeddings.',
    );
  }

  const client = new SupabaseRestClient({
    url: config.supabase.url,
    serviceRoleKey: config.supabase.serviceRoleKey,
    requestTimeoutMs: config.supabase.requestTimeoutMs,
  });
  const embeddingProvider = new GeminiEmbeddingProvider({
    config: config.gemini,
  });

  const summary = await ingestKnowledgeBaseToSupabase({
    documentRepository: new SupabaseDocumentRepository(client),
    chunkRepository: new SupabaseChunkRepository(client),
    embeddingProvider,
  });

  process.stdout.write(
    `${JSON.stringify(
      {
        status: 'ok',
        totalSources: summary.report.totalSources,
        ingestedCount: summary.report.ingestedCount,
        excludedEvaluationCount: summary.report.excludedEvaluationCount,
        failedCount: summary.report.failedCount,
        embeddingsGenerated: summary.embeddingsGenerated,
        chunksUpserted: summary.chunksUpserted,
      },
      null,
      2,
    )}\n`,
  );
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'Unexpected ingestion failure';
  process.stderr.write(`Ingestion failed: ${message}\n`);
  process.exit(1);
});
