/**
 * StreamingMarkdownParser
 *
 * A streaming Markdown parser that processes input character by character,
 * rendering output incrementally using append-only DOM operations.
 *
 * Supports: headings, bold, italic, inline code, code blocks, and lists.
 */
export class StreamingMarkdownParser {
    constructor(container) {
        // ═══════════════════════════════════════════════════════════════════════════
        // STATE FLAGS
        // ═══════════════════════════════════════════════════════════════════════════
        this.inCodeBlock = false;
        this.inInlineCode = false;
        this.inBold = false;
        this.inItalic = false;
        // ═══════════════════════════════════════════════════════════════════════════
        // BUFFERS AND PENDING STATE
        // ═══════════════════════════════════════════════════════════════════════════
        // Pending characters for ambiguous multi-character markers
        this.pending = '';
        // Line buffer for detecting block-level syntax at line start
        this.lineBuffer = '';
        // Whether we're at the start of a new line (for block detection)
        this.atLineStart = true;
        // ═══════════════════════════════════════════════════════════════════════════
        // CODE BLOCK STATE
        // ═══════════════════════════════════════════════════════════════════════════
        this.codeBlockElement = null;
        this.codeBlockCodeElement = null;
        this.codeBlockLanguage = '';
        this.codeBlockBacktickCount = 0;
        this.potentialCodeBlockEnd = '';
        // ═══════════════════════════════════════════════════════════════════════════
        // LIST STATE
        // ═══════════════════════════════════════════════════════════════════════════
        this.currentList = null;
        this.currentListItem = null;
        this.listType = null;
        // ═══════════════════════════════════════════════════════════════════════════
        // CURRENT ELEMENTS (for append-only operations)
        // ═══════════════════════════════════════════════════════════════════════════
        // The current text node we're appending characters to
        this.currentTextNode = null;
        // Stack of inline formatting elements (for nesting)
        this.inlineStack = [];
        // Current block-level element (paragraph, heading, list item, etc.)
        this.currentBlockElement = null;
        // ═══════════════════════════════════════════════════════════════════════════
        // HEADING STATE
        // ═══════════════════════════════════════════════════════════════════════════
        this.headingLevel = 0;
        this.container = container;
    }
    /**
     * Main API: Append a chunk of text to be parsed and rendered.
     * Handles partial chunks that may break across formatting boundaries.
     */
    appendChunk(chunk) {
        // Combine pending characters with new chunk
        const text = this.pending + chunk;
        this.pending = '';
        let i = 0;
        while (i < text.length) {
            const remaining = text.slice(i);
            if (this.inCodeBlock) {
                // Inside a code block - look for closing ```
                i += this.processCodeBlockContent(remaining);
            }
            else if (this.inInlineCode) {
                // Inside inline code - look for closing `
                i += this.processInlineCodeContent(remaining);
            }
            else if (this.atLineStart) {
                // At the start of a line - detect block-level syntax
                const result = this.processLineStart(remaining);
                i += result;
            }
            else {
                // Normal inline content
                i += this.processInlineContent(remaining);
            }
        }
    }
    /**
     * Get current parser state flags (useful for debugging)
     */
    getState() {
        return {
            inCodeBlock: this.inCodeBlock,
            inInlineCode: this.inInlineCode,
            inBold: this.inBold,
            inItalic: this.inItalic,
        };
    }
    /**
     * Reset the parser to initial state and clear the container
     */
    reset() {
        this.container.innerHTML = '';
        this.inCodeBlock = false;
        this.inInlineCode = false;
        this.inBold = false;
        this.inItalic = false;
        this.pending = '';
        this.lineBuffer = '';
        this.atLineStart = true;
        this.codeBlockElement = null;
        this.codeBlockCodeElement = null;
        this.codeBlockLanguage = '';
        this.codeBlockBacktickCount = 0;
        this.potentialCodeBlockEnd = '';
        this.currentList = null;
        this.currentListItem = null;
        this.listType = null;
        this.currentTextNode = null;
        this.inlineStack = [];
        this.currentBlockElement = null;
        this.headingLevel = 0;
    }
    // ═══════════════════════════════════════════════════════════════════════════
    // LINE START PROCESSING (Block-level detection)
    // ═══════════════════════════════════════════════════════════════════════════
    processLineStart(text) {
        let i = 0;
        // Buffer characters until we can determine the block type
        while (i < text.length) {
            const char = text[i];
            // Check for newline at very start (empty line)
            if (this.lineBuffer === '' && char === '\n') {
                this.finalizeCurrentBlock();
                i++;
                continue;
            }
            // Accumulate line buffer
            this.lineBuffer += char;
            i++;
            // Check for code block start (```)
            if (this.lineBuffer.match(/^`{3,}$/)) {
                // Wait for more backticks or a non-backtick
                if (i < text.length && text[i] === '`') {
                    continue;
                }
                // Could still be building language identifier
                if (i < text.length && text[i] !== '\n') {
                    continue;
                }
            }
            // Check if we have enough to determine block type
            const blockType = this.detectBlockType(this.lineBuffer, i < text.length ? text[i] : null);
            if (blockType !== null) {
                this.handleBlockStart(blockType);
                this.lineBuffer = '';
                this.atLineStart = false;
                break;
            }
            // If we hit a newline, we have a complete line to evaluate
            if (char === '\n') {
                // It's just a regular line, treat as paragraph
                this.handleBlockStart({ type: 'paragraph', content: this.lineBuffer.slice(0, -1) });
                this.lineBuffer = '';
                this.atLineStart = true;
                // Process the content we accumulated
                return i;
            }
        }
        // If we're at end of text and still buffering, keep pending
        if (this.lineBuffer !== '' && this.atLineStart) {
            // Check if we can make a decision
            const blockType = this.detectBlockType(this.lineBuffer, null);
            if (blockType !== null) {
                this.handleBlockStart(blockType);
                this.lineBuffer = '';
                this.atLineStart = false;
            }
            else {
                // Keep the line buffer pending for more input
                this.pending = this.lineBuffer;
                this.lineBuffer = '';
            }
        }
        return i;
    }
    detectBlockType(buffer, nextChar) {
        // Code block: ``` or ````+
        const codeBlockMatch = buffer.match(/^(`{3,})(.*)$/);
        if (codeBlockMatch) {
            const backticks = codeBlockMatch[1];
            const rest = codeBlockMatch[2];
            // If we have a newline, the rest is the language
            if (rest.endsWith('\n') || nextChar === '\n' || nextChar === null) {
                return {
                    type: 'codeblock',
                    backtickCount: backticks.length,
                    language: rest.replace('\n', '').trim()
                };
            }
            // Keep buffering for language identifier
            if (nextChar !== null) {
                return null;
            }
        }
        // Heading: # ## ### etc.
        const headingMatch = buffer.match(/^(#{1,6})\s(.*)$/);
        if (headingMatch) {
            return {
                type: 'heading',
                level: headingMatch[1].length,
                content: headingMatch[2]
            };
        }
        // Heading without content yet but with space
        const headingPendingMatch = buffer.match(/^(#{1,6})\s$/);
        if (headingPendingMatch) {
            return {
                type: 'heading',
                level: headingPendingMatch[1].length,
                content: ''
            };
        }
        // Unordered list: - * +
        const ulMatch = buffer.match(/^([-*+])\s(.*)$/);
        if (ulMatch) {
            return {
                type: 'ul',
                content: ulMatch[2]
            };
        }
        const ulPendingMatch = buffer.match(/^([-*+])\s$/);
        if (ulPendingMatch) {
            return {
                type: 'ul',
                content: ''
            };
        }
        // Ordered list: 1. 2. etc.
        const olMatch = buffer.match(/^(\d+)\.\s(.*)$/);
        if (olMatch) {
            return {
                type: 'ol',
                number: parseInt(olMatch[1], 10),
                content: olMatch[2]
            };
        }
        const olPendingMatch = buffer.match(/^(\d+)\.\s$/);
        if (olPendingMatch) {
            return {
                type: 'ol',
                number: parseInt(olPendingMatch[1], 10),
                content: ''
            };
        }
        // If we have a character that can't start a block, it's a paragraph
        if (buffer.length > 0 && !buffer.match(/^[#\-*+`\d]/)) {
            return {
                type: 'paragraph',
                content: buffer
            };
        }
        // Special case: single # without space isn't a heading
        if (buffer.match(/^#{1,6}[^#\s]/)) {
            return {
                type: 'paragraph',
                content: buffer
            };
        }
        // Single digit without period isn't a list
        if (buffer.match(/^\d+[^\d.]/)) {
            return {
                type: 'paragraph',
                content: buffer
            };
        }
        // -, *, + without space is not a list item
        if (buffer.match(/^[-*+][^\s]/)) {
            return {
                type: 'paragraph',
                content: buffer
            };
        }
        return null;
    }
    handleBlockStart(block) {
        switch (block.type) {
            case 'codeblock':
                this.startCodeBlock(block.backtickCount, block.language || '');
                break;
            case 'heading':
                this.finalizeCurrentBlock();
                this.startHeading(block.level, block.content);
                break;
            case 'ul':
                this.startUnorderedListItem(block.content);
                break;
            case 'ol':
                this.startOrderedListItem(block.number, block.content);
                break;
            case 'paragraph':
                this.startParagraph(block.content);
                break;
        }
    }
    // ═══════════════════════════════════════════════════════════════════════════
    // CODE BLOCK HANDLING
    // ═══════════════════════════════════════════════════════════════════════════
    startCodeBlock(backtickCount, language) {
        this.finalizeCurrentBlock();
        this.inCodeBlock = true;
        this.codeBlockBacktickCount = backtickCount;
        this.codeBlockLanguage = language;
        this.potentialCodeBlockEnd = '';
        // Create <pre><code> structure
        this.codeBlockElement = document.createElement('pre');
        this.codeBlockCodeElement = document.createElement('code');
        if (language) {
            this.codeBlockCodeElement.className = `language-${language}`;
        }
        this.codeBlockElement.appendChild(this.codeBlockCodeElement);
        this.container.appendChild(this.codeBlockElement);
        // Create text node for code content
        this.currentTextNode = document.createTextNode('');
        this.codeBlockCodeElement.appendChild(this.currentTextNode);
    }
    processCodeBlockContent(text) {
        let i = 0;
        while (i < text.length) {
            const char = text[i];
            // Track potential closing backticks at line start
            if (this.potentialCodeBlockEnd !== '' || (char === '`' && (i === 0 || text[i - 1] === '\n'))) {
                this.potentialCodeBlockEnd += char;
                i++;
                // Check if this could be our closing marker
                const expectedClose = '`'.repeat(this.codeBlockBacktickCount);
                if (this.potentialCodeBlockEnd === expectedClose) {
                    // Check if followed by newline or end of input
                    if (i >= text.length || text[i] === '\n') {
                        // End of code block
                        this.endCodeBlock();
                        if (i < text.length && text[i] === '\n') {
                            i++; // Consume the newline
                        }
                        return i;
                    }
                }
                // If we've accumulated more than the expected backticks or a non-backtick, flush
                if (this.potentialCodeBlockEnd.length >= this.codeBlockBacktickCount ||
                    (char !== '`' && this.potentialCodeBlockEnd.length > 0)) {
                    // Not a valid closing - append the accumulated backticks as content
                    if (this.currentTextNode) {
                        this.currentTextNode.textContent += this.potentialCodeBlockEnd;
                    }
                    this.potentialCodeBlockEnd = '';
                    // If current char isn't a backtick, we already counted it
                    if (char !== '`') {
                        continue;
                    }
                }
                continue;
            }
            // Regular code content
            if (this.currentTextNode) {
                this.currentTextNode.textContent += char;
            }
            i++;
        }
        return i;
    }
    endCodeBlock() {
        this.inCodeBlock = false;
        this.codeBlockElement = null;
        this.codeBlockCodeElement = null;
        this.codeBlockBacktickCount = 0;
        this.potentialCodeBlockEnd = '';
        this.currentTextNode = null;
        this.atLineStart = true;
    }
    // ═══════════════════════════════════════════════════════════════════════════
    // INLINE CODE HANDLING
    // ═══════════════════════════════════════════════════════════════════════════
    startInlineCode() {
        const codeElement = document.createElement('code');
        this.appendToCurrentBlock(codeElement);
        this.inlineStack.push(codeElement);
        this.currentTextNode = document.createTextNode('');
        codeElement.appendChild(this.currentTextNode);
        this.inInlineCode = true;
    }
    processInlineCodeContent(text) {
        let i = 0;
        while (i < text.length) {
            const char = text[i];
            if (char === '`') {
                // End of inline code
                this.endInlineCode();
                i++;
                return i;
            }
            if (char === '\n') {
                // Newlines inside inline code become spaces
                if (this.currentTextNode) {
                    this.currentTextNode.textContent += ' ';
                }
            }
            else {
                if (this.currentTextNode) {
                    this.currentTextNode.textContent += char;
                }
            }
            i++;
        }
        return i;
    }
    endInlineCode() {
        this.inInlineCode = false;
        if (this.inlineStack.length > 0) {
            this.inlineStack.pop();
        }
        this.currentTextNode = null;
    }
    // ═══════════════════════════════════════════════════════════════════════════
    // HEADING HANDLING
    // ═══════════════════════════════════════════════════════════════════════════
    startHeading(level, content) {
        this.headingLevel = level;
        const tagName = `h${level}`;
        const heading = document.createElement(tagName);
        this.container.appendChild(heading);
        this.currentBlockElement = heading;
        this.currentTextNode = null;
        this.inlineStack = [];
        // Process any initial content
        if (content) {
            this.processInlineContent(content);
        }
    }
    // ═══════════════════════════════════════════════════════════════════════════
    // LIST HANDLING
    // ═══════════════════════════════════════════════════════════════════════════
    startUnorderedListItem(content) {
        // If we're not in a list or switching list types, create new list
        if (!this.currentList || this.listType !== 'ul') {
            this.finalizeCurrentBlock();
            this.currentList = document.createElement('ul');
            this.container.appendChild(this.currentList);
            this.listType = 'ul';
        }
        // Create new list item
        this.currentListItem = document.createElement('li');
        this.currentList.appendChild(this.currentListItem);
        this.currentBlockElement = this.currentListItem;
        this.currentTextNode = null;
        this.inlineStack = [];
        if (content) {
            this.processInlineContent(content);
        }
    }
    startOrderedListItem(number, content) {
        // If we're not in a list or switching list types, create new list
        if (!this.currentList || this.listType !== 'ol') {
            this.finalizeCurrentBlock();
            this.currentList = document.createElement('ol');
            this.container.appendChild(this.currentList);
            this.listType = 'ol';
        }
        // Create new list item
        this.currentListItem = document.createElement('li');
        this.currentListItem.value = number;
        this.currentList.appendChild(this.currentListItem);
        this.currentBlockElement = this.currentListItem;
        this.currentTextNode = null;
        this.inlineStack = [];
        if (content) {
            this.processInlineContent(content);
        }
    }
    // ═══════════════════════════════════════════════════════════════════════════
    // PARAGRAPH HANDLING
    // ═══════════════════════════════════════════════════════════════════════════
    startParagraph(content) {
        // Don't create new paragraph if we already have one
        if (!this.currentBlockElement || this.currentBlockElement.tagName === 'P') {
            if (!this.currentBlockElement) {
                const p = document.createElement('p');
                this.container.appendChild(p);
                this.currentBlockElement = p;
                this.currentTextNode = null;
                this.inlineStack = [];
            }
        }
        if (content) {
            this.processInlineContent(content);
        }
    }
    // ═══════════════════════════════════════════════════════════════════════════
    // INLINE CONTENT PROCESSING
    // ═══════════════════════════════════════════════════════════════════════════
    processInlineContent(text) {
        let i = 0;
        while (i < text.length) {
            const char = text[i];
            const nextChar = i + 1 < text.length ? text[i + 1] : null;
            // Check for newline (end of current block line)
            if (char === '\n') {
                this.handleNewline();
                i++;
                return i;
            }
            // Check for inline code start
            if (char === '`') {
                this.startInlineCode();
                i++;
                // Continue processing as inline code
                const consumed = this.processInlineCodeContent(text.slice(i));
                return i + consumed;
            }
            // Check for bold (**) or italic (*)
            if (char === '*') {
                if (nextChar === '*') {
                    // Bold marker
                    this.toggleBold();
                    i += 2;
                    continue;
                }
                else {
                    // Italic marker
                    this.toggleItalic();
                    i++;
                    continue;
                }
            }
            // Regular character - append to current text node
            this.appendChar(char);
            i++;
        }
        return i;
    }
    appendChar(char) {
        if (!this.currentTextNode) {
            this.currentTextNode = document.createTextNode('');
            this.appendToCurrentBlock(this.currentTextNode);
        }
        this.currentTextNode.textContent += char;
    }
    appendToCurrentBlock(node) {
        if (this.inlineStack.length > 0) {
            this.inlineStack[this.inlineStack.length - 1].appendChild(node);
        }
        else if (this.currentBlockElement) {
            this.currentBlockElement.appendChild(node);
        }
        else {
            // Create a default paragraph if no block element exists
            const p = document.createElement('p');
            this.container.appendChild(p);
            this.currentBlockElement = p;
            p.appendChild(node);
        }
    }
    toggleBold() {
        if (this.inBold) {
            // Close bold
            this.inBold = false;
            if (this.inlineStack.length > 0 && this.inlineStack[this.inlineStack.length - 1].tagName === 'STRONG') {
                this.inlineStack.pop();
            }
            this.currentTextNode = null;
        }
        else {
            // Open bold
            this.inBold = true;
            const strong = document.createElement('strong');
            this.appendToCurrentBlock(strong);
            this.inlineStack.push(strong);
            this.currentTextNode = null;
        }
    }
    toggleItalic() {
        if (this.inItalic) {
            // Close italic
            this.inItalic = false;
            if (this.inlineStack.length > 0 && this.inlineStack[this.inlineStack.length - 1].tagName === 'EM') {
                this.inlineStack.pop();
            }
            this.currentTextNode = null;
        }
        else {
            // Open italic
            this.inItalic = true;
            const em = document.createElement('em');
            this.appendToCurrentBlock(em);
            this.inlineStack.push(em);
            this.currentTextNode = null;
        }
    }
    handleNewline() {
        // A newline ends the current inline context and prepares for new line detection
        this.atLineStart = true;
        this.currentTextNode = null;
        // Don't finalize block yet - next line might continue the list
    }
    finalizeCurrentBlock() {
        // Close any open inline formatting
        this.inBold = false;
        this.inItalic = false;
        this.inlineStack = [];
        this.currentTextNode = null;
        this.currentBlockElement = null;
        // End list context if we're leaving a list
        if (this.currentList && this.listType) {
            this.currentList = null;
            this.currentListItem = null;
            this.listType = null;
        }
        this.headingLevel = 0;
    }
}
// Export for use in other modules
export default StreamingMarkdownParser;
//# sourceMappingURL=MarkdownParser.js.map