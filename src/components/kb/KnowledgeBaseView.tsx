import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  Database,
  FileText,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ApiClientError,
  deleteKbDocument,
  ingestKbDocument,
  listKbDocuments,
  updateKbDocument,
} from '../../services/apiClient';
import type { KbDocumentItem, KbIndexStatus } from '../../types/api';
import { RagPipelinePanel } from './RagPipelinePanel';

interface KnowledgeBaseViewProps {
  sessionToken: string;
  onAskQuestion: (prompt: string) => void;
  onAuthExpired: () => void;
}

const ACCEPTED_EXTENSIONS = '.md,.markdown,.txt,.json,.csv,.html,.htm,.pdf';
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Not yet';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () =>
      reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export function KnowledgeBaseView({
  sessionToken,
  onAskQuestion,
  onAuthExpired,
}: KnowledgeBaseViewProps) {
  const [activeTab, setActiveTab] = useState<'documents' | 'pipeline'>(
    'documents',
  );
  const [documents, setDocuments] = useState<KbDocumentItem[]>([]);
  const [status, setStatus] = useState<KbIndexStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [pasteFilename, setPasteFilename] = useState('notes.md');
  const [pasteContent, setPasteContent] = useState('');
  const [updatingDoc, setUpdatingDoc] = useState<KbDocumentItem | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadDocuments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await listKbDocuments(sessionToken);
      setDocuments(res.documents);
      setStatus(res.indexStatus);
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        onAuthExpired();
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load your private knowledge base.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [sessionToken, onAuthExpired]);

  useEffect(() => {
    const controller = new AbortController();
    listKbDocuments(sessionToken, controller.signal)
      .then((res) => {
        setDocuments(res.documents);
        setStatus(res.indexStatus);
        setError(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiClientError && err.statusCode === 401) {
          onAuthExpired();
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load your private knowledge base.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [sessionToken, onAuthExpired]);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError(null);
    setNotice(null);

    if (file.size > MAX_UPLOAD_BYTES) {
      setError(
        'This file exceeds the 2.0 MB limit. Split it into smaller documents or upload plain text/Markdown.',
      );
      return;
    }

    setIsBusy(true);
    try {
      const contentBase64 = await readFileAsBase64(file);
      const res = updatingDoc
        ? await updateKbDocument(sessionToken, updatingDoc.documentId, {
            filename: file.name,
            contentBase64,
            title: updatingDoc.title,
          })
        : await ingestKbDocument(sessionToken, {
            filename: file.name,
            contentBase64,
          });

      setStatus(res.indexStatus);
      setNotice(
        updatingDoc
          ? `Updated "${res.document.name}" (v${res.document.version}, ${res.document.chunkCount} chunks indexed).`
          : `Added "${res.document.name}" (${res.document.chunkCount} chunks indexed).`,
      );
      setUpdatingDoc(null);
      await loadDocuments();
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        onAuthExpired();
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Unable to ingest document.',
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handlePasteSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const filename = pasteFilename.trim();
    const content = pasteContent.trim();
    if (!filename || !content) {
      setError('Enter both a filename (with extension) and document text.');
      return;
    }

    setIsBusy(true);
    try {
      const res = updatingDoc
        ? await updateKbDocument(sessionToken, updatingDoc.documentId, {
            filename,
            content,
            title: updatingDoc.title,
          })
        : await ingestKbDocument(sessionToken, {
            filename,
            content,
          });

      setStatus(res.indexStatus);
      setNotice(
        updatingDoc
          ? `Updated "${res.document.name}" (v${res.document.version}, ${res.document.chunkCount} chunks).`
          : `Added "${res.document.name}" (${res.document.chunkCount} chunks).`,
      );
      setPasteContent('');
      setUpdatingDoc(null);
      await loadDocuments();
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        onAuthExpired();
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Unable to save document text.',
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmRemove = async (documentId: string) => {
    setError(null);
    setNotice(null);
    setIsBusy(true);
    try {
      const res = await deleteKbDocument(sessionToken, documentId);
      setStatus(res.indexStatus);
      setConfirmRemoveId(null);
      setNotice('Document and all its indexed chunks were removed.');
      await loadDocuments();
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        onAuthExpired();
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Unable to remove document.',
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Private Knowledge Base
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Upload your own Markdown, TXT, JSON, CSV, HTML, or text-based PDF
            documents, or inspect and evaluate the RAG pipeline.
          </p>
        </div>
        {activeTab === 'documents' && (
          <button
            type="button"
            onClick={() => void loadDocuments()}
            disabled={isLoading || isBusy}
            className="flex min-h-[38px] items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)] disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        )}
      </div>

      {/* Sub-navigation */}
      <div
        className="mt-5 flex items-center gap-6 border-b border-[var(--color-hairline)]"
        role="tablist"
        aria-label="Knowledge Base sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'documents'}
          onClick={() => setActiveTab('documents')}
          className={`-mb-px min-h-[40px] border-b-2 px-1 pb-2 text-sm font-medium transition-colors ${
            activeTab === 'documents'
              ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
              : 'border-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
          }`}
        >
          Documents
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pipeline'}
          onClick={() => setActiveTab('pipeline')}
          className={`-mb-px min-h-[40px] border-b-2 px-1 pb-2 text-sm font-medium transition-colors ${
            activeTab === 'pipeline'
              ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
              : 'border-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
          }`}
        >
          Pipeline Studio
        </button>
      </div>

      {activeTab === 'pipeline' ? (
        <RagPipelinePanel
          sessionToken={sessionToken}
          onAuthExpired={onAuthExpired}
        />
      ) : (
        <>
          {/* Status KPI Strip */}
          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-4">
              <dt className="text-xs text-[var(--color-ink-subtle)]">
                Documents
              </dt>
              <dd className="mt-1 font-display text-xl font-bold tabular-nums text-[var(--color-ink)]">
                {status
                  ? `${status.totalDocuments} / ${status.maxDocuments}`
                  : '—'}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-4">
              <dt className="text-xs text-[var(--color-ink-subtle)]">
                Indexed chunks
              </dt>
              <dd className="mt-1 font-display text-xl font-bold tabular-nums text-[var(--color-ink)]">
                {status ? `${status.totalChunks} / ${status.maxChunks}` : '—'}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-4">
              <dt className="text-xs text-[var(--color-ink-subtle)]">
                Index size
              </dt>
              <dd className="mt-1 font-display text-xl font-bold tabular-nums text-[var(--color-ink)]">
                {status ? formatBytes(status.indexSizeBytes) : '—'}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-4">
              <dt className="text-xs text-[var(--color-ink-subtle)]">
                Last updated
              </dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums text-[var(--color-ink)]">
                {status ? formatDate(status.lastUpdatedAt) : '—'}
              </dd>
            </div>
          </dl>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-text)]"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mt-5 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-accent-soft)] px-4 py-3 text-sm text-[var(--color-ink)]"
            >
              {notice}
            </div>
          )}

          {/* Upload / Update Form */}
          <section className="mt-6 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--color-ink)]">
                  {updatingDoc
                    ? `Update "${updatingDoc.name}" (replaces all previous chunks)`
                    : 'Add a document'}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--color-ink-subtle)]">
                  Supported: .md, .txt, .json, .csv, .html, text-based .pdf ·
                  Max 2 MB per file
                </p>
              </div>

              <div className="flex items-center gap-2">
                {updatingDoc && (
                  <button
                    type="button"
                    onClick={() => setUpdatingDoc(null)}
                    className="min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-hover)]"
                  >
                    Cancel update
                  </button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_EXTENSIONS}
                  onChange={(e) => void handleFileChange(e)}
                  className="sr-only"
                  aria-label="Choose knowledge base file"
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[38px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--color-accent)] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {updatingDoc ? 'Upload replacement' : 'Upload file'}
                  </span>
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => void handlePasteSubmit(e)}
              className="mt-5 space-y-3 border-t border-[var(--color-hairline)] pt-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="kb-filename-input"
                    className="block text-xs font-medium text-[var(--color-ink)]"
                  >
                    Or paste text as filename
                  </label>
                  <input
                    id="kb-filename-input"
                    type="text"
                    value={pasteFilename}
                    onChange={(e) => setPasteFilename(e.target.value)}
                    placeholder="study-notes.md"
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="kb-content-input"
                    className="block text-xs font-medium text-[var(--color-ink)]"
                  >
                    Document content
                  </label>
                  <textarea
                    id="kb-content-input"
                    rows={3}
                    value={pasteContent}
                    onChange={(e) => setPasteContent(e.target.value)}
                    placeholder="# Heading&#10;Paste notes, policy text, JSON, CSV, or HTML here..."
                    className="mt-1 w-full resize-y rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isBusy || !pasteContent.trim()}
                  className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-4 py-1.5 text-xs font-medium text-[var(--color-ink)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] disabled:opacity-45"
                >
                  {isBusy
                    ? 'Indexing...'
                    : updatingDoc
                      ? 'Replace document'
                      : 'Add text to KB'}
                </button>
              </div>
            </form>
          </section>

          {/* Document List */}
          <section className="mt-6">
            <div className="flex items-center justify-between pb-3">
              <h2 className="font-display text-base font-semibold text-[var(--color-ink)]">
                Your indexed documents
              </h2>
              <span className="text-xs text-[var(--color-ink-subtle)]">
                Private to this session
              </span>
            </div>

            {isLoading ? (
              <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-6 text-center text-sm text-[var(--color-ink-muted)]">
                Loading documents...
              </div>
            ) : documents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--color-hairline)] bg-[var(--color-surface)]/60 p-8 text-center">
                <Database
                  className="mx-auto h-6 w-6 text-[var(--color-ink-subtle)]"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-medium text-[var(--color-ink)]">
                  No private documents yet
                </p>
                <p className="mt-1 text-xs text-[var(--color-ink-subtle)]">
                  Upload a file or paste notes above. CampusGenie will continue
                  answering from approved Northstar campus records in the
                  meantime.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {documents.map((doc) => (
                  <li
                    key={doc.documentId}
                    className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <FileText
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--color-ink)]">
                            {doc.name}
                          </p>
                          <p className="mt-0.5 text-xs tabular-nums text-[var(--color-ink-subtle)]">
                            {doc.format.toUpperCase()}
                            <span aria-hidden="true"> · </span>
                            {formatBytes(doc.sizeBytes)}
                            <span aria-hidden="true"> · </span>
                            {doc.chunkCount}{' '}
                            {doc.chunkCount === 1 ? 'chunk' : 'chunks'}
                            <span aria-hidden="true"> · </span>v{doc.version}
                            <span aria-hidden="true"> · </span>
                            {formatDate(doc.updatedAt)}
                          </p>
                          {doc.warnings.length > 0 && (
                            <p className="mt-1.5 text-xs text-[var(--color-warn-text)]">
                              {doc.warnings[0]}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onAskQuestion(`Summarize what "${doc.name}" says.`)
                          }
                          className="min-h-[34px] whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]"
                        >
                          Ask in chat
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setUpdatingDoc(doc);
                            setPasteFilename(doc.name);
                            setConfirmRemoveId(null);
                          }}
                          className="min-h-[34px] whitespace-nowrap rounded-lg border border-[var(--color-hairline)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]"
                        >
                          Update
                        </button>
                        {confirmRemoveId === doc.documentId ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(null)}
                              className="min-h-[34px] rounded-lg px-2 py-1 text-xs text-[var(--color-ink-muted)] hover:bg-[var(--color-hover)]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleConfirmRemove(doc.documentId)
                              }
                              className="min-h-[34px] rounded-lg bg-[var(--color-danger-text)] px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
                            >
                              Confirm remove
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmRemoveId(doc.documentId)}
                            aria-label={`Remove ${doc.name}`}
                            className="flex h-[34px] w-[34px] items-center justify-center rounded-lg text-[var(--color-ink-subtle)] hover:bg-[var(--color-danger-bg)] hover:text-[var(--color-danger-text)]"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
