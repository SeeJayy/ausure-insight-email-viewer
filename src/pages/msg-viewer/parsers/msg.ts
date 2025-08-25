import MsgReaderAny from '@kenjiuno/msgreader';

import { Address, Attachment, Email } from '../core/types';
import { detectFileTypeSync } from '../core/utils';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const MsgReader = (MsgReaderAny as any).default || (MsgReaderAny as any);

export function isOleMsg(bytes: Uint8Array): boolean {
  const sig = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  if (bytes.length < sig.length) return false;
  // eslint-disable-next-line no-plusplus
  for (let i = 0; i < sig.length; i++) if (bytes[i] !== sig[i]) return false;
  return true;
}

function toAddress(name?: string, email?: string): Address | undefined {
  const n = (name || '').trim();
  const e = (email || '').trim();
  if (!n && !e) return undefined;
  return { name: n || undefined, email: e || undefined };
}

export function parseMsg(bytes: Uint8Array): Email {
  const reader = new MsgReader(bytes);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const parsed: any = reader.getFileData();

  // Sender: prefer SMTP address style fields
  const senderEmail =
    parsed.senderSmtpAddress ||
    parsed.creatorSMTPAddress ||
    parsed.lastModifierSMTPAddress ||
    parsed.senderEmail ||
    '';

  const from = toAddress(parsed.senderName || '', senderEmail);

  // Recipients
  const to: Address[] = [];
  const cc: Address[] = [];
  const bcc: Address[] = [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recips: any[] = Array.isArray(parsed.recipients)
    ? parsed.recipients
    : [];
  // eslint-disable-next-line no-restricted-syntax
  for (const r of recips) {
    // eslint-disable-next-line no-continue
    if (!r) continue;
    const name = r.name || '';
    const email = r.smtpAddress || r.email || '';
    const addr = toAddress(name, email);
    const typ = (r.type || r.recipType || 'to').toString().toLowerCase();
    // eslint-disable-next-line no-continue
    if (!addr) continue;
    if (typ === 'cc') cc.push(addr);
    else if (typ === 'bcc') bcc.push(addr);
    else to.push(addr);
  }

  // Body
  const bodyHtml: string | undefined =
    parsed.bodyHTML || parsed.bodyHtml || undefined;
  const bodyText: string | undefined =
    parsed.body || parsed.plainText || undefined;

  // Attachments (resolve actual bytes via reader.getAttachment)
  const attachments: Attachment[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const atts: any[] = Array.isArray(parsed.attachments)
    ? parsed.attachments
    : [];
  // eslint-disable-next-line no-restricted-syntax
  for (const att of atts) {
    try {
      const data = reader.getAttachment(att);
      const filename =
        data.fileName || att.fileName || att.name || 'attachment';
      const content: Uint8Array =
        (data.content as Uint8Array) || new Uint8Array(0);
      // Use enhanced file type detection with magic number analysis
      const contentType = detectFileTypeSync(
        content,
        filename,
        'application/octet-stream'
      );
      const contentId = att.pidContentId
        ? String(att.pidContentId).replace(/^<|>$/g, '')
        : undefined;

      attachments.push({
        filename,
        contentType,
        content,
        size: content.byteLength || content.length || 0,
        contentId,
      });
    } catch {
      // Skip problematic attachment entries silently
    }
  }

  const email: Email = {
    subject: parsed.subject || '(no subject)',
    date: parsed.date || '',
    from,
    to,
    cc,
    bcc,
    bodyHtml,
    bodyText,
    attachments,
  };

  return email;
}
