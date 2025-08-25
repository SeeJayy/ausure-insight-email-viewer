import { defineManifest } from '@crxjs/vite-plugin';

import packageData from '../package.json';

const isDev = process.env.NODE_ENV === 'development';

export default defineManifest({
  manifest_version: 3,
  name: `${packageData.displayName || packageData.name}${
    isDev ? ` ➡️ Dev` : ''
  }`,
  version: packageData.version,
  description: packageData.description,
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  icons: {
    16: 'icon16.png',
    32: 'icon32.png',
    48: 'icon48.png',
    128: 'icon128.png',
  },
  host_permissions: ['https://ausure.insightbroking.com.au/*'],
  permissions: [],
  content_scripts: [
    {
      matches: ['https://ausure.insightbroking.com.au/*'],
      js: ['src/content/replaceMsgViewer.ts'],
      run_at: 'document_idle',
    },
  ],
  web_accessible_resources: [
    {
      resources: ['*.js', '*.css', 'public/*'],
      matches: ['<all_urls>'],
    },
    {
      resources: ['viewer.html', 'viewer.css', 'assets/*.js'],
      matches: ['https://ausure.insightbroking.com.au/*'],
    },
  ],
});
