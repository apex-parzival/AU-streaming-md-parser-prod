/**
 * StreamingMarkdownParser
 *
 * A streaming Markdown parser that processes input character by character,
 * rendering output incrementally using append-only DOM operations.
 *
 * Supports: headings, bold, italic, inline code, code blocks, and lists.
 */
interface ParserFlags {
    inCodeBlock: boolean;
    inInlineCode: boolean;
    inBold: boolean;
    inItalic: boolean;
}
export declare class StreamingMarkdownParser {
    private container;
    private inCodeBlock;
    private inInlineCode;
    private inBold;
    private inItalic;
    private pending;
    private lineBuffer;
    private atLineStart;
    private codeBlockElement;
    private codeBlockCodeElement;
    private codeBlockLanguage;
    private codeBlockBacktickCount;
    private potentialCodeBlockEnd;
    private currentList;
    private currentListItem;
    private listType;
    private currentTextNode;
    private inlineStack;
    private currentBlockElement;
    private headingLevel;
    constructor(container: HTMLElement);
    /**
     * Main API: Append a chunk of text to be parsed and rendered.
     * Handles partial chunks that may break across formatting boundaries.
     */
    appendChunk(chunk: string): void;
    /**
     * Get current parser state flags (useful for debugging)
     */
    getState(): ParserFlags;
    /**
     * Reset the parser to initial state and clear the container
     */
    reset(): void;
    private processLineStart;
    private detectBlockType;
    private handleBlockStart;
    private startCodeBlock;
    private processCodeBlockContent;
    private endCodeBlock;
    private startInlineCode;
    private processInlineCodeContent;
    private endInlineCode;
    private startHeading;
    private startUnorderedListItem;
    private startOrderedListItem;
    private startParagraph;
    private processInlineContent;
    private appendChar;
    private appendToCurrentBlock;
    private toggleBold;
    private toggleItalic;
    private handleNewline;
    private finalizeCurrentBlock;
}
export default StreamingMarkdownParser;
//# sourceMappingURL=MarkdownParser.d.ts.map