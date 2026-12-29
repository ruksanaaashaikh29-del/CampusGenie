import { useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertTriangle, ArrowUpRight, ImageUp, RotateCcw } from 'lucide-react';
import { ApiClientError, analyzeNoticeUpload } from '../../services/apiClient';
import type { NoticeAnalysisResult } from '../../types/api';

interface NoticeReaderViewProps {
  sessionToken: string;
  onAskFollowUp: (prompt: string) => void;
  onAuthExpired: (message: string) => void;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () =>
      reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

export function NoticeReaderView({
  sessionToken,
  onAskFollowUp,
  onAuthExpired,
}: NoticeReaderViewProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<NoticeAnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setErrorMessage(null);
    setAnalysis(null);
    if (!file) {
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setErrorMessage('Choose a PNG, JPEG, or WebP notice image.');
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrorMessage('Image must be 4 MB or smaller.');
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setQuestion('');
    setAnalysis(null);
    setErrorMessage(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedFile || !ALLOWED_IMAGE_TYPES.has(selectedFile.type)) {
      setErrorMessage('Select a PNG, JPEG, or WebP image first.');
      return;
    }
    setIsAnalyzing(true);
    setErrorMessage(null);
    try {
      const dataUrl = await readFileAsBase64(selectedFile);
      const res = await analyzeNoticeUpload(sessionToken, {
        mimeType: selectedFile.type as
          'image/png' | 'image/jpeg' | 'image/webp',
        dataBase64: dataUrl,
        question: question.trim() || undefined,
      });
      setAnalysis(res.analysis);
    } catch (error: unknown) {
      if (error instanceof ApiClientError && error.statusCode === 401) {
        onAuthExpired('Your temporary demo session has expired.');
        return;
      }
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to analyze the uploaded notice.',
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)] sm:text-3xl">
          Snap a Notice
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          Upload a campus notice photo (PNG, JPEG, or WebP up to 4 MB) to
          extract text and get a plain-language summary. Images are analyzed
          temporarily and never stored on the server.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-5"
        >
          <div>
            <label
              htmlFor="notice-file-input"
              className="block text-sm font-medium text-[var(--color-ink)]"
            >
              Notice image
            </label>
            <input
              id="notice-file-input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="mt-2 block w-full text-sm text-[var(--color-ink-muted)] file:mr-4 file:min-h-[38px] file:cursor-pointer file:rounded-lg file:border-0 file:bg-[var(--color-accent-soft)] file:px-4 file:py-2 file:text-xs file:font-medium file:text-[var(--color-accent)] hover:file:bg-cyan-100"
            />
          </div>

          {previewUrl ? (
            <div className="overflow-hidden rounded-lg border border-[var(--color-hairline)] bg-[var(--color-canvas)]">
              <img
                src={previewUrl}
                alt="Preview of uploaded campus notice"
                referrerPolicy="no-referrer"
                className="max-h-72 w-full object-contain"
              />
            </div>
          ) : (
            <div className="flex min-h-[160px] flex-col items-center justify-center rounded-lg border border-dashed border-[var(--color-hairline)] bg-[var(--color-canvas)] p-6 text-center text-xs text-[var(--color-ink-subtle)]">
              <ImageUp className="h-6 w-6 opacity-60" aria-hidden="true" />
              <p className="mt-2">
                Select a clear photo of a circular, timetable slip, or notice
                board announcement.
              </p>
            </div>
          )}

          <div>
            <label
              htmlFor="notice-question"
              className="block text-sm font-medium text-[var(--color-ink)]"
            >
              Optional question
            </label>
            <input
              id="notice-question"
              type="text"
              maxLength={400}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. What is the last date mentioned?"
              className="mt-1.5 min-h-[40px] w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 text-sm text-[var(--color-ink)] placeholder:text-slate-400 focus:border-[var(--color-accent)]"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--color-danger-text)]"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={!selectedFile || isAnalyzing}
              className="flex min-h-[42px] flex-1 items-center justify-center whitespace-nowrap rounded-lg bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isAnalyzing ? 'Analyzing notice...' : 'Explain notice'}
            </button>
            {(selectedFile || analysis) && (
              <button
                type="button"
                onClick={handleReset}
                className="flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--color-hairline)] bg-white px-3.5 py-2 text-sm font-medium text-[var(--color-ink-muted)] hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </form>

        <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-5">
          {!analysis ? (
            <div className="flex h-full min-h-[240px] flex-col justify-center text-sm text-[var(--color-ink-subtle)]">
              <p className="font-medium text-[var(--color-ink)]">
                Notice explanation appears here
              </p>
              <p className="mt-1.5 leading-relaxed">
                Uploaded notices are treated strictly as untrusted content and
                are not added to the official knowledge base without approval.
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-sm">
              <div
                role="note"
                className="flex items-start gap-2 rounded-lg border border-[var(--color-warn-border)] bg-[var(--color-warn-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-warn-text)]"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{analysis.ingestionNote}</span>
              </div>

              <div>
                <h2 className="text-sm font-semibold text-[var(--color-ink)]">
                  Summary explanation
                </h2>
                <p className="mt-1.5 leading-relaxed text-[var(--color-ink-muted)]">
                  {analysis.explanation}
                </p>
              </div>

              {analysis.keyPoints.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                    Key points
                  </h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[var(--color-ink-muted)]">
                    {analysis.keyPoints.map((pt, i) => (
                      <li key={`kp-${i}`}>{pt}</li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.warnings.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-warn-text)]">
                    Caution notes
                  </h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-[var(--color-warn-text)]">
                    {analysis.warnings.map((w, i) => (
                      <li key={`warn-${i}`}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                  Extracted text
                </h3>
                <pre className="mt-1.5 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[var(--color-hairline)] bg-[var(--color-canvas)] p-3 font-mono text-xs leading-relaxed text-[var(--color-ink-muted)]">
                  {analysis.extractedText || 'No readable text detected.'}
                </pre>
              </div>

              <button
                type="button"
                onClick={() =>
                  onAskFollowUp(
                    `Can you verify any related campus rule for this notice summary: ${analysis.explanation.slice(0, 260)}`,
                  )
                }
                className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]"
              >
                <span>Cross-check in chat</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
