import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Mic, Square, Upload, X } from 'lucide-react';
import {
  ApiClientError,
  transcribeVoiceUpload,
} from '../../services/apiClient';
import type { SupportedLanguage } from '../../types/api';

interface VoiceInputModalProps {
  isOpen: boolean;
  sessionToken: string;
  language: SupportedLanguage;
  onClose: () => void;
  onInsertTranscript: (text: string, sendNow: boolean) => void;
  onAuthExpired: (message: string) => void;
}

const MAX_RECORDING_SECONDS = 120;

const ALLOWED_AUDIO_TYPES = new Set([
  'audio/webm',
  'audio/wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/ogg',
]);

const PREFERRED_RECORDER_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
];

type SupportedAudioMime =
  | 'audio/webm'
  | 'audio/wav'
  | 'audio/mpeg'
  | 'audio/mp3'
  | 'audio/mp4'
  | 'audio/ogg';

function normalizeMime(raw: string): SupportedAudioMime | null {
  const base = (raw.split(';')[0] ?? '').trim().toLowerCase();
  if (base === 'audio/x-m4a' || base === 'audio/m4a') {
    return 'audio/mp4';
  }
  if (base === 'audio/x-wav') {
    return 'audio/wav';
  }
  if (ALLOWED_AUDIO_TYPES.has(base)) {
    return base as SupportedAudioMime;
  }
  return null;
}

function pickRecorderMimeType(): string | undefined {
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof MediaRecorder.isTypeSupported !== 'function'
  ) {
    return undefined;
  }
  return PREFERRED_RECORDER_MIME_TYPES.find((mime) =>
    MediaRecorder.isTypeSupported(mime),
  );
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getMicrophoneErrorMessage(error: unknown): string {
  const name =
    error && typeof error === 'object' && 'name' in error
      ? String((error as { name?: unknown }).name)
      : '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Microphone permission was blocked. Allow microphone access in your browser site settings (or preview frame) and try again, or upload an audio clip.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was detected on this device. Connect a microphone or upload an audio clip instead.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your microphone is already in use by another app or tab. Close it and try again.';
  }
  if (name === 'SecurityError') {
    return 'Microphone access requires a secure (HTTPS) connection and browser permission. Upload an audio clip instead.';
  }
  return 'Could not access the microphone. Check browser permissions or upload an audio clip instead.';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read audio recording.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read audio recording.'));
    reader.readAsDataURL(blob);
  });
}

