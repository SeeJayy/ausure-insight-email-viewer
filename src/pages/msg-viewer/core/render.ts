import { Email } from './types';
import {
  createImageDataUrl,
  detectFileTypeSync,
  formatDate,
  formatEmailDisplay,
  formatFileSize,
  getFileExtension,
  getImageContentType,
  isImageFile,
  processInlineImagesNormalized,
  safe,
} from './utils';

function h(el: Element | null, html: string) {
  // eslint-disable-next-line no-param-reassign
  if (el) el.innerHTML = html;
}
function t(el: Element | null, text: string) {
  // eslint-disable-next-line no-param-reassign
  if (el) el.textContent = text;
}

export default function renderEmail(email: Email): void {
  const subject = email.subject || '(no subject)';

  // Sender display
  const senderName = email.from?.name || '';
  const senderEmail = email.from?.email || '';
  const senderDisplay = formatEmailDisplay(senderName, senderEmail);

  // Date
  const date = formatDate(email.date || '');

  // Set header fields
  t(document.getElementById('msg-subject'), subject);
  t(document.getElementById('msg-from-name'), senderDisplay);
  t(document.getElementById('msg-from-email'), ''); // unified display in name
  t(document.getElementById('msg-date'), date);

  // Recipients
  const toRecipients = (email.to || []).map((r) =>
    formatEmailDisplay(r.name || '', r.email || '')
  );
  const ccRecipients = (email.cc || []).map((r) =>
    formatEmailDisplay(r.name || '', r.email || '')
  );
  const bccRecipients = (email.bcc || []).map((r) =>
    formatEmailDisplay(r.name || '', r.email || '')
  );

  t(document.getElementById('msg-to'), toRecipients.join('; '));

  const ccRow = document.getElementById('cc-row') as HTMLElement | null;
  if (ccRecipients.length > 0) {
    t(document.getElementById('msg-cc'), ccRecipients.join('; '));
    if (ccRow) ccRow.style.display = 'flex';
  } else if (ccRow) {
    ccRow.style.display = 'none';
  }

  const bccRow = document.getElementById('bcc-row') as HTMLElement | null;
  if (bccRecipients.length > 0) {
    t(document.getElementById('msg-bcc'), bccRecipients.join('; '));
    if (bccRow) bccRow.style.display = 'flex';
  } else if (bccRow) {
    bccRow.style.display = 'none';
  }

  // Attachments setup
  const attSection = document.getElementById('msg-atts');
  const attList = document.getElementById('att-list');
  const attCount = document.getElementById('att-count');
  const attachments = email.attachments || [];

  // Process inline images for HTML body
  const bodyEl = document.getElementById('msg-body');
  const bodyHtml = email.bodyHtml || '';
  const bodyText = email.bodyText || '';

  let processedHtml = '';
  let inlineImageCids = new Set<string>();

  if (bodyHtml) {
    const res = processInlineImagesNormalized(bodyHtml, attachments);
    processedHtml = res.processedHtml;
    inlineImageCids = res.inlineImageCids;
  }

  // For plain text emails, heuristics for signature-like images
  const shouldFilterSignatureImages = !bodyHtml && !!bodyText;
  const signatureImages: string[] = [];

  // Determine which attachments are file downloads (exclude inline images used in HTML)
  const fileAttachments = attachments.filter((att) => {
    try {
      const filename = att.filename || '';
      // Inline images (HTML emails) are excluded from the list
      if (
        att.contentId &&
        isImageFile(filename) &&
        inlineImageCids.has(att.contentId.replace(/^<|>$/g, ''))
      ) {
        return false;
      }

      // For plain text emails, filter likely signature images
      if (shouldFilterSignatureImages && isImageFile(filename)) {
        const sizeInKB = (att.size || att.content?.length || 0) / 1024;
        const isLikelySignature =
          sizeInKB < 35 ||
          filename.toLowerCase().includes('signature') ||
          filename.toLowerCase().includes('logo') ||
          filename.toLowerCase().includes('image');

        if (isLikelySignature) {
          try {
            const contentType =
              att.contentType || getImageContentType(filename);
            const dataUrl = createImageDataUrl(
              att.content || new Uint8Array(0),
              contentType
            );
            signatureImages.push(
              `<img src="${dataUrl}" alt="${filename}" style="max-width: 300px; height: auto; margin: 10px 0;" />`
            );
          } catch (e) {
            // console.error(
            //   '[Email Viewer] Error rendering signature image inline:',
            //   e
            // );
          }
          return false; // hide from attachment list
        }
      }

      return true;
    } catch {
      return true;
    }
  });

  // Render attachments if any
  if (fileAttachments.length > 0) {
    t(
      attCount,
      `${fileAttachments.length} attachment${fileAttachments.length > 1 ? 's' : ''}`
    );

    const attHtml = fileAttachments
      .map((att) => {
        try {
          const name = att.filename || 'attachment';
          const content = att.content || new Uint8Array(0);
          // Prefer declared type, else infer by name, then sniff by magic numbers (fix PDFs as octet-stream)
          let contentType = att.contentType || '';
          // console.log(
          //   '[render] Original contentType for',
          //   name,
          //   ':',
          //   contentType,
          // );

          // Check if this is actually a PDF by examining the content
          const isPdfByMagic =
            content.length >= 5 &&
            content[0] === 0x25 && // %
            content[1] === 0x50 && // P
            content[2] === 0x44 && // D
            content[3] === 0x46 && // F
            content[4] === 0x2d; // -

          if (!contentType || contentType === 'application/octet-stream') {
            // Use enhanced file type detection for better accuracy
            contentType = detectFileTypeSync(
              content,
              name,
              'application/octet-stream'
            );
            // console.log(
            //   '[render] Enhanced contentType for',
            //   name,
            //   ':',
            //   contentType,
            // );
          } else if (contentType === 'application/pdf' && !isPdfByMagic) {
            // Force detection if claimed to be PDF but doesn't have PDF magic numbers
            // console.log(
            //   '[render] Claimed PDF but no magic numbers, forcing detection for',
            //   name,
            // );
            contentType = detectFileTypeSync(
              content,
              name,
              'application/octet-stream'
            );
            // console.log(
            //   '[render] Forced detection result for',
            //   name,
            //   ':',
            //   contentType,
            // );
          }
          const size = formatFileSize(
            att.size || content.byteLength || content.length || 0
          );
          const extDisplay = getFileExtension(name);
          const ab = new ArrayBuffer(content.byteLength);
          new Uint8Array(ab).set(content);
          const blob = new Blob([ab], { type: contentType });
          const url = URL.createObjectURL(blob);

          return `
          <div class="attachment">
            <div class="attachment-icon-file">${extDisplay}</div>
            <div class="attachment-info">
              <a href="${url}" download="${name}" class="attachment-name" title="${name}">${name}</a>
              <div class="attachment-size">${size}</div>
            </div>
          </div>`;
        } catch (error) {
          // console.error(
          //   '[Email Viewer] Error processing attachment:',
          //   att,
          //   error,
          // );
          const name = att.filename || 'attachment';
          const extDisplay = getFileExtension(name);
          return `
          <div class="attachment">
            <div class="attachment-icon-file">${extDisplay}</div>
            <div class="attachment-info">
              <span class="attachment-name" title="Error loading attachment: ${error instanceof Error ? error.message : 'Unknown error'}">${name} (error)</span>
              <div class="attachment-size">Error</div>
            </div>
          </div>`;
        }
      })
      .join('');

    h(attList, attHtml);
    attSection?.removeAttribute('hidden');
  }

  // Render body
  if (processedHtml) {
    h(bodyEl, safe(processedHtml));
  } else if (bodyText) {
    let content = `<pre>${bodyText}</pre>`;
    if (signatureImages.length > 0) {
      content += `<div style="margin-top: 20px; border-top: 1px solid #ddd; padding-top: 10px;">${signatureImages.join(
        ''
      )}</div>`;
    }
    h(bodyEl, safe(content));
  } else {
    h(bodyEl, '<p><em>(No message content)</em></p>');
  }
}
