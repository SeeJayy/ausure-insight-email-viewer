export interface Address {
  name?: string;
  email?: string;
}

export interface Attachment {
  filename: string;
  contentType: string;
  content: Uint8Array;
  size: number;
  contentId?: string; // for inline CID images
}

export interface Email {
  subject: string;
  date?: string; // ISO or raw string; formatted by renderer
  from?: Address;
  to: Address[];
  cc: Address[];
  bcc: Address[];
  bodyHtml?: string;
  bodyText?: string;
  attachments: Attachment[];
}

export interface InlineImageProcessResult {
  processedHtml: string;
  inlineImageCids: Set<string>;
}
