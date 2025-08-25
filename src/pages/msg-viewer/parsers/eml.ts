import PostalMime from 'postal-mime';

import { Address, Email, Attachment as NormalAttachment } from '../core/types';
import { detectFileType } from '../core/utils';

function toAddress(
  a?: { name?: string; address?: string } | null
): Address | undefined {
  if (!a) return undefined;
  const name = (a.name || '').trim();
  const email = (a.address || '').trim();
  if (!name && !email) return undefined;
  return { name: name || undefined, email: email || undefined };
}

function toAddressList(
  list?: Array<{ name?: string; address?: string }> | null
): Address[] {
  if (!Array.isArray(list)) return [];
  return list.map((a) => toAddress(a)).filter((x): x is Address => !!x);
}

export default async function parseEml(bytes: Uint8Array): Promise<Email> {
  const parser = new PostalMime();
  // Be permissive with typing to avoid name collisions and ensure browser compat
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mail: any = await parser.parse(bytes as any);

  const from = toAddress(mail?.from || undefined);
  const to = toAddressList(mail?.to || []);
  const cc = toAddressList(mail?.cc || []);
  const bcc = toAddressList(mail?.bcc || []);

  const attachments: NormalAttachment[] = await Promise.all(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (mail?.attachments || []).map(async (att: any) => {
      // Handle both ArrayBuffer and Uint8Array content from postal-mime
      let content: Uint8Array;
      if (att?.content instanceof ArrayBuffer) {
        content = new Uint8Array(att.content);
      } else if (att?.content instanceof Uint8Array) {
        content = att.content;
      } else {
        content = new Uint8Array(0);
      }

      const filename = att?.filename || 'attachment';

      // Enhanced file type detection: prefer declared type, then use magic number detection, finally fallback to filename
      let contentType: string = att?.contentType || att?.mimeType || '';
      if (!contentType || contentType === 'application/octet-stream') {
        // Use enhanced detection with file-type library for accurate MIME type detection
        contentType = await detectFileType(
          content,
          filename,
          'application/octet-stream'
        );
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const size = content.byteLength || (content as any)?.length || 0;
      // postal-mime may expose contentId or cid for inline parts
      const rawCid = att?.contentId ?? att?.cid;
      const contentId = rawCid
        ? String(rawCid).replace(/^<|>$/g, '')
        : undefined;

      return {
        filename,
        contentType,
        content,
        size,
        contentId,
      };
    })
  );

  // Normalize date to ISO if possible
  let date = '';
  if (mail?.date) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const d = new Date(mail.date as any);
      date = Number.isNaN(d.getTime()) ? String(mail.date) : d.toISOString();
    } catch {
      date = String(mail.date);
    }
  }

  const email: Email = {
    subject: mail?.subject || '(no subject)',
    date,
    from,
    to,
    cc,
    bcc,
    bodyHtml: mail?.html || undefined,
    bodyText: mail?.text || undefined,
    attachments,
  };

  return email;
}
