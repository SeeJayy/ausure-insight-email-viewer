import DOMPurify from 'dompurify';
import { fileTypeFromBuffer } from 'file-type';

import { Attachment, InlineImageProcessResult } from './types';

export function safe(html: string): string {
  if (!DOMPurify?.sanitize) return html;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cfg: any = {
    ALLOW_DATA_ATTR: false,
    ADD_TAGS: ['img', 'div', 'pre'],
    ADD_ATTR: ['src', 'alt', 'style'],
    ALLOW_UNKNOWN_PROTOCOLS: true,
  };
  const out = DOMPurify.sanitize(html, cfg);
  return out as unknown as string;
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / k ** i).toFixed(1))} ${sizes[i]}`;
}

export function getFileExtension(filename: string): string {
  return filename.split('.').pop()?.toUpperCase().substring(0, 3) || 'FILE';
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const date = new Date(dateStr);
    return date.toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return dateStr;
  }
}

export function parseEmailAddress(email: string): {
  name: string;
  email: string;
} {
  if (!email) return { name: '', email: '' };

  const match =
    email.match(/^(.+?)\s*<(.+?)>$/) || email.match(/^"(.+?)"\s*<(.+?)>$/);
  if (match) {
    return { name: match[1].replace(/^"|"$/g, ''), email: match[2] };
  }

  if (email.includes('@')) {
    return { name: '', email };
  }

  return { name: email, email: '' };
}

export function formatEmailDisplay(name: string, email: string): string {
  if (name && email) {
    return `${name} <${email}>`;
  }
  if (email) {
    return email;
  }
  if (name) {
    return name;
  }
  return '';
}

export function isImageFile(filename: string): boolean {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext);
}

export function getImageContentType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'gif':
      return 'image/gif';
    case 'bmp':
      return 'image/bmp';
    case 'webp':
      return 'image/webp';
    default:
      return 'image/jpeg';
  }
}

export function inferContentType(
  filename: string,
  fallback: string = 'application/octet-stream'
): string {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if (['jpg', 'jpeg'].includes(ext)) return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'bmp') return 'image/bmp';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'txt') return 'text/plain';
  if (ext === 'html' || ext === 'htm') return 'text/html';
  if (ext === 'docx')
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (ext === 'doc') return 'application/msword';
  if (ext === 'xlsx')
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (ext === 'xls') return 'application/vnd.ms-excel';
  return fallback;
}

export function createImageDataUrl(
  content: Uint8Array,
  contentType: string
): string {
  const chunkSize = 8192;
  let binaryString = '';
  for (let i = 0; i < content.length; i += chunkSize) {
    const chunk = content.slice(i, i + chunkSize);
    binaryString += String.fromCharCode.apply(null, Array.from(chunk));
  }
  const base64 = btoa(binaryString);
  return `data:${contentType};base64,${base64}`;
}

function extractCidReferences(htmlContent: string): string[] {
  const cidPattern = /src=["']cid:([^"']+)["']/gi;
  const matches: string[] = [];
  let match: RegExpExecArray | null;
  // eslint-disable-next-line no-cond-assign
  while ((match = cidPattern.exec(htmlContent)) !== null) {
    matches.push(match[1]);
  }
  return matches;
}

export function processInlineImagesNormalized(
  htmlContent: string,
  attachments: Attachment[]
): InlineImageProcessResult {
  const cidReferences = extractCidReferences(htmlContent);
  const inlineImageCids = new Set<string>();
  let processedHtml = htmlContent;

  if (!cidReferences.length || !attachments.length) {
    return { processedHtml, inlineImageCids };
  }

  // Build a lookup by cleaned Content-ID
  const cidToAttachment = new Map<string, Attachment>();
  attachments.forEach((att) => {
    if (att.contentId) {
      const cleaned = att.contentId
        .replace(/^<|>$/g, '')
        .replace(/^<|>$/g, '')
        .replace(/^<|>$/g, '');
      cidToAttachment.set(cleaned, att);
    }
  });

  cidReferences.forEach((cid) => {
    const att = cidToAttachment.get(cid);
    if (att) {
      try {
        const dataUrl = createImageDataUrl(
          att.content,
          att.contentType || inferContentType(att.filename)
        );
        const cidPattern = new RegExp(
          `cid:${cid.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}`,
          'gi'
        );
        processedHtml = processedHtml.replace(cidPattern, dataUrl);
        inlineImageCids.add(cid);
      } catch (err) {
        // console.error(
        //   '[Email Viewer] Error creating data URL for inline image:',
        //   err,
        // );
      }
    }
  });

  return { processedHtml, inlineImageCids };
}

/**
 * Sniff content type by magic numbers when filename or declared type is missing/wrong.
 * Detects common types like PDF and images; falls back to inferContentType by filename, then provided fallback.
 */
export function sniffContentType(
  content: Uint8Array,
  filename?: string,
  fallback: string = 'application/octet-stream'
): string {
  // PDF: "%PDF-"
  if (content && content.length >= 5) {
    if (
      content[0] === 0x25 && // %
      content[1] === 0x50 && // P
      content[2] === 0x44 && // D
      content[3] === 0x46 && // F
      content[4] === 0x2d // -
    ) {
      return 'application/pdf';
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      content.length >= 8 &&
      content[0] === 0x89 &&
      content[1] === 0x50 &&
      content[2] === 0x4e &&
      content[3] === 0x47 &&
      content[4] === 0x0d &&
      content[5] === 0x0a &&
      content[6] === 0x1a &&
      content[7] === 0x0a
    ) {
      return 'image/png';
    }
    // JPEG: FF D8 FF
    if (
      content.length >= 3 &&
      content[0] === 0xff &&
      content[1] === 0xd8 &&
      content[2] === 0xff
    ) {
      return 'image/jpeg';
    }
    // GIF: "GIF87a" or "GIF89a"
    if (
      content.length >= 6 &&
      content[0] === 0x47 && // G
      content[1] === 0x49 && // I
      content[2] === 0x46 && // F
      content[3] === 0x38 && // 8
      (content[4] === 0x39 || content[4] === 0x37) && // 9 or 7
      content[5] === 0x61 // a
    ) {
      return 'image/gif';
    }
    // WEBP: "RIFF" .... "WEBP"
    if (
      content.length >= 12 &&
      content[0] === 0x52 && // R
      content[1] === 0x49 && // I
      content[2] === 0x46 && // F
      content[3] === 0x46 && // F
      content[8] === 0x57 && // W
      content[9] === 0x45 && // E
      content[10] === 0x42 && // B
      content[11] === 0x50 // P
    ) {
      return 'image/webp';
    }
  }

  if (filename) {
    const byName = inferContentType(filename, fallback);
    if (byName !== fallback) return byName;
  }
  return fallback;
}

/**
 * Enhanced file type detection using the file-type library with fallback to existing methods.
 * This function provides the most accurate file type detection by analyzing binary content.
 *
 * @param content - The file content as Uint8Array
 * @param filename - Optional filename for fallback detection
 * @param fallback - Fallback MIME type if detection fails
 * @returns The detected MIME type
 */
export async function detectFileType(
  content: Uint8Array,
  filename?: string,
  fallback: string = 'application/octet-stream'
): Promise<string> {
  try {
    // First, try the file-type library for accurate magic number detection
    const fileType = await fileTypeFromBuffer(content);
    if (fileType?.mime) {
      return fileType.mime;
    }
  } catch (error) {
    // console.warn('[File Type Detection] file-type library failed:', error);
  }

  // Fallback to existing sniffContentType function
  const sniffedType = sniffContentType(content, filename, fallback);
  if (sniffedType !== fallback) {
    return sniffedType;
  }

  // Final fallback to filename-based detection
  if (filename) {
    const byName = inferContentType(filename, fallback);
    if (byName !== fallback) {
      return byName;
    }
  }

  return fallback;
}

/**
 * Synchronous version of detectFileType for cases where async is not possible.
 * Uses existing sniffContentType and inferContentType functions.
 *
 * @param content - The file content as Uint8Array
 * @param filename - Optional filename for detection
 * @param fallback - Fallback MIME type if detection fails
 * @returns The detected MIME type
 */
export function detectFileTypeSync(
  content: Uint8Array,
  filename?: string,
  fallback: string = 'application/octet-stream'
): string {
  // Use existing sniffContentType function
  const sniffedType = sniffContentType(content, filename, fallback);
  if (sniffedType !== fallback) {
    return sniffedType;
  }

  // Fallback to filename-based detection
  if (filename) {
    const byName = inferContentType(filename, fallback);
    if (byName !== fallback) {
      return byName;
    }
  }

  return fallback;
}
