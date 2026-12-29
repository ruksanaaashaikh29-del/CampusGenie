import { ValidationError } from '../../utils/errors.js';

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

const STRICT_BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Strips optional data-URL prefixes, validates strict base64 encoding,
 * and checks decoded byte length bounds.
 */
export function decodeValidatedBase64(
  rawInput: string,
  maxBytes: number,
  label: string,
): { cleanBase64: string; buffer: Buffer } {
  const withoutPrefix = rawInput.includes(',')
    ? (rawInput.split(',')[1] ?? '')
    : rawInput;
  const compact = withoutPrefix.replace(/\s+/g, '');

  if (
    !compact ||
    compact.length % 4 !== 0 ||
    !STRICT_BASE64_PATTERN.test(compact)
  ) {
    throw new ValidationError(`Invalid base64 payload for ${label}`);
  }

  const buffer = Buffer.from(compact, 'base64');
  if (buffer.byteLength === 0) {
    throw new ValidationError(`${label} payload cannot be empty`);
  }
  if (buffer.byteLength > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    throw new ValidationError(`${label} exceeds maximum size of ${maxMb} MB`);
  }

  return { cleanBase64: compact, buffer };
}

/**
 * Verifies real image magic bytes match the declared MIME type so spoofed
 * extensions or arbitrary files cannot be forwarded to Gemini.
 */
export function assertImageMagicBytes(
  buffer: Buffer,
  declaredMime: 'image/png' | 'image/jpeg' | 'image/webp',
): void {
  if (declaredMime === 'image/png') {
    const isPng =
      buffer.byteLength >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47;
    if (!isPng) {
      throw new ValidationError(
        'Uploaded image content does not match PNG file signature',
      );
    }
    return;
  }

  if (declaredMime === 'image/jpeg') {
    const isJpeg =
      buffer.byteLength >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;
    if (!isJpeg) {
      throw new ValidationError(
        'Uploaded image content does not match JPEG file signature',
      );
    }
    return;
  }

  if (declaredMime === 'image/webp') {
    const isWebp =
      buffer.byteLength >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!isWebp) {
      throw new ValidationError(
        'Uploaded image content does not match WEBP file signature',
      );
    }
  }
}

export function normalizeAudioMimeType(
  mime:
    | 'audio/webm'
    | 'audio/wav'
    | 'audio/mpeg'
    | 'audio/mp3'
    | 'audio/mp4'
    | 'audio/ogg',
): string {
  if (mime === 'audio/mpeg') {
    return 'audio/mp3';
  }
  return mime;
}
