import { AiNotConfiguredError } from '../../utils/errors.js';
import type { SupportedLanguage } from '../../types/ai.js';
import type { LlmProvider } from '../ai/llmProvider.js';
import {
  decodeValidatedBase64,
  MAX_AUDIO_BYTES,
  normalizeAudioMimeType,
} from './mediaValidation.js';

export interface VoiceTranscriptionResult {
  transcript: string;
  languageHint: SupportedLanguage;
  modelId: string;
  privacyNote: string;
}

export interface TranscribeVoiceInput {
  mimeType:
    | 'audio/webm'
    | 'audio/wav'
    | 'audio/mpeg'
    | 'audio/mp3'
    | 'audio/mp4'
    | 'audio/ogg';
  dataBase64: string;
  languageHint?: SupportedLanguage;
  requestId?: string;
}

const LANGUAGE_NAMES: Record<SupportedLanguage, string> = {
  en: 'English',
  kn: 'Kannada',
  hi: 'Hindi',
};

export async function transcribeVoiceAudio(
  llmProvider: LlmProvider,
  input: TranscribeVoiceInput,
): Promise<VoiceTranscriptionResult> {
  const { cleanBase64 } = decodeValidatedBase64(
    input.dataBase64,
    MAX_AUDIO_BYTES,
    'Audio recording',
  );

  if (!llmProvider.generateWithMedia) {
    throw new AiNotConfiguredError(
      'Audio transcription provider is not configured on the server.',
    );
  }

  const languageHint = input.languageHint ?? 'en';
  const result = await llmProvider.generateWithMedia({
    modality: 'audio',
    mimeType: normalizeAudioMimeType(input.mimeType),
    dataBase64: cleanBase64,
    prompt: `Transcribe this student campus question accurately in ${LANGUAGE_NAMES[languageHint]} (or its spoken language). Output ONLY the plain transcript text with no extra commentary.`,
    modelOverride: 'gemini-3.5-transcribe',
    requestId: input.requestId,
  });

  return {
    transcript: result.text.trim(),
    languageHint,
    modelId: result.modelId,
    privacyNote:
      'Audio is processed transiently in memory for transcription and is not saved on the server. Review and edit the transcript before sending.',
  };
}
