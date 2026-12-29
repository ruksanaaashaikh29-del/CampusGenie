import { GoogleGenAI } from '@google/genai';

/**
 * Creates a backend-only GoogleGenAI client with the required User-Agent header.
 * Never import this module from frontend source (`src/`).
 */
export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Creates a dedicated v1beta client for audio transcription (`gemini-3.5-transcribe`).
 */
export function createGeminiAudioClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}
