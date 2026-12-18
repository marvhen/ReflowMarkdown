import { TextEditor, Selection, Position, TextLine, WorkspaceConfiguration, TextDocument, Range } from "vscode";

import {
    HTML_BLOCK_TAGS,
    HTML_COMMENT_CLOSE_RE,
    HTML_COMMENT_ONLY_RE,
    HTML_RAWTEXT_TAGS,
    HTML_TAG_START_RE,
    HTML_TAG_TOKEN_RE,
    HTML_VOID_TAGS,
    HYPERLINK_RE,
    MDX_IMPORT_RE,
    XML_TAG_ONLY_RE,
} from "./reConsts";

export interface Indents {
    firstLine: string;
    otherLines: string;
    blockQuoteLevel: number;
}

export class OtherInfo {
  isHeadingDash: boolean;
  indents: Indents;
  constructor() {
      this.isHeadingDash = false;
      this.indents = {
          blockQuoteLevel: 0,
          firstLine: "",
          otherLines: ""
      };
  }
}

export interface StartEndInfo {
    lineStart: number;
    lineEnd: number;
    otherInfo: OtherInfo;
}

enum wrapLongLinksOptions {
    wrap = "wrap",
    doNotWrap = "doNotWrap"
}
export interface Settings  {
    preferredLineLength: number,
    doubleSpaceBetweenSentences: boolean,
    abbreviationsToIgnore: string[],
    resizeHeaderDashLines: boolean,
    wrapLongLinks: wrapLongLinksOptions,
    neverReflowFirstParagraph: boolean
}

const DEFAULTSETTINGS : Settings = {
    preferredLineLength: 80,
    doubleSpaceBetweenSentences: false,
    abbreviationsToIgnore: [],
    resizeHeaderDashLines: true,
    wrapLongLinks: wrapLongLinksOptions.wrap,
    neverReflowFirstParagraph: false
};

// the abbreviations in effect for the given settings: the
// abbreviationsToIgnore list, compared case-insensitively; the
// standard list is the setting's declared default in package.json,
// so it is not repeated here
export function getEffectiveAbbreviations(settings: Settings): Set<string> {
    const list = settings.abbreviationsToIgnore ?? [];
    return new Set<string>(list.map((abbrev) => abbrev.toLowerCase()));
}

function nextNonEmptyWord(words: string[], wordIndex: number): string | undefined {
    for (let j = wordIndex + 1; j < words.length; j++) {
        if (words[j] !== "") {
            return words[j];
        }
    }
    return undefined;
}

