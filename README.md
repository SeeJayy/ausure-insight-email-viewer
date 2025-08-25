# Ausure INSIGHT MSG Viewer

A Chrome extension that enhances the Ausure INSIGHT web application by providing a clean, Outlook-like interface for viewing Microsoft Outlook .MSG email files. The extension automatically replaces the default document preview with a custom viewer that can parse email content, display attachments, and provide downloadable files.

## Features

- **Automatic MSG Detection**: Automatically detects and replaces .MSG file previews in the Ausure INSIGHT application
- **Outlook-like Interface**: Clean, professional email viewer that matches Microsoft Outlook's design
- **Email Content Display**: Shows subject, sender, recipients (To/Cc/Bcc), date, and message body
- **Attachment Support**: Displays attachments with proper file icons, sizes, and download functionality
- **HTML & Text Support**: Renders both HTML and plain text email content with proper formatting
- **Security**: Uses DOMPurify for safe HTML rendering and client-side processing only
- **Dark Mode**: Automatically adapts to system dark/light mode preferences

## Technical Details

- **Target Domain**: `https://ausure.insightbroking.com.au/*`
- **Extension Type**: Manifest V3 Chrome Extension
- **Technologies**: TypeScript, Vite, @kenjiuno/msgreader, DOMPurify
- **Processing**: All .MSG parsing happens client-side for security

## Installation

1. Install dependencies:
   ```bash
   pnpm install
   ```

2. Build the extension:
   ```bash
   pnpm build
   ```

3. Load the extension in Chrome:
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" and select the `dist` folder

## Development

Start development server with hot reload:
```bash
pnpm dev
```

Run linting:
```bash
pnpm lint
```

## How It Works

1. **Content Script**: Monitors the Ausure INSIGHT web application for document preview iframes
2. **Detection**: Identifies .MSG files by URL patterns and file extensions
3. **Replacement**: Swaps the default preview iframe with a custom viewer
4. **Processing**: Downloads and parses the .MSG file using the @kenjiuno/msgreader library
5. **Display**: Renders the email content in an Outlook-like interface

## File Structure

- `src/content/replaceMsgViewer.ts` - Content script that handles iframe replacement
- `src/pages/msg-viewer/main.ts` - MSG file parser and renderer
- `public/viewer.html` - Custom email viewer HTML
- `public/viewer.css` - Outlook-style CSS
- `src/manifest.ts` - Chrome extension manifest configuration

## Browser Compatibility

- Chrome 88+ (Manifest V3 support required)
- Chromium-based browsers (Edge, Brave, etc.)

## License

This project is private and proprietary to Ausure.
