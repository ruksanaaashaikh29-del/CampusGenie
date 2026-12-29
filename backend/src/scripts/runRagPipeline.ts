import { MockChunkRepository } from '../repositories/mock/MockChunkRepository.js';
import { MockDocumentRepository } from '../repositories/mock/MockDocumentRepository.js';
import { ingestKnowledgeBase } from '../services/knowledgeBase/index.js';
import {
  runRagPipeline,
  type RagChunkStrategy,
  type RagPipelineAction,
} from '../services/ragPipeline/index.js';
import { HybridRetrievalService } from '../services/retrieval/index.js';
import type { ChunkMetadata } from '../types/knowledgeBase.js';

function parseArgs(argv: string[]): {
  action: RagPipelineAction;
  strategy?: RagChunkStrategy;
  chunkSize?: number;
  topK?: number;
  compareWithBaseline: boolean;
} {
  let action: RagPipelineAction = 'design';
  let strategy: RagChunkStrategy | undefined;
  let chunkSize: number | undefined;
  let topK: number | undefined;
  let compareWithBaseline = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--action' && argv[i + 1]) {
      const next = argv[i + 1];
      if (next === 'design' || next === 'chunk' || next === 'evaluate') {
        action = next;
      }
      i += 1;
    } else if (arg === '--strategy' && argv[i + 1]) {
      const next = argv[i + 1];
      if (
        next === 'fixed' ||
        next === 'recursive' ||
        next === 'semantic' ||
        next === 'document_aware'
      ) {
        strategy = next;
      }
      i += 1;
    } else if (arg === '--chunk-size' && argv[i + 1]) {
      const n = Number.parseInt(argv[i + 1], 10);
      if (Number.isFinite(n)) chunkSize = n;
      i += 1;
    } else if (arg === '--top-k' && argv[i + 1]) {
      const n = Number.parseInt(argv[i + 1], 10);
      if (Number.isFinite(n)) topK = n;
      i += 1;
    } else if (arg === '--baseline') {
      compareWithBaseline = true;
    }
  }

  return { action, strategy, chunkSize, topK, compareWithBaseline };
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  const documentRepository = new MockDocumentRepository([]);
  const chunkRepository = new MockChunkRepository([]);
  const chunkMetadata = new Map<string, ChunkMetadata>();

  await ingestKnowledgeBase({
    documentRepository,
    chunkRepository,
    chunkMetadataStore: chunkMetadata,
  });

  const retriever = new HybridRetrievalService({
    documentRepository,
    chunkRepository,
    chunkMetadata,
  });

  const result = await runRagPipeline(
    {
      action: opts.action,
      corpus: 'campus',
      strategy: opts.strategy,
      chunkSize: opts.chunkSize,
      topK: opts.topK ?? 5,
      compareWithBaseline: opts.compareWithBaseline,
      baselineTopK: 3,
    },
    { retriever },
  );

  process.stdout.write(`${result.formattedReport}\n`);
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'Unexpected CLI error';
  process.stderr.write(`Error: ${message}\n`);
  process.exitCode = 1;
});