// how many spaces follow a word that looks like the end of a sentence:
// two when doubleSpaceBetweenSentences is on, except after a period
// that does not end the sentence -- a known abbreviation, or a word
// followed by a lowercase word -- which gets one; '!' and '?' always
// end a sentence
export function spacesAfterSentenceEnd(lineBeingBuilt: string, words: string[], wordIndex: number, settings: Settings, abbreviations: Set<string>): string {
    if (!settings.doubleSpaceBetweenSentences) {
        return " ";
    }
    const sentenceEnd = lineIsSentenceEnd(lineBeingBuilt);
    if (sentenceEnd && sentenceEnd[0].startsWith(".")) {
        const lastWord = (lineBeingBuilt.split(/\s/).pop() as string).replace(/"$/, "").toLowerCase();
        if (abbreviations.has(lastWord)) {
            return " ";
        }
        const nextWord = nextNonEmptyWord(words, wordIndex);
        if (nextWord !== undefined && /^[a-z]/.test(nextWord)) {
            return " ";
        }
    }
    return "  ";
}

export function wordIsLink(word: string) {
    return word.match(HYPERLINK_RE);
}

export function lineTooLong(line: string, wrapAt: number): boolean {
    return line.length > wrapAt;
}

export function entireWordByItselfTooLong(word: string, wrapAt: number): boolean {
    return !wordIsLink(word) && lineTooLong(word, wrapAt);
}

export function lineIsSentenceEnd(line: string): RegExpMatchArray | null {
    return line.match(/[.!?]"?$/);
}

function lineConsistsOnlyOfTheIndents(line: string, lineIndex: number, sei: StartEndInfo): boolean {
    return ((lineIndex === 0 && line === sei.otherInfo.indents.firstLine) ||
            (lineIndex !== 0 && line === sei.otherInfo.indents.otherLines));
}

// replaces spaces within link text (in square brackets) with another character
// that is highly unlikely to be present.  The \x08 (backspace) character is a
// good candidate...
export function replaceSpacesInLinkTextWithBs(txt: string): string {
    return txt.replace(HYPERLINK_RE, (substr, ...args) => {
        // a line break plus the next line's indent counts as one space
        return substr.replace(/\s*\r?\n\s*|\s/g, "\x08"); // x08 is hex ascii code for the 'backspace' character
    });

}

// replaces spaces within inline code (surrounded by either one or two
// back-ticks) with the \0x08 (backspace) character
export function replaceSpacesInInlineCodeWithBs(txt: string): string {
    return txt.replace(/`(`([^`]|`[^`])*`|.*?)`/g, (substr, ...args) => {
        return substr.replace(/\s/g, "\x08"); // x08 is hex ascii code for the 'backspace' character
    });
}

// replaces spaces within an HTML tag with the \x08 (backspace)
// character, so a tag embedded in a Markdown paragraph is a single
// word to the reflow loop: it may move as the paragraph wraps, but
// it is never split and its contents are never changed
export function replaceSpacesInHtmlTagsWithBs(txt: string): string {
    return txt.replace(HTML_TAG_TOKEN_RE, (substr, ...args) => {
        return substr.replace(/\s/g, "\x08"); // x08 is hex ascii code for the 'backspace' character
    });
}

export function removeBlockQuoteFormatting(txt: string, blockQuoteLevel: number): string {
    // if we are in a blockQuote (or nested blockQuote), then remove the line-feeds and greater-than signs
    // a the beginning of each line and replace them with spaces.  we will restore them afterwards...
    if (blockQuoteLevel > 0) {
        return txt.replace(/(^|\n)\s*(>\s*)+/g, " ");
    } else {
        return txt;
    }
}

// true if text is zero or more spaces + [ (1 or more digits + 1 decimal) OR (1 dash or asterisk) ] + 1 or more spaces
export function getListStart(text: string): RegExpMatchArray | null {
    return text.match(/^\s*((\d+\.)|([-\*]))(\s+)/);
}

// line beginning + [zero or more spaces + 1 greater than sign](one-or-more)
export function getBlockQuote(text: string): RegExpMatchArray | null {
    return text.match(/^(\s*>)+/);
}

export function markdownBlockQuoteLevelFromRegExMatch(matchArray: RegExpMatchArray | null): number {
    if (matchArray && matchArray.length) {
        return matchArray[0].replace(/\s/g, "").length;
    } else {
        return 0;
    }
}

export function isEmptyBlockQuote(text: string): boolean {
    return text.match(/^(\s*>)+\s*$/) !== null;
}

export function isMarkdownHeadingHash(text: string): boolean {
    return text.startsWith("#");
}

export function isMarkdownHeadingDash(text: string): boolean {
    return text.startsWith("==") || text.startsWith("--");
}

export function markdownBlockQuoteLevelFromString(text: string): number {
    return markdownBlockQuoteLevelFromRegExMatch(getBlockQuote(text));
}

export function getFencedCodeBlockDelimiter(text: string): RegExpMatchArray | null {
    return text.match(/^(\s*```)/);
}

export function getLineIndent(firstNonWhitespaceCharacterIndex: number, text: string): Indents {

    let startLnSpaces = " ".repeat(firstNonWhitespaceCharacterIndex);

    let regExMatches = getListStart(text);
    if (regExMatches) {
        return {
            firstLine: startLnSpaces,
            otherLines: " ".repeat(regExMatches[0].length),
            blockQuoteLevel: 0
        };
    }

    regExMatches = getBlockQuote(text);
    if (regExMatches) {
        var level =  markdownBlockQuoteLevelFromRegExMatch(regExMatches);
        var indent = startLnSpaces + "> ".repeat(level);
        return {
            firstLine: indent,
            otherLines: indent,
            blockQuoteLevel: level
        };
    }

    return {
        firstLine: startLnSpaces,
        otherLines: startLnSpaces,
        blockQuoteLevel: 0
    };
}

// helper for integration testing....aygni?
export function goToLine(activeTextEditor: TextEditor,
                         selectionCtor1: new (anchor: Position, active: Position) => Selection,
                         selectionCtor2: new (anchorLine: number, anchorCharacter: number, activeLine: number, activeCharacter: number) => Selection,
                         oneBasedLine: number, selectWholeLine: boolean) {
    let zeroBasedLine = oneBasedLine - 1;
    let range = activeTextEditor.document.lineAt(zeroBasedLine).range;

    activeTextEditor.selection = selectWholeLine
                     ? new selectionCtor1(range.start, range.end)
                     : new selectionCtor2(zeroBasedLine, 0, zeroBasedLine, 0);

    activeTextEditor.revealRange(range);
}

// is is just an alias for readability
let lineBeingBuiltAlreadyTooLong = lineTooLong;


// the main reflow loop
export function getReflowedText(sei: StartEndInfo, text: string, settings: Settings): string {

    // A paragraph that is a single HTML tag -- on one line, or split
    // across lines -- is returned unchanged: a tag is never reflowed.
    // So is a paragraph that is an HTML block (a comment, a
    // declaration, or a block-level element and its contents): HTML
    // and everything in it is left exactly as it is.
    // (Line endings are normalized to \n, as elsewhere in this function.)
    if (XML_TAG_ONLY_RE.test(text)) {
        return text.replace(/\r\n/g, "\n");
    }
    const trimmedText = text.trimStart();
    const startTag = lineTagStart(text);
    if (trimmedText.startsWith("<!--") || trimmedText.startsWith("<!") || trimmedText.startsWith("<?")
        || (startTag && !startTag.closing && HTML_BLOCK_TAGS.has(startTag.name))) {
        return text.replace(/\r\n/g, "\n");
    }

    text = removeBlockQuoteFormatting(text, sei.otherInfo.indents.blockQuoteLevel);
    text = replaceSpacesInLinkTextWithBs(text);
    text = replaceSpacesInInlineCodeWithBs(text);
    text = replaceSpacesInHtmlTagsWithBs(text);

    let listStart = getListStart(text);
    let spacesAfterListMarker = " ";
    if (listStart) {
        spacesAfterListMarker = listStart[4];
    }

    let abbreviations = getEffectiveAbbreviations(settings);
    let words = text.split(/\s/);
    let newLines: string[] = [];
    let lineBeingBuilt = sei.otherInfo.indents.firstLine;
    let spaces = "";
    let lineToPush: string|null = null;
    let longestLineLength = 0;

    words.forEach((word, i) => {

        if (word !== "") {
            var lineBeingBuiltWithSpacesAndWord = lineBeingBuilt.concat(spaces).concat(word);

            // if the previous iteration determined we are ready to add the line then do that first
            if (lineToPush) {
                longestLineLength = lineToPush.length > longestLineLength ?  lineToPush.length : longestLineLength;
                newLines.push(lineToPush);
                lineToPush = null;
            }

            // logic to add this word to the line being built and determine if the line is ready to push
            // lineBeingBuilt.trim() check: a standalone `---` (horizontal rule) has no heading text above it
            if (sei.otherInfo.isHeadingDash && isMarkdownHeadingDash(word) && lineBeingBuilt.trim() !== "") {
                lineToPush = lineBeingBuilt;
                longestLineLength = lineToPush.length > longestLineLength ?  lineToPush.length : longestLineLength;
                lineBeingBuilt = word.charAt(0).repeat(longestLineLength);
            } else if (entireWordByItselfTooLong(word, settings.preferredLineLength)) {
                if (spaces === "") {
                    lineToPush = lineBeingBuilt.concat(word);
                } else {
                    lineToPush = lineBeingBuilt;
                    lineBeingBuilt = sei.otherInfo.indents.otherLines.concat(word);
                }
            } else if (lineBeingBuiltAlreadyTooLong(lineBeingBuilt, settings.preferredLineLength)) {
                lineToPush = lineBeingBuilt;
                lineBeingBuilt = sei.otherInfo.indents.otherLines.concat(word);
            } else if (wordIsLink(word)) {
                if (!lineTooLong(lineBeingBuiltWithSpacesAndWord, settings.preferredLineLength)) {
                    lineBeingBuilt = lineBeingBuiltWithSpacesAndWord;
                } else if (settings.wrapLongLinks === wrapLongLinksOptions.doNotWrap) {
                    lineBeingBuilt = lineBeingBuiltWithSpacesAndWord;
                } else  { //settings.wrapLongLinks == wrapHyperlinksOptions.wrap
                    lineToPush = lineBeingBuilt;
                    lineBeingBuilt = sei.otherInfo.indents.otherLines.concat(word);
                }
            } else if (lineTooLong(lineBeingBuiltWithSpacesAndWord, settings.preferredLineLength)) {
                lineToPush = lineBeingBuilt;
                lineBeingBuilt = sei.otherInfo.indents.otherLines.concat(word);
            } else {
                lineBeingBuilt = lineBeingBuiltWithSpacesAndWord;
            }

            // determine how many spaces will separate this word and the next
            if (listStart && i === 0) {
                spaces = spacesAfterListMarker;
            } else if (lineIsSentenceEnd(lineBeingBuilt)) {
                spaces = spacesAfterSentenceEnd(lineBeingBuilt, words, i, settings, abbreviations);
            } else if (lineConsistsOnlyOfTheIndents(lineBeingBuilt, i, sei)) {
                spaces = "";
            } else {
                spaces = " ";
            }
        }

    });

    // if the original text ended with 2 spaces, restore it
    if (text.endsWith("  ")) {
        if (lineToPush) {
            lineToPush = (lineToPush as string).concat("  ");
        } else {
            lineBeingBuilt += "  ";
        }
    }

    if (lineToPush) {
        newLines.push(lineToPush);
        lineToPush = null;
    }

    // the final line may not have been added yet.
    if (lineBeingBuilt.length > 0) {
        newLines.push(lineBeingBuilt);
    }

    // reflowedText is constructed with \n for line-endings;
    // textEditorEdit.replace will insert the correct environment-specific line-endings
    let reflowedText = newLines.join("\n");

    // replace \x08 (backspace) characters within link text (in square brackets) with spaces
    reflowedText = reflowedText.replace(/\[.*?\x08.*?]/g, (substr, ...args) => {
        return substr.replace(/\x08/g, " "); // x08 is hex ascii code for the 'backspace' character
    });

    // replace \x08 (backspace) characters within inline code (surrounded by back-ticks) with spaces
    reflowedText = reflowedText.replace(/`(`([^`]|`[^`])*`|.*?)`/g, (substr, ...args) => {
        return substr.replace(/\x08/g, " "); // x08 is hex ascii code for the 'backspace' character
    });

    // replace \x08 (backspace) characters within HTML tags with spaces
    reflowedText = reflowedText.replace(HTML_TAG_TOKEN_RE, (substr, ...args) => {
        return substr.replace(/\x08/g, " "); // x08 is hex ascii code for the 'backspace' character
    });

    return reflowedText;
}

export function getStartLine(lineAtFunc: (line: number) => TextLine, midLine: TextLine): TextLine {

    // If the current line is part of an HTML block, the block's
    // first line is the start line: the block is one paragraph
    const htmlBlockStart = getHtmlBlockExtent(lineAtFunc, midLine.lineNumber, midLine.lineNumber);
    if (htmlBlockStart) {
        return lineAtFunc(htmlBlockStart.start);
    }

    // If we are at line 0, the middleLine is the start line
    if (midLine.lineNumber === 0) {
        return midLine;
    }

    // If the current line is empty, it is a start line
    if (midLine.isEmptyOrWhitespace ) {
        return midLine;
    }

    // If the current line starts with ':::', it is a start line
    if (isTripleColonFence(midLine.text)) {
        return midLine;
    }

    // If the current line only contains an XML tag, it is a start line
    if (isXmlTagOnly(midLine.text)) {
        return midLine;
    }

    // If the current line is one of the lines of an HTML tag split
    // across lines, the tag's first line is the start line
    let tagStart = splitHtmlTagStartLine(lineAtFunc, midLine.lineNumber);
    if (tagStart !== undefined) {
        return lineAtFunc(tagStart);
    }

    // If the current line is an empty blockquote line, it is a start line
    if (isEmptyBlockQuote(midLine.text)) {
        return midLine;
    }

    // If the current line is a hash heading, the current line is a start point
    if (isMarkdownHeadingHash(midLine.text)) {
        return midLine;
    }

    if (getListStart(midLine.text)) {
        return midLine;
    }

    let prevLine = lineAtFunc(midLine.lineNumber - 1);

    // If the prev line is empty, this line is the start
    if (prevLine.isEmptyOrWhitespace) {
        return midLine;
    }

    // If the prev line is a ':::' fence, this line is the start
    if (isTripleColonFence(prevLine.text)) {
        return midLine;
    }

    // If the prev line only contains an XML tag, this line is the start
    if (isXmlTagOnly(prevLine.text)) {
        return midLine;
    }

    // If the prev line is one of the lines of an HTML tag split across
    // lines, this line is the start
    if (splitHtmlTagStartLine(lineAtFunc, prevLine.lineNumber) !== undefined) {
        return midLine;
    }

    // If the prev line is an empty blockquote line, this line is the start
    if (isEmptyBlockQuote(prevLine.text)) {
        return midLine;
    }

    // If the prev line is a hash or dash heading, this line is the start
    if (isMarkdownHeadingHash(prevLine.text) || isMarkdownHeadingDash(prevLine.text)) {
        return midLine;
    }

    // If the prev line ends with two, spaces, it is an end point
    if (prevLine.text.endsWith("  ")) {
        return midLine;
    }

    // If the prev line delimits a fenced code block, this line is the start
    if (getFencedCodeBlockDelimiter(prevLine.text)) {
        return midLine;
    }

    // in [gitlab flavored] markdown, once blockQuotes nesting begins into a deeper level, it doesn't
    // back out into a shallower level.  Therefore, the start is only when the prevLine is lower than this line.
    var bqLevelMid = markdownBlockQuoteLevelFromString(midLine.text);
    var bqLevelPrv = markdownBlockQuoteLevelFromString(prevLine.text);
    if (bqLevelMid !== bqLevelPrv) {
        return midLine;
    }

    return getStartLine(lineAtFunc, prevLine);
}

export function getEndLine(lineAtFunc: (line: number) => TextLine, midLine: TextLine, maxLineNum: number, o: OtherInfo): TextLine {

    // If the current line is part of an HTML block, the block's
    // last line is the end line: the block is one paragraph
    const htmlBlock = getHtmlBlockExtent(lineAtFunc, midLine.lineNumber, maxLineNum);
    if (htmlBlock) {
        return lineAtFunc(htmlBlock.end);
    }

    // if midLine is the last line it is the end
    if (midLine.lineNumber === maxLineNum) {
        return midLine;
    }

    // If the current line is empty, it is an end point
    if (midLine.isEmptyOrWhitespace) {
        return midLine;
    }

    // If the current line starts with ':::', it is an end point
    if (isTripleColonFence(midLine.text)) {
        return midLine;
    }

    // If the current line only contains an XML tag, it is an end point
    if (isXmlTagOnly(midLine.text)) {
        return midLine;
    }

    // If the current line is one of the lines of an HTML tag split
    // across lines, the line holding the tag's closing '>' is the
    // end point
    let tagSpan = getSplitHtmlTagSpan(lineAtFunc, midLine.lineNumber, maxLineNum);
    if (tagSpan !== undefined) {
        return lineAtFunc(tagSpan.end);
    }

    // If the current line is an empty blockquote line, it is an end point
    if (isEmptyBlockQuote(midLine.text)) {
        return midLine;
    }

    // If the current line is a hash it is a end point
    if (isMarkdownHeadingHash(midLine.text)) {
        return midLine;
    }

    // If the current line is a dash heading, it is a end point
    if (isMarkdownHeadingDash(midLine.text)) {
        o.isHeadingDash = true;
        return midLine;
    }

    // If the current line ends with two, spaces, it is an end point
    if (midLine.text.endsWith("  ")) {
        return midLine;
    }

    let nextLine = lineAtFunc(midLine.lineNumber + 1);

    // if the next line is empty, this line is the end
    if (nextLine.isEmptyOrWhitespace) {
        return midLine;
    }

    // If the next line is a ':::' fence, this line is the end
    if (isTripleColonFence(nextLine.text)) {
        return midLine;
    }

    // If the next line only contains an XML tag, this line is the end
    if (isXmlTagOnly(nextLine.text)) {
        return midLine;
    }

    // If the next line begins an HTML tag split across lines, this
    // line is the end
    if (lineBeginsSplitHtmlTag(nextLine.text)) {
        return midLine;
    }

    // If the next line is an empty blockquote line, this line is the end
    if (isEmptyBlockQuote(nextLine.text)) {
        return midLine;
    }

    // If the next line is a hash heading, IT is the end
    if (isMarkdownHeadingDash(nextLine.text)) {
        o.isHeadingDash =  true;
        return nextLine;
    }

    // if the next line starts a list, this line is the end
    if (getListStart(nextLine.text)) {
        return midLine;
    }

    // If the next line delimits a fenced code block, this line is the end
    if (getFencedCodeBlockDelimiter(nextLine.text)) {
        return midLine;
    }

    // in [gitlab flavored] markdown, once blockQuotes nesting begins into a deeper level, it doesn't
    // back out into a shallower level.  Therefore, the end is only when the nextLine level is greater than this line level.
    var bqLevelMid = markdownBlockQuoteLevelFromString(midLine.text);
    var bqLevelNxt = markdownBlockQuoteLevelFromString(nextLine.text);
    if (bqLevelMid > 0 && (bqLevelNxt === 0 || bqLevelNxt > bqLevelMid)) {
            return midLine;
    }

    return getEndLine(lineAtFunc, lineAtFunc(midLine.lineNumber + 1), maxLineNum, o);
}

// returns the settings from the specified config or the defaults if wsConfig is null
export function getSettings(wsConfig?: WorkspaceConfiguration): Settings {
    if (wsConfig) {
        return {
            preferredLineLength: wsConfig.get("preferredLineLength", DEFAULTSETTINGS.preferredLineLength),
            doubleSpaceBetweenSentences: wsConfig.get("doubleSpaceBetweenSentences", DEFAULTSETTINGS.doubleSpaceBetweenSentences),
            abbreviationsToIgnore: wsConfig.get("doubleSpaceBetweenSentencesAbbreviationsToIgnore", DEFAULTSETTINGS.abbreviationsToIgnore),
            resizeHeaderDashLines: wsConfig.get("resizeHeaderDashLines", DEFAULTSETTINGS.resizeHeaderDashLines),
            wrapLongLinks: wsConfig.get("wrapLongLinks", DEFAULTSETTINGS.wrapLongLinks),
            neverReflowFirstParagraph: wsConfig.get("neverReflowFirstParagraph", DEFAULTSETTINGS.neverReflowFirstParagraph)
        };
    } else {
        return DEFAULTSETTINGS;
    }
}

// Recognize MDX/admonition-style fences that start with ':::'
export function isTripleColonFence(text: string): boolean {
    return /^\s*:::/.test(text);
}

// true when the HTML tag begun on this line also ends on this line:
// a '>' appears after the tag name
function htmlTagClosesOnLine(text: string): boolean {
    const m = text.match(HTML_TAG_START_RE);
    return m !== null && text.slice(m[0].length).includes(">");
}

// true when the line begins an HTML tag whose closing '>' is on a
// later line: the tag is split across lines. A tag that closes on its
// own line is not split -- that one line is the whole tag, which is
// also why void elements (such as <hr>) and self-closing tags (such
// as <br/>) never start a split: they need no closing tag.
export function lineBeginsSplitHtmlTag(text: string): boolean {
    return HTML_TAG_START_RE.test(text) && !htmlTagClosesOnLine(text);
}

// If lineNumber is one of the lines of an HTML tag split across lines
// -- its first line, a continuation line, or the line holding its
// closing '>' -- returns the number of the tag's first line; otherwise
// undefined. The scan goes up from lineNumber and stops at a blank
// line: a split tag's lines are consecutive non-blank lines.
export function splitHtmlTagStartLine(lineAtFunc: (line: number) => TextLine, lineNumber: number): number | undefined {
    for (let j = lineNumber; j >= 0; j--) {
        const text = lineAtFunc(j).text;
        if (text.trim() === "") {
            return undefined;
        }
        if (lineBeginsSplitHtmlTag(text)) {
            // the tag begun here contains lineNumber unless it already
            // closed on a line in between
            let closed = false;
            for (let k = j + 1; k < lineNumber; k++) {
                if (lineAtFunc(k).text.includes(">")) {
                    closed = true;
                    break;
                }
            }
            if (!closed) {
                return j;
            }
        }
    }
    return undefined;
}

// The line holding the closing '>' of the HTML tag begun on startLine,
// or -1 when no line up to maxLineNum closes it. A blank line ends the
// scan: a split tag's lines are consecutive non-blank lines.
export function splitHtmlTagEndLine(lineAtFunc: (line: number) => TextLine, startLine: number, maxLineNum: number): number {
    for (let j = startLine + 1; j <= maxLineNum; j++) {
        const text = lineAtFunc(j).text;
        if (text.trim() === "") {
            return -1;
        }
        if (text.includes(">")) {
            return j;
        }
    }
    return -1;
}

// The first and last lines of the HTML tag split across lines that
// lineNumber belongs to, or undefined when lineNumber is not part of
// a split tag (including a tag that never closes)
export function getSplitHtmlTagSpan(lineAtFunc: (line: number) => TextLine, lineNumber: number, maxLineNum: number): { start: number, end: number } | undefined {
    const start = splitHtmlTagStartLine(lineAtFunc, lineNumber);
    if (start === undefined) {
        return undefined;
    }
    const end = splitHtmlTagEndLine(lineAtFunc, start, maxLineNum);
    if (end === -1 || lineNumber > end) {
        return undefined;
    }
    return { start, end };
}

// true when the lines from startLine to endLine are exactly an HTML
// tag split across lines
export function isSplitHtmlTagSpan(lineAtFunc: (line: number) => TextLine, startLine: number, endLine: number, maxLineNum: number): boolean {
    return endLine > startLine
        && lineBeginsSplitHtmlTag(lineAtFunc(startLine).text)
        && splitHtmlTagEndLine(lineAtFunc, startLine, maxLineNum) === endLine;
}

interface LineTagStart {
    name: string;    // the tag's name, lowercased
    closing: boolean; // true for '</name'
}

// The tag a line starts with, if any: '<' (or '</') immediately
// followed by a tag name, at the start of the line apart from
// leading whitespace
function lineTagStart(text: string): LineTagStart | undefined {
    const m = text.trimStart().match(/^<(\/?)([a-zA-Z][a-zA-Z0-9\-]*)/);
    if (!m) {
        return undefined;
    }
    return { name: m[2].toLowerCase(), closing: m[1] === "/" };
}

interface TagToken {
    name: string;    // the tag's name, lowercased
    closing: boolean; // true for '</name ...>'
    selfClosing: boolean; // true for '<name ... />'
}

// every complete tag in a line of text, in order
function tagsInLine(text: string): TagToken[] {
    const out: TagToken[] = [];
    const re = /<(\/?)([a-zA-Z][a-zA-Z0-9\-]*)[^>]*>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
        out.push({ name: m[2].toLowerCase(), closing: m[1] === "/", selfClosing: /\/>$/.test(m[0]) });
    }
    return out;
}

// applies a line's tags to the stack of open block-level elements:
// an opening block-level element is pushed, a closing tag pops
// through its matching open element, and inside a raw-text element
// (script, pre, style, textarea) only its own closing tag counts --
// the rest of its contents are literal text
function applyTagsToStack(tokens: TagToken[], stack: string[]): void {
    for (const t of tokens) {
        const top = stack[stack.length - 1];
        if (top !== undefined && HTML_RAWTEXT_TAGS.has(top)) {
            if (t.closing && t.name === top) {
                stack.pop();
            }
            continue;
        }
        if (t.closing) {
            const idx = stack.lastIndexOf(t.name);
            if (idx >= 0) {
                stack.length = idx;
            }
        } else if (!t.selfClosing && !HTML_VOID_TAGS.has(t.name) && HTML_BLOCK_TAGS.has(t.name)) {
            stack.push(t.name);
        }
    }
}

export interface HtmlBlockExtent {
    start: number;
    end: number;
}

// If lineNumber is part of an HTML block, returns the block's first
// and last lines; otherwise undefined. An HTML block is a comment, a
// declaration or processing instruction, or a block-level element
// together with everything between its opening and closing tags.
// Only a tag at the start of a line opens a block; a tag in the
// middle of a line of Markdown is inline and opens nothing. An
// unterminated block runs to the last line, the same treatment
// unterminated front matter and fenced code blocks get.
export function getHtmlBlockExtent(lineAtFunc: (line: number) => TextLine, lineNumber: number, maxLineNum: number): HtmlBlockExtent | undefined {
    let inFence = false;
    let blockStart = -1; // first line of the block being scanned; -1 when not in one
    let inComment = false; // the block is a comment: it ends at the line holding '-->'
    let stack: string[] = []; // the open block-level elements of the block being scanned
    let pending: LineTagStart | undefined = undefined; // a construct begun on blockStart whose '>' is on a later line; name "" is a declaration or processing instruction

    for (let j = 0; j <= maxLineNum; j++) {
        const text = lineAtFunc(j).text;

        if (inFence) {
            if (getFencedCodeBlockDelimiter(text)) {
                inFence = false;
            }
            continue;
        }

        if (blockStart < 0) {
            // not in a block: does this line open one?
            if (getFencedCodeBlockDelimiter(text)) {
                inFence = true;
                continue;
            }
            const trimmed = text.trimStart();
            if (trimmed.startsWith("<!--")) {
                if (trimmed.includes("-->")) {
                    if (j === lineNumber) {
                        return { start: j, end: j };
                    }
                } else {
                    blockStart = j;
                    inComment = true;
                }
                continue;
            }
            if (trimmed.startsWith("<!") || trimmed.startsWith("<?")) {
                // a declaration or processing instruction runs to the line holding its '>'
                if (trimmed.includes(">")) {
                    if (j === lineNumber) {
                        return { start: j, end: j };
                    }
                } else {
                    blockStart = j;
                    pending = { name: "", closing: false };
                }
                continue;
            }
            const start = lineTagStart(text);
            if (start && HTML_BLOCK_TAGS.has(start.name)) {
                if (start.closing) {
                    // a lone closing tag is a block of its own line
                    if (j === lineNumber) {
                        return { start: j, end: j };
                    }
                    continue;
                }
                if (!text.includes(">")) {
                    // the opening tag is split across lines
                    blockStart = j;
                    pending = start;
                    continue;
                }
                const tokens = tagsInLine(text);
                if (tokens[0].selfClosing || HTML_VOID_TAGS.has(start.name)) {
                    if (j === lineNumber) {
                        return { start: j, end: j };
                    }
                    continue;
                }
                blockStart = j;
                stack = [start.name];
                applyTagsToStack(tokens.slice(1), stack);
                if (stack.length === 0) {
                    // the element already closed on its opening line
                    if (j === lineNumber) {
                        return { start: j, end: j };
                    }
                    blockStart = -1;
                }
                continue;
            }
            if (j === lineNumber) {
                return undefined;
            }
            continue;
        }

        // in a block
        if (inComment) {
            if (text.includes("-->")) {
                if (lineNumber <= j) {
                    return { start: blockStart, end: j };
                }
                blockStart = -1;
                inComment = false;
            }
            continue;
        }

        if (pending) {
            if (!text.includes(">")) {
                continue;
            }
            const p = pending;
            pending = undefined;
            if (p.name === "" || HTML_VOID_TAGS.has(p.name)) {
                // the block was just the declaration, or just the split void tag
                if (lineNumber <= j) {
                    return { start: blockStart, end: j };
                }
                blockStart = -1;
                continue;
            }
            stack = [p.name];
            // fall through: the rest of this line is block content
        }

        if (stack.length > 0) {
            applyTagsToStack(tagsInLine(text), stack);
            if (stack.length === 0) {
                if (lineNumber <= j) {
                    return { start: blockStart, end: j };
                }
                blockStart = -1;
            }
            continue;
        }
    }

    if (blockStart >= 0 && lineNumber >= blockStart) {
        return { start: blockStart, end: maxLineNum };
    }
    return undefined;
}

// Recognize lines that only contain an opening or closing XML tag or HTML comment.
// A line containing only '-->' is the closing delimiter of a multi-line HTML
// comment: as a boundary of its own it is never mistaken for a heading dash
// line. (A whole comment is an HTML block -- see getHtmlBlockExtent -- and is
// never reflowed at all; these line checks remain for stray tag and delimiter
// lines outside any block.)
export function isXmlTagOnly(text: string): boolean {
    return XML_TAG_ONLY_RE.test(text) || HTML_COMMENT_ONLY_RE.test(text) || HTML_COMMENT_CLOSE_RE.test(text);
}

// Detect front matter range at the top of the document.
// Supports YAML (--- ... --- or ...), and TOML (+++ ... +++).
// If unterminated, treat front matter as extending to the end of the document (to avoid accidental edits).
export function getFrontMatterRange(document: TextDocument): Range | undefined {
  if (document.lineCount === 0) {
    return undefined;
  }

  // find first non-empty line
  let first = 0;
  while (first < document.lineCount && document.lineAt(first).text.trim() === "") {
    first++;
  }

  if (first >= document.lineCount) {
    return undefined;
  }

  const firstText = document.lineAt(first).text;
  const isYaml = /^\s*---\s*$/.test(firstText);
  const isToml = /^\s*\+\+\+\s*$/.test(firstText);
  if (!isYaml && !isToml) {
    return undefined;
  }

  const closing = isYaml ? /^\s*(---|\.\.\.)\s*$/ : /^\s*\+\+\+\s*$/;
  for (let i = first + 1; i < document.lineCount; i++) {
    if (closing.test(document.lineAt(i).text)) {
      return new Range(first, 0, i, document.lineAt(i).text.length);
    }
  }

  // Unterminated front matter -> skip everything after start
  const lastLine = document.lineCount - 1;
  return new Range(first, 0, lastLine, document.lineAt(lastLine).text.length);
}

// Check if any line in the specified paragraph range contains an MDX import statement
export function paragraphHasMdxImport(document: TextDocument, startLine: number, endLine: number): boolean {
  for (let i = startLine; i <= endLine; i++) {
    if (MDX_IMPORT_RE.test(document.lineAt(i).text)) {
      return true;
    }
  }
  return false;
}

export function getStartEndInfo(editor: TextEditor): StartEndInfo {
  const midLineNum = editor.selection.active.line;
  let midLine = editor.document.lineAt(midLineNum);
  let maxLineNum = editor.document.lineCount - 1; //max line NUMBER is line COUNT minus 1
  let lineAtFunc = (line: number) => { return editor.document.lineAt(line); };

  let o = new OtherInfo();
  let s = getStartLine(lineAtFunc, midLine);
  let e = getEndLine(lineAtFunc, midLine, maxLineNum, o);
  o.indents = getLineIndent(s.firstNonWhitespaceCharacterIndex, s.text);

  return  {
    lineStart: s.lineNumber,
    lineEnd: e.lineNumber,
    otherInfo: o
  };
}
