# Streaming Markdown Parser

A production-ready, zero-dependency streaming Markdown parser built in vanilla TypeScript. Designed for real-time rendering of LLM token streams with append-only DOM operations.

## Features

- **True Streaming**: Processes input character-by-character via `appendChunk()`
- **Append-Only DOM**: Never re-renders previously rendered nodes
- **Zero Dependencies**: Pure TypeScript with browser DOM APIs only
- **Text Selection**: Users can select text while content streams in
- **Optimistic Rendering**: Formatting applies immediately as markers are detected
- **Robust Chunking**: Handles partial markers split across chunk boundaries

## Supported Markdown Syntax

### Inline Formatting

| Syntax | Output |
|--------|--------|
| `` `code` `` | Inline code |
| `**bold**` | **Bold text** |
| `*italic*` | *Italic text* |

### Block Elements

| Syntax | Description |
|--------|-------------|
| `# H1` through `###### H6` | Headings (levels 1-6) |
| ` ``` ` | Fenced code blocks with optional language |
| `- item` / `* item` / `+ item` | Unordered lists |
| `1. item` | Ordered lists |

## Quick Start

```bash
# Install dependencies
npm install

# Start development (watches for changes)
npm run dev

# Build for production
npm run build
```

Then open `index.html` in your browser. No server required - it works with `file://` protocol.

## Usage

```typescript
import { StreamingMarkdownParser } from './MarkdownParser.js';

// Get your container element
const container = document.getElementById('output');

// Create parser instance
const parser = new StreamingMarkdownParser(container);

// Stream chunks as they arrive (e.g., from an LLM)
parser.appendChunk('# Hello ');
parser.appendChunk('**Wor');
parser.appendChunk('ld**\n\n');
parser.appendChunk('This is ');
parser.appendChunk('*streaming*!');

// Reset when done (optional)
parser.reset();
```

## Architecture

### State Machine Design

The parser uses a finite state machine with the following flags:

```typescript
interface ParserState {
  inCodeBlock: boolean;   // Inside fenced code block
  inInlineCode: boolean;  // Inside inline `code`
  inBold: boolean;        // Inside **bold**
  inItalic: boolean;      // Inside *italic*
}
```

Additional state tracking includes:

- **Line buffer**: Accumulates characters at line start for block-level detection
- **Pending buffer**: Holds ambiguous characters (e.g., single `*` waiting to see if `**`)
- **Inline stack**: Tracks nested formatting elements for proper closing

### Processing Pipeline

```
┌─────────────────────────────────────────────────────────────────────┐
│                         appendChunk(text)                           │
└─────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Combine with pending buffer                       │
└─────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
                    ┌──────────────┴──────────────┐
                    │      Current State?         │
                    └──────────────┬──────────────┘
           ┌───────────┬───────────┼───────────┬───────────┐
           ▼           ▼           ▼           ▼           ▼
      inCodeBlock  inInlineCode  atLineStart  (default)
           │           │           │           │
           ▼           ▼           ▼           ▼
     Process      Process      Detect      Process
     code block   inline code  block type  inline
     content      content                  content
           │           │           │           │
           └───────────┴───────────┴───────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      Append to DOM (append-only)                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Why Append-Only DOM?

1. **Performance**: No DOM diffing or re-rendering overhead
2. **User Experience**: Text selection remains stable during streaming
3. **Memory Efficiency**: No need to store/rebuild entire document
4. **Real-time Feel**: Each character appears immediately when processed

### DOM Structure

The parser creates semantic HTML elements:

```html
<!-- Paragraph with inline formatting -->
<p>
  Regular text
  <strong>bold text</strong>
  <em>italic text</em>
  <code>inline code</code>
</p>

<!-- Heading -->
<h2>Heading Text</h2>

<!-- Code block -->
<pre><code class="language-javascript">
function example() {
  return true;
}
</code></pre>

<!-- Lists -->
<ul>
  <li>Unordered item</li>
</ul>

<ol>
  <li>Ordered item</li>
</ol>
```

### Handling Edge Cases

#### Partial Markers Across Chunks

The parser correctly handles formatting markers split across chunks:

```typescript
parser.appendChunk('**bo');   // Opens <strong>, adds "bo"
parser.appendChunk('ld**');   // Adds "ld", closes </strong>
```

#### Ambiguous Markers

Single `*` could be italic or the start of bold `**`. The parser uses lookahead:

```typescript
// In processInlineContent:
if (char === '*') {
  if (nextChar === '*') {
    // Bold marker
    this.toggleBold();
    i += 2;
  } else {
    // Italic marker
    this.toggleItalic();
    i++;
  }
}
```

#### Code Block Detection

The parser tracks the exact number of opening backticks and requires matching closing:

```typescript
// ``` opens a 3-backtick block
// ```` opens a 4-backtick block
// Closing must match exactly
```

## Project Structure

```
streaming-markdown-parser/
├── src/
│   ├── MarkdownParser.ts    # Core streaming parser
│   └── index.ts             # Demo application bootstrap
├── dist/                    # Compiled JavaScript (generated)
├── index.html               # Demo UI
├── package.json
├── tsconfig.json
└── README.md
```

## API Reference

### `StreamingMarkdownParser`

#### Constructor

```typescript
constructor(container: HTMLElement)
```

Creates a new parser instance that will render into the specified container.

#### Methods

| Method | Description |
|--------|-------------|
| `appendChunk(chunk: string): void` | Process and render a chunk of Markdown |
| `reset(): void` | Clear output and reset parser state |
| `getState(): ParserFlags` | Get current parser state flags |

## Demo

The included demo (`index.html`) demonstrates:

- Streaming simulation with adjustable speed
- Intentionally awkward chunk boundaries
- Real-time chunk visualization
- Text selection during streaming

### Demo Controls

| Control | Action |
|---------|--------|
| **STREAM** | Start/pause streaming |
| **RESET** | Clear output and regenerate chunks |
| **Speed slider** | Adjust delay between chunks (10-200ms) |

## Performance Considerations

1. **No regex on full content**: Regex only used for line-start block detection
2. **Single-pass processing**: Each character processed exactly once
3. **Minimal allocations**: Reuses existing DOM nodes where possible
4. **No virtual DOM**: Direct DOM manipulation with browser APIs

## Browser Support

Requires ES2020+ support:

- Chrome 80+
- Firefox 74+
- Safari 13.1+
- Edge 80+

## License

MIT
