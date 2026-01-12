/**
 * Demo Bootstrap for Streaming Markdown Parser
 *
 * This file sets up the demo UI and simulates LLM token streaming
 * by breaking markdown content into small chunks at intentionally
 * awkward boundaries to test the parser's robustness.
 */

import { StreamingMarkdownParser } from './MarkdownParser.js';

// ═══════════════════════════════════════════════════════════════════════════
// DEMO CONTENT - Intentionally breaks across formatting boundaries
// ═══════════════════════════════════════════════════════════════════════════

const DEMO_MARKDOWN = `# Welcome to Streaming Markdown

This is a **bold statement** and this is *italicized text* for emphasis.

## Features

Here's some \`inline code\` in a sentence.

### Code Block Example

\`\`\`javascript
function greet(name) {
  console.log("Hello, " + name + "!");
  return true;
}

greet("World");
\`\`\`

## Lists

### Unordered List

- First item with **bold** text
- Second item with *italic* text
- Third item with \`code\`

### Ordered List

1. Step one: Initialize the parser
2. Step two: Call \`appendChunk()\`
3. Step three: Watch the **magic** happen

## Mixed Formatting

This paragraph has **bold with *nested italic* inside** and more text.

### Another Code Block

\`\`\`typescript
interface User {
  name: string;
  age: number;
}

const user: User = {
  name: "Alice",
  age: 30
};
\`\`\`

## Conclusion

The streaming parser handles partial chunks **gracefully** even when formatting markers are split across multiple \`appendChunk()\` calls.

*Thank you for testing!*
`;

// ═══════════════════════════════════════════════════════════════════════════
// CHUNK SPLITTER - Intentionally creates awkward splits
// ═══════════════════════════════════════════════════════════════════════════

function createAwkwardChunks(text: string): string[] {
  const chunks: string[] = [];
  let i = 0;

  // Split at intentionally awkward positions:
  // - Middle of ** markers
  // - Middle of ``` markers
  // - Middle of words
  // - Random small chunks (1-8 chars)

  while (i < text.length) {
    // Vary chunk sizes to simulate real token streaming
    let chunkSize: number;

    // Sometimes split exactly at formatting markers
    const upcoming = text.slice(i, i + 10);

    if (upcoming.startsWith('**')) {
      // Split in middle of bold marker
      chunkSize = 1;
    } else if (upcoming.startsWith('```')) {
      // Split in middle of code fence
      chunkSize = Math.random() > 0.5 ? 1 : 2;
    } else if (upcoming.startsWith('`')) {
      // Sometimes split before/after single backtick
      chunkSize = Math.random() > 0.5 ? 1 : Math.floor(Math.random() * 5) + 1;
    } else if (upcoming.startsWith('*')) {
      // Split at italic marker
      chunkSize = 1;
    } else if (upcoming.startsWith('#')) {
      // Split at heading marker
      chunkSize = Math.floor(Math.random() * 3) + 1;
    } else {
      // Random chunk size between 1 and 12
      chunkSize = Math.floor(Math.random() * 12) + 1;
    }

    chunkSize = Math.min(chunkSize, text.length - i);
    chunks.push(text.slice(i, i + chunkSize));
    i += chunkSize;
  }

  return chunks;
}

// ═══════════════════════════════════════════════════════════════════════════
// DEMO APPLICATION
// ═══════════════════════════════════════════════════════════════════════════

class DemoApp {
  private parser: StreamingMarkdownParser;
  private container: HTMLElement;
  private streamButton: HTMLButtonElement;
  private resetButton: HTMLButtonElement;
  private speedSlider: HTMLInputElement;
  private speedLabel: HTMLElement;
  private statusDisplay: HTMLElement;
  private chunkDisplay: HTMLElement;

  private chunks: string[] = [];
  private currentChunkIndex: number = 0;
  private streamInterval: number | null = null;
  private isStreaming: boolean = false;