export function VoiceInputModal({
  isOpen,
  sessionToken,
  language,
  onClose,
  onInsertTranscript,
  onAuthExpired,
}: VoiceInputModalProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [privacyNote, setPrivacyNote] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelledRef = useRef(false);
  const transcriptBoxRef = useRef<HTMLTextAreaElement | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const resetAndStopMedia = () => {
    cancelledRef.current = true;
    clearTimer();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    recorderRef.current = null;
    stopStream();
    chunksRef.current = [];
  };

  const handleClose = () => {
    resetAndStopMedia();
    setIsRecording(false);
    setRecordingSeconds(0);
    setErrorMessage(null);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) {
      resetAndStopMedia();
      return;
    }

    cancelledRef.current = false;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      clearTimer();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      stopStream();
    };
  }, []);

  if (!isOpen) {
    return null;
  }

  const sendAudioForTranscription = async (blob: Blob, rawMime: string) => {
    const mime = normalizeMime(rawMime);
    if (!mime) {
      setErrorMessage(
        'Unsupported audio format. Use WebM, WAV, MP3, MP4/M4A, or OGG.',
      );
      return;
    }
    if (blob.size > 5 * 1024 * 1024) {
      setErrorMessage('Audio clip must be 5 MB or smaller.');
      return;
    }

    setIsTranscribing(true);
    setErrorMessage(null);
    try {
      const base64 = await blobToBase64(blob);
      const res = await transcribeVoiceUpload(sessionToken, {
        mimeType: mime,
        dataBase64: base64,
        languageHint: language,
      });
      setTranscript(res.transcription.transcript);
      setPrivacyNote(res.transcription.privacyNote);
      requestAnimationFrame(() => {
        transcriptBoxRef.current?.focus();
      });
    } catch (error: unknown) {
      if (error instanceof ApiClientError && error.statusCode === 401) {
        onAuthExpired('Your temporary demo session has expired.');
        return;
      }
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to transcribe audio recording.',
      );
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleStopRecording = () => {
    clearTimer();
    setIsRecording(false);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      stopStream();
    }
  };

  const handleStartRecording = async () => {
    setErrorMessage(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMessage(
        'Microphone recording is not supported in this browser. Upload an audio clip instead.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      if (cancelledRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      chunksRef.current = [];
      const selectedMime = pickRecorderMimeType();
      const recorder = selectedMime
        ? new MediaRecorder(stream, { mimeType: selectedMime })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        clearTimer();
        stopStream();
        const recordedMime = recorder.mimeType || selectedMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: recordedMime });
        chunksRef.current = [];
        recorderRef.current = null;
        if (cancelledRef.current) {
          return;
        }
        if (blob.size > 0) {
          void sendAudioForTranscription(blob, blob.type || recordedMime);
        } else {
          setErrorMessage(
            'No audio was captured. Speak closer to the microphone and try again.',
          );
        }
      };

      recorder.start();
      setRecordingSeconds(0);
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORDING_SECONDS) {
            handleStopRecording();
          }
          return next;
        });
      }, 1000);
    } catch (error: unknown) {
      stopStream();
      clearTimer();
      setIsRecording(false);
      setErrorMessage(getMicrophoneErrorMessage(error));
    }
  };

  const handleFileUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    void sendAudioForTranscription(file, file.type);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-input-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="voice-input-title"
            className="text-lg font-semibold text-[var(--color-ink)]"
          >
            Voice Input
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close voice input dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
          Record a campus question using your microphone or upload a short audio
          clip. Audio is transcribed temporarily and never saved on the server.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {!isRecording ? (
            <button
              type="button"
              disabled={isTranscribing}
              onClick={() => void handleStartRecording()}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-55"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span>Start recording</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStopRecording}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--color-danger-text)] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              <span
                className="h-2 w-2 animate-pulse rounded-full bg-white"
                aria-hidden="true"
              />
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Stop ({formatDuration(recordingSeconds)})</span>
            </button>
          )}

          <label className="flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload audio</span>
            <input
              type="file"
              accept="audio/webm,audio/wav,audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/ogg"
              onChange={handleFileUpload}
              className="sr-only"
            />
          </label>
        </div>

        {isRecording && (
          <p
            aria-live="polite"
            className="mt-3 text-xs text-[var(--color-ink-muted)]"
          >
            Listening from your microphone… {formatDuration(recordingSeconds)} /{' '}
            {formatDuration(MAX_RECORDING_SECONDS)}. Click Stop when finished.
          </p>
        )}

        {isTranscribing && (
          <p
            aria-live="polite"
            className="mt-3 text-xs text-[var(--color-ink-subtle)]"
          >
            Transcribing audio...
          </p>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3 py-2 text-xs text-[var(--color-danger-text)]"
          >
            {errorMessage}
          </div>
        )}

        <div className="mt-4">
          <label
            htmlFor="voice-transcript-box"
            className="block text-xs font-medium text-[var(--color-ink)]"
          >
            Review and edit transcript
          </label>
          <textarea
            ref={transcriptBoxRef}
            id="voice-transcript-box"
            rows={3}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Your transcript will appear here so you can check or edit it before sending..."
            className="mt-1.5 w-full rounded-lg border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-accent)] focus:outline-none"
          />
          {privacyNote && (
            <p className="mt-1 text-[11px] text-[var(--color-ink-subtle)]">
              {privacyNote}
            </p>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={!transcript.trim()}
            onClick={() => {
              onInsertTranscript(transcript.trim(), false);
              setTranscript('');
              setPrivacyNote(null);
              handleClose();
            }}
            className="min-h-[38px] whitespace-nowrap rounded-lg border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-hover)] disabled:opacity-50"
          >
            Insert into chat
          </button>
          <button
            type="button"
            disabled={!transcript.trim()}
            onClick={() => {
              onInsertTranscript(transcript.trim(), true);
              setTranscript('');
              setPrivacyNote(null);
              handleClose();
            }}
            className="min-h-[38px] whitespace-nowrap rounded-lg bg-[var(--color-accent)] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-50"
          >
            Send now
          </button>
        </div>
      </div>
    </div>
  );
}
