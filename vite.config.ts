import fs from 'fs';
import { resolve } from 'path';
import { crx } from '@crxjs/vite-plugin';
import { defineConfig, Plugin } from 'vite';

import manifest from './src/manifest';

function touchFile(filePath: string): void {
  const time = new Date();
  fs.utimesSync(filePath, time, time);
}

type TouchGlobalCSSPluginOptions = {
  cssFilePath: string;
  watchFiles: string[];
};

export function touchGlobalCSSPlugin({
  cssFilePath,
  watchFiles,
}: TouchGlobalCSSPluginOptions): Plugin {
  return {
    name: 'touch-global-css',
    configureServer(server) {
      server.watcher.on('change', (file) => {
        if (watchFiles.some((watchFile) => file.includes(watchFile))) {
          touchFile(cssFilePath);
        }
      });
    },
  };
}

function htmlTransformPlugin(): Plugin {
  return {
    name: 'html-transform',
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        // During build, replace .ts references with .js
        if (context.bundle) {
          return html.replace(
            '/src/pages/msg-viewer/main.ts',
            '/src/pages/msg-viewer/main.js'
          );
        }
        return html;
      },
    },
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    writeBundle(_options, _bundle) {
      // After build, remove duplicate viewer.html from public folder
      const publicViewerPath = resolve(__dirname, 'dist/public/viewer.html');
      if (fs.existsSync(publicViewerPath)) {
        fs.unlinkSync(publicViewerPath);
      }
      // Also remove the public directory if it's empty
      const publicDirPath = resolve(__dirname, 'dist/public');
      if (fs.existsSync(publicDirPath)) {
        try {
          const files = fs.readdirSync(publicDirPath);
          if (files.length === 0) {
            fs.rmdirSync(publicDirPath);
          }
        } catch (e) {
          // Directory might not be empty or have other issues, ignore
        }
      }

      // Fix the viewer.html script reference to point to the actual bundled file
      const viewerPath = resolve(__dirname, 'dist/viewer.html');
      if (fs.existsSync(viewerPath)) {
        let content = fs.readFileSync(viewerPath, 'utf8');

        // Find the actual viewer script file
        const assetsDir = resolve(__dirname, 'dist/assets');
        if (fs.existsSync(assetsDir)) {
          const files = fs.readdirSync(assetsDir);
          const viewerJsFile = files.find(
            (file) => file.startsWith('viewer-') && file.endsWith('.js')
          );

          if (viewerJsFile) {
            content = content.replace(
              '/src/pages/msg-viewer/main.ts',
              `/assets/${viewerJsFile}`
            );
            fs.writeFileSync(viewerPath, content);
          }
        }
      }
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    htmlTransformPlugin(),
    crx({
      manifest,
      contentScripts: {
        injectCss: true,
      },
    }),
  ],
  server: {
    cors: {
      origin: [/chrome-extension:\/\//],
    },
  },
  define: {
    'import.meta.env.DEV': JSON.stringify(
      process.env.NODE_ENV === 'development'
    ),
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
      '@utils': resolve(__dirname, './src/utils'),
      '@assets': resolve(__dirname, './src/assets'),
      buffer: 'buffer',
      process: 'process/browser',
    },
  },
  optimizeDeps: {
    include: ['buffer', 'process', '@kenjiuno/msgreader', 'postal-mime'],
  },
  build: {
    rollupOptions: {
      input: {
        viewer: resolve(__dirname, 'public/viewer.html'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          // Keep the original path structure for the msg viewer script
          if (chunkInfo.facadeModuleId?.includes('pages/msg-viewer/main')) {
            return 'src/pages/msg-viewer/main.js';
          }
          return 'assets/[name]-[hash].js';
        },
        assetFileNames: (assetInfo) => {
          if (
            assetInfo.name &&
            /\.(ttf|woff|woff2|eot)$/.test(assetInfo.name)
          ) {
            return 'assets/fonts/[name][extname]';
          }
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
});
