import renderEmail from './core/render';
import parseEml from './parsers/eml';
import { isOleMsg, parseMsg } from './parsers/msg';

const statusEl = document.getElementById('status');
const setStatus = (m: string) => {
  if (statusEl) statusEl.textContent = m;
  // console.log(`[Ausure Email Viewer] ${m}`);
};

const q = (k: string) =>
  new URLSearchParams(window.location.search).get(k) || '';
const h = (el: Element | null, html: string) => {
  // eslint-disable-next-line no-param-reassign
  if (el) el.innerHTML = html;
};

(async () => {
  try {
    const fileUrl = q('fileUrl');
    if (!fileUrl) {
      h(document.getElementById('msg-body'), '<em>No file URL.</em>');
      return;
    }

    setStatus?.('Fetching email via DownloadDocument…');
    const resp = await fetch(fileUrl, { credentials: 'include' });
    const buf = new Uint8Array(await resp.arrayBuffer());

    let email;
    if (isOleMsg(buf)) {
      setStatus?.('Parsing MSG…');
      email = parseMsg(buf);
    } else {
      setStatus?.('Parsing EML…');
      email = await parseEml(buf);
    }

    renderEmail(email);
    setStatus?.('OK');

    // Optional: reflect subject in title
    if (email?.subject) {
      document.title = `Ausure INSIGHT Email Viewer — ${email.subject}`;
    }
  } catch (e: unknown) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    // console.error('[Ausure Email Viewer] Failed to load/parse email:', e);
    setStatus('Failed to load email file');
    h(
      document.getElementById('msg-body'),
      `
      <div style="padding: 20px; text-align: center; color: #d32f2f;">
        <h3>Unable to Load Email</h3>
        <p>There was an error processing this email file.</p>
        <details style="margin-top: 16px; text-align: left; max-width: 500px; margin-left: auto; margin-right: auto;">
          <summary style="cursor: pointer; color: #666;">Technical Details</summary>
          <pre style="background: #f5f5f5; padding: 12px; border-radius: 4px; font-size: 12px; margin-top: 8px; overflow-x: auto;">${errorMessage}</pre>
        </details>
      </div>
    `
    );
  }
})();
