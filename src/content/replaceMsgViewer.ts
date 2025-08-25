const TARGET = 'iframe[src^="/DocumentPreview/GetPreviewFrame"]';

const doubleDecode = (s: string) => {
  let decoded = s;
  try {
    decoded = decodeURIComponent(decoded);
    // eslint-disable-next-line no-empty
  } catch {}
  try {
    decoded = decodeURIComponent(decoded);
    // eslint-disable-next-line no-empty
  } catch {}
  return decoded;
};

function parseInnerUrl(src: string): URL | null {
  try {
    const outer = new URL(src, window.location.origin);
    const file = doubleDecode(outer.searchParams.get('file') || '');
    return new URL(file, window.location.origin);
  } catch {
    return null;
  }
}

function isEmailByHint(u: URL) {
  const path = u.pathname.toLowerCase();
  const search = u.search.toLowerCase();
  return (
    path.endsWith('.msg') ||
    path.endsWith('.eml') ||
    /\.msg(\b|$)/.test(search) ||
    /\.eml(\b|$)/.test(search)
  );
}

/** Build a clean DownloadDocument URL from a PreviewDocument URL (or from any inner URL with id+blobPointer) */
function toDownloadUrl(inner: URL): string | null {
  // Prefer explicit extraction: id + blobPointer
  const id = inner.searchParams.get('id');
  const blobPointer = inner.searchParams.get('blobPointer');
  if (!id || !blobPointer) return null;

  // Extract document type from the path (e.g., ClaimTaskDocument, ClientTaskDocument)
  const pathMatch = inner.pathname.match(/\/Services\/(\w+)\/PreviewDocument/);
  const documentType = pathMatch ? pathMatch[1] : 'ClaimTaskDocument'; // fallback to ClaimTaskDocument

  // Construct with URLSearchParams to ensure proper encoding of ":" etc.
  const dl = new URL(
    `/Services/${documentType}/DownloadDocument`,
    window.location.origin
  );
  dl.searchParams.set('id', id);
  dl.searchParams.set('blobPointer', blobPointer);

  return dl.toString();
}

function viewerUrl(fileUrl: string) {
  const u = new URL(chrome.runtime.getURL('viewer.html'));
  u.searchParams.set('fileUrl', fileUrl);
  return u.toString();
}

function swap(iframe: HTMLIFrameElement) {
  const inner = parseInnerUrl(iframe.src);
  if (!inner || !isEmailByHint(inner)) return;

  // Always direct the viewer to the true email download endpoint
  const downloadUrl = toDownloadUrl(inner) || inner.toString();

  const repl = document.createElement('iframe');
  repl.src = viewerUrl(downloadUrl);
  repl.style.width = '100%';
  repl.style.height = '100%';
  repl.title = 'Ausure INSIGHT Email Viewer';
  repl.className = iframe.className;
  if (iframe.id) repl.id = iframe.id;
  iframe.replaceWith(repl);
}

function scan(root: Node = document) {
  (root as Element).querySelectorAll<HTMLIFrameElement>(TARGET).forEach(swap);
}
scan();

new MutationObserver((muts) => {
  muts.forEach((m) => {
    m.addedNodes.forEach((n) => {
      if (n instanceof Element) {
        if (n.matches?.(TARGET)) {
          swap(n as HTMLIFrameElement);
        } else if (n.querySelector?.(TARGET)) {
          scan(n as Element);
        }
      }
    });
  });
}).observe(document.documentElement, { childList: true, subtree: true });