  constructor() {
    // Get DOM elements
    this.container = document.getElementById('output') as HTMLElement;
    this.streamButton = document.getElementById('stream-btn') as HTMLButtonElement;
    this.resetButton = document.getElementById('reset-btn') as HTMLButtonElement;
    this.speedSlider = document.getElementById('speed-slider') as HTMLInputElement;
    this.speedLabel = document.getElementById('speed-label') as HTMLElement;
    this.statusDisplay = document.getElementById('status') as HTMLElement;
    this.chunkDisplay = document.getElementById('chunk-display') as HTMLElement;

    // Initialize parser
    this.parser = new StreamingMarkdownParser(this.container);

    // Prepare chunks
    this.chunks = createAwkwardChunks(DEMO_MARKDOWN);

    // Set up event listeners
    this.streamButton.addEventListener('click', () => this.toggleStream());
    this.resetButton.addEventListener('click', () => this.reset());
    this.speedSlider.addEventListener('input', () => this.updateSpeed());

    // Initial speed label
    this.updateSpeedLabel();

    // Initial status
    this.updateStatus('Ready to stream');
  }

  private toggleStream(): void {
    if (this.isStreaming) {
      this.pauseStream();
    } else {
      this.startStream();
    }
  }

  private startStream(): void {
    if (this.currentChunkIndex >= this.chunks.length) {
      // Reset if we've finished
      this.currentChunkIndex = 0;
      this.parser.reset();
    }

    this.isStreaming = true;
    this.streamButton.textContent = 'PAUSE';
    this.streamButton.classList.add('streaming');
    this.updateStatus('Streaming...');

    const speed = parseInt(this.speedSlider.value, 10);

    this.streamInterval = window.setInterval(() => {
      if (this.currentChunkIndex >= this.chunks.length) {
        this.finishStream();
        return;
      }

      const chunk = this.chunks[this.currentChunkIndex];
      this.parser.appendChunk(chunk);

      // Display current chunk (escaped for visibility)
      this.displayChunk(chunk);

      this.currentChunkIndex++;
      this.updateStatus(`Streaming... (${this.currentChunkIndex}/${this.chunks.length})`);
    }, speed);
  }

  private pauseStream(): void {
    this.isStreaming = false;
    this.streamButton.textContent = 'RESUME';
    this.streamButton.classList.remove('streaming');

    if (this.streamInterval !== null) {
      clearInterval(this.streamInterval);
      this.streamInterval = null;
    }

    this.updateStatus(`Paused (${this.currentChunkIndex}/${this.chunks.length})`);
  }

  private finishStream(): void {
    this.isStreaming = false;
    this.streamButton.textContent = 'STREAM';
    this.streamButton.classList.remove('streaming');

    if (this.streamInterval !== null) {
      clearInterval(this.streamInterval);
      this.streamInterval = null;
    }

    this.updateStatus('Complete!');
    this.chunkDisplay.textContent = '(finished)';
  }

  private reset(): void {
    // Stop any ongoing stream
    if (this.streamInterval !== null) {
      clearInterval(this.streamInterval);
      this.streamInterval = null;
    }

    this.isStreaming = false;
    this.currentChunkIndex = 0;
    this.streamButton.textContent = 'STREAM';
    this.streamButton.classList.remove('streaming');

    // Reset parser and regenerate chunks (for different random splits)
    this.parser.reset();
    this.chunks = createAwkwardChunks(DEMO_MARKDOWN);

    this.updateStatus('Reset - Ready to stream');
    this.chunkDisplay.textContent = '(waiting)';
  }

  private updateSpeed(): void {
    this.updateSpeedLabel();

    // If currently streaming, restart with new speed
    if (this.isStreaming && this.streamInterval !== null) {
      clearInterval(this.streamInterval);
      const speed = parseInt(this.speedSlider.value, 10);
      this.streamInterval = window.setInterval(() => {
        if (this.currentChunkIndex >= this.chunks.length) {
          this.finishStream();
          return;
        }

        const chunk = this.chunks[this.currentChunkIndex];
        this.parser.appendChunk(chunk);
        this.displayChunk(chunk);
        this.currentChunkIndex++;
        this.updateStatus(`Streaming... (${this.currentChunkIndex}/${this.chunks.length})`);
      }, speed);
    }
  }

  private updateSpeedLabel(): void {
    const speed = parseInt(this.speedSlider.value, 10);
    this.speedLabel.textContent = `${speed}ms`;
  }

  private updateStatus(status: string): void {
    this.statusDisplay.textContent = status;
  }

  private displayChunk(chunk: string): void {
    // Escape special characters for display
    const escaped = chunk
      .replace(/\n/g, '\\n')
      .replace(/\t/g, '\\t')
      .replace(/\r/g, '\\r');

    this.chunkDisplay.textContent = `"${escaped}"`;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// INITIALIZE ON DOM READY
// ═══════════════════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
  new DemoApp();
});
