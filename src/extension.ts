// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';

import {
  MDX_IMPORT_RE,
  TRIPLE_COLON_RE,
  XML_TAG_ONLY_RE,
  HTML_COMMENT_ONLY_RE,
  HTML_COMMENT_CLOSE_RE,
  FOOTNOTE_DEF_RE,
  LIST_LINK_ONLY_RE,
  LIST_ITEM_RE,
  MD_TABLE_SEPARATOR_RE,
  MD_TABLE_ROW_RE,
  ATX_HEADING_RE,
  THEMATIC_BREAK_RE,
  FENCE_OPEN_RE,
  fenceCloseRe,
} from "./reConsts";

import {
  StartEndInfo,
  getFrontMatterRange,
  getLineIndent,
  getReflowedText,
  getStartLine,
  getEndLine,
  getSettings,
  OtherInfo,
  paragraphHasMdxImport,
  getStartEndInfo,
  isSplitHtmlTagSpan,
  getHtmlBlockExtent,
} from "./testable";

// Helper functions


// Compute the first content paragraph range (after front matter, blank lines, and MDX imports)
function getFirstContentParagraphRange(document: vscode.TextDocument): vscode.Range | undefined {
  const fm = getFrontMatterRange(document);
  const lineCount = document.lineCount;
  let i = fm ? fm.end.line + 1 : 0;

  // skip blank lines and MDX import lines
  while (i < lineCount) {
    const t = document.lineAt(i).text;
    if (t.trim() === "" || MDX_IMPORT_RE.test(t)) {
      i++;
      continue;
    }
    break;
  }
  if (i >= lineCount) {
    return undefined;
  }

  const lineAtFunc = (line: number) => document.lineAt(line);
  const midLine = document.lineAt(i);
  const o = new OtherInfo();
  const s = getStartLine(lineAtFunc, midLine);
  const e = getEndLine(lineAtFunc, midLine, lineCount - 1, o);
  return new vscode.Range(s.lineNumber, 0, e.lineNumber, document.lineAt(e.lineNumber).text.length);
}

function lineStartsWithTripleColon(text: string): boolean {
  return TRIPLE_COLON_RE.test(text);
}

function lineIsXmlTagOnly(text: string): boolean {
  return XML_TAG_ONLY_RE.test(text) || HTML_COMMENT_ONLY_RE.test(text) || HTML_COMMENT_CLOSE_RE.test(text);
}

function paragraphHasFootnoteDef(document: vscode.TextDocument, startLine: number, endLine: number): boolean {
  for (let i = startLine; i <= endLine; i++) {
    if (FOOTNOTE_DEF_RE.test(document.lineAt(i).text)) {
      return true;
    }
  }
  return false;
}

function paragraphHasListLinkOnly(document: vscode.TextDocument, startLine: number, endLine: number): boolean {
  for (let i = startLine; i <= endLine; i++) {
    if (LIST_LINK_ONLY_RE.test(document.lineAt(i).text)) {
      return true;
    }
  }
  return false;
}

function paragraphHasMarkdownTable(document: vscode.TextDocument, startLine: number, endLine: number): boolean {
  for (let i = startLine; i <= endLine; i++) {
    const t = document.lineAt(i).text;
    if (MD_TABLE_SEPARATOR_RE.test(t) || MD_TABLE_ROW_RE.test(t)) {
      return true;
    }
  }
  return false;
}

function paragraphHasAtxHeading(document: vscode.TextDocument, startLine: number, endLine: number): boolean {
  for (let i = startLine; i <= endLine; i++) {
    if (ATX_HEADING_RE.test(document.lineAt(i).text)) {
      return true;
    }
  }
  return false;
}

// Detect fenced code block ranges (``` or ~~~), allowing up to 3 leading spaces
function getFencedCodeBlockRanges(document: vscode.TextDocument): vscode.Range[] {
  const ranges: vscode.Range[] = [];
  let inBlock = false;
  let blockStart = 0;
  let fenceChar = "";
  let fenceLen = 0;

  for (let i = 0; i < document.lineCount; i++) {
    const text = document.lineAt(i).text;

    if (!inBlock) {
      const m = text.match(FENCE_OPEN_RE);
      if (m) {
        const seq = m[1];
        fenceChar = seq[0]; // ` or ~
        fenceLen = seq.length;
        inBlock = true;
        blockStart = i;
      }
      continue;
    }

    // in block -> look for matching closing fence (same char, at least same length)
    if (fenceCloseRe(fenceChar, fenceLen).test(text)) {
      const endLen = document.lineAt(i).text.length;
      ranges.push(new vscode.Range(blockStart, 0, i, endLen));
      inBlock = false;
      fenceChar = "";
      fenceLen = 0;
    }
  }

  if (inBlock) {
    // Unterminated fence until EOF
    const last = document.lineCount - 1;
    ranges.push(new vscode.Range(blockStart, 0, last, document.lineAt(last).text.length));
  }

  return ranges;
}

// True when the line is one of the fence lines delimiting the given
// fenced code block range. The opening line always is one. The range's
// last line is one only when it consists of the block's own fence
// sequence: a shorter sequence of the same character is block content
// (a nested fence), and an unterminated block has no closing fence.
function isFenceDelimiterLine(document: vscode.TextDocument, range: vscode.Range, line: number): boolean {
  if (line === range.start.line) {
    return true;
  }
  if (line !== range.end.line) {
    return false;
  }
  const open = document.lineAt(range.start.line).text.match(FENCE_OPEN_RE);
  if (!open) {
    return false;
  }
  const seq = open[1];
  return fenceCloseRe(seq[0], seq.length).test(document.lineAt(line).text);
}

// Leading indentation width of a line, counting a tab as 4 spaces
function lineIndentWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    if (ch === " ") {
      width += 1;
    } else if (ch === "\t") {
      width += 4;
    } else {
      break;
    }
  }
  return width;
}

// Detect indented code block ranges (lines indented 4+ spaces).  An
// indented block cannot interrupt a paragraph: it starts only where the
// previous line is blank, a block-level construct (heading, horizontal
// rule, fence), or the start of the document -- never directly after a
// paragraph, list item, or blockquote line, where an indented line is a
// continuation of that block instead.  Once started, the block runs
// through indented and blank lines and ends at its last indented line.
function getIndentedCodeBlockRanges(
  document: vscode.TextDocument,
  fencedRanges: vscode.Range[],
  frontMatterRange: vscode.Range | undefined
): vscode.Range[] {
  const ranges: vscode.Range[] = [];
  const isInFence = (line: number) => !!findRangeContainingLine(fencedRanges, line);
  const isInFrontMatter = (line: number) =>
    !!frontMatterRange && line >= frontMatterRange.start.line && line <= frontMatterRange.end.line;

  let canStart = true; // the start of the document can begin a block
  let blockStart = -1;
  let blockLastIndented = -1;

  const closeBlock = () => {
    if (blockStart >= 0) {
      ranges.push(new vscode.Range(blockStart, 0, blockLastIndented, document.lineAt(blockLastIndented).text.length));
      blockStart = -1;
      blockLastIndented = -1;
    }
  };

  for (let i = 0; i < document.lineCount; i++) {
    const text = document.lineAt(i).text;

    if (isInFence(i) || isInFrontMatter(i)) {
      closeBlock();
      canStart = true;
      continue;
    }

    if (text.trim() === "") {
      // A blank line belongs to an open block and lets a new one start
      canStart = true;
      continue;
    }

    if (lineIndentWidth(text) >= 4) {
      if (blockStart >= 0) {
        blockLastIndented = i;
      } else if (canStart && !LIST_ITEM_RE.test(text.trimStart()) && !text.trimStart().startsWith(">")) {
        // An indented list item or blockquote line is not a code block
        blockStart = i;
        blockLastIndented = i;
      }
      canStart = false;
      continue;
    }

    // A non-indented line ends any open block; whether a later indented
    // line may start a block depends on what kind of line this is
    closeBlock();
    canStart = ATX_HEADING_RE.test(text) || THEMATIC_BREAK_RE.test(text);
  }

  closeBlock();
  return ranges;
}

// Given a set of ranges, find one that contains a line
function findRangeContainingLine(ranges: vscode.Range[], line: number): vscode.Range | undefined {
  return ranges.find(r => line >= r.start.line && line <= r.end.line);
}

function rangeOverlapsAny(startLine: number, endLine: number, ranges: vscode.Range[]): boolean {
  return ranges.some(r => !(endLine < r.start.line || startLine > r.end.line));
}

// Detect MDX/JSX expression ranges delimited by balanced { ... } across lines (outside fenced code)
function getJsxExpressionRanges(document: vscode.TextDocument, fencedRanges: vscode.Range[]): vscode.Range[] {
  const ranges: vscode.Range[] = [];
  let depth = 0;
  let currentStart: number | undefined = undefined;

  const isInFence = (line: number) => !!findRangeContainingLine(fencedRanges, line);

  for (let i = 0; i < document.lineCount; i++) {
    const text = document.lineAt(i).text;

    if (isInFence(i)) {
      // If we were inside an expression range, close it before skipping fenced content
      if (currentStart !== undefined) {
        ranges.push(new vscode.Range(currentStart, 0, i - 1, document.lineAt(i - 1).text.length));
        currentStart = undefined;
      }
      continue;
    }

    // Scan the line while ignoring inline code spans delimited by backticks
    let inInline = false;
    let inlineTickRun = 0; // number of backticks that opened the inline span
    let lineInside = depth > 0;

    for (let idx = 0; idx < text.length; idx++) {
      const ch = text[idx];

      if (ch === '`') {
        // Count run length
        let run = 1;
        while (idx + run < text.length && text[idx + run] === '`') {
          run++;
        }
        if (!inInline) {
          inInline = true;
          inlineTickRun = run;
        } else if (run >= inlineTickRun) {
          inInline = false;
          inlineTickRun = 0;
        }
        idx += run - 1; // advance
        continue;
      }

      if (inInline) {
        continue;
      }

      if (ch === '{') {
        depth++;
        lineInside = true; // entering expression on this line
      } else if (ch === '}') {
        depth = Math.max(0, depth - 1);
      }
    }

    if (lineInside) {
      if (currentStart === undefined) {
        currentStart = i;
      }
    } else if (currentStart !== undefined) {
      // Previous range ended on the previous line
      const prev = i - 1;
      ranges.push(new vscode.Range(currentStart, 0, prev, document.lineAt(prev).text.length));
      currentStart = undefined;
    }
  }

  if (currentStart !== undefined) {
    const last = document.lineCount - 1;
    ranges.push(new vscode.Range(currentStart, 0, last, document.lineAt(last).text.length));
  }

  return ranges;
}

interface ParagraphSkipContext {
  document: vscode.TextDocument;
  lineStart: number;
  lineEnd: number;
  fencedRanges: vscode.Range[];
  indentedRanges: vscode.Range[];
  jsxExprRanges: vscode.Range[];
  frontMatterRange: vscode.Range | undefined;
  settings: ReturnType<typeof getSettings>;
  inCodeBlock?: boolean;
}

function shouldSkipParagraph(ctx: ParagraphSkipContext): boolean {
  const { document, lineStart, lineEnd, fencedRanges, indentedRanges, jsxExprRanges, frontMatterRange, settings, inCodeBlock } = ctx;

  // Skip if paragraph overlaps front matter
  if (frontMatterRange && !(lineEnd < frontMatterRange.start.line || lineStart > frontMatterRange.end.line)) {
    return true;
  }

  // Skip if paragraph overlaps JSX expressions, or code blocks --
  // unless the Reflow command was invoked with the cursor inside
  // the code block (inCodeBlock); the formatting providers never
  // set that flag and keep skipping code blocks
  if (rangeOverlapsAny(lineStart, lineEnd, jsxExprRanges) || (!inCodeBlock && (rangeOverlapsAny(lineStart, lineEnd, fencedRanges) || rangeOverlapsAny(lineStart, lineEnd, indentedRanges)))) {
    return true;
  }

  // Skip paragraphs that include ATX headings
  if (paragraphHasAtxHeading(document, lineStart, lineEnd)) {
    return true;
  }

  // Skip paragraphs that contain MDX import statements
  if (paragraphHasMdxImport(document, lineStart, lineEnd)) {
    return true;
  }

  // Skip paragraphs that contain Markdown footnote/reference definitions
  if (paragraphHasFootnoteDef(document, lineStart, lineEnd)) {
    return true;
  }

  // Skip paragraphs that contain Markdown tables
  if (paragraphHasMarkdownTable(document, lineStart, lineEnd)) {
    return true;
  }

  // Skip paragraphs that contain only list symbols and Markdown links
  if (paragraphHasListLinkOnly(document, lineStart, lineEnd)) {
    return true;
  }

  // Skip first paragraph if configured
  if (settings.neverReflowFirstParagraph) {
    const firstPara = getFirstContentParagraphRange(document);
    if (firstPara) {
      const firstStart = firstPara.start.line;
      const firstEnd = firstPara.end.line;
      if (!(lineEnd < firstStart || lineStart > firstEnd)) {
        return true;
      }
    }
  }

  // Do not touch standalone ':::' lines
  if (lineStart === lineEnd && lineStartsWithTripleColon(document.lineAt(lineStart).text)) {
    return true;
  }

  // Do not touch lines that only contain XML tags
  if (lineStart === lineEnd && lineIsXmlTagOnly(document.lineAt(lineStart).text)) {
    return true;
  }

  // Do not touch HTML tags split across lines
  if (isSplitHtmlTagSpan((line) => document.lineAt(line), lineStart, lineEnd, document.lineCount - 1)) {
    return true;
  }

  // Do not touch HTML blocks: a comment, or a block-level element
  // together with everything between its opening and closing tags
  if (getHtmlBlockExtent((line) => document.lineAt(line), lineStart, document.lineCount - 1)) {
    return true;
  }

  return false;
}

export function reflow() {
  let editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showWarningMessage('Open a file first to use Reflow Markdown.');
    return;
  }

  // Skip when inside front matter
  const fm = getFrontMatterRange(editor.document);
  const position = editor.selection.active;
  if (fm && fm.contains(position)) {
    return; // do nothing in front matter
  }

  const fenced = getFencedCodeBlockRanges(editor.document);
  const indented = getIndentedCodeBlockRanges(editor.document, fenced, fm);
  const jsxExpr = getJsxExpressionRanges(editor.document, fenced);

  // Skip when inside a JSX expression
  if (findRangeContainingLine(jsxExpr, position.line)) {
    return;
  }

  // Inside a code block (fenced or indented), the command reflows
  // the paragraph at the cursor -- unless the cursor is on one of
  // the fence lines themselves. (The formatting providers go on
  // skipping code blocks entirely.)
  const fencedRange = findRangeContainingLine(fenced, position.line);
  const indentedRange = findRangeContainingLine(indented, position.line);
  const codeBlockRange = fencedRange ?? indentedRange;
  const inCodeBlock = codeBlockRange !== undefined &&
    !(fencedRange && isFenceDelimiterLine(editor.document, fencedRange, position.line));
  if (codeBlockRange && !inCodeBlock) {
    return;
  }

  // Skip when on a heading line
  if (ATX_HEADING_RE.test(editor.document.lineAt(position.line).text)) {
    return;
  }

  let settings = getSettings(vscode.workspace.getConfiguration("reflowMarkdown", editor.document.uri));
  const selection = editor.selection;
  let sei = getStartEndInfo(editor);

  // A paragraph that reaches outside the code block containing the
  // cursor is not reflowed: the block's lines stay as they are
  if (inCodeBlock && codeBlockRange && (sei.lineStart < codeBlockRange.start.line || sei.lineEnd > codeBlockRange.end.line)) {
    return;
  }

  const skipContext: ParagraphSkipContext = {
    document: editor.document,
    lineStart: sei.lineStart,
    lineEnd: sei.lineEnd,
    fencedRanges: fenced,
    indentedRanges: indented,
    jsxExprRanges: jsxExpr,
    frontMatterRange: fm,
    settings,
    inCodeBlock
  };

  if (shouldSkipParagraph(skipContext)) {
    return;
  }

  const rng = new vscode.Range(sei.lineStart, 0, sei.lineEnd, editor.document.lineAt(sei.lineEnd).text.length);
  const reflowed = getReflowedText(sei, editor.document.getText(rng), settings);
  let applied = editor.edit(function (textEditorEdit) {
    textEditorEdit.replace(rng, reflowed);
  });

  // reset selection (TODO may be contra-intuitive... maybe rather reset to single position, always?)
  editor.selection = selection;
  return applied;
}

export function activate(context: vscode.ExtensionContext) {
  let disposable = vscode.commands.registerCommand("reflow-markdown.reflowMarkdown", reflow);
  context.subscriptions.push(disposable);

  // If you registered formatting providers previously, ensure they skip front matter:
  const selector: vscode.DocumentSelector = [
    { language: "markdown", scheme: "file" },
    { language: "markdown", scheme: "untitled" }
  ];

  class MarkdownReflowFormatter implements vscode.DocumentFormattingEditProvider, vscode.DocumentRangeFormattingEditProvider {
    provideDocumentFormattingEdits(document: vscode.TextDocument): vscode.TextEdit[] {
      const settings = getSettings(vscode.workspace.getConfiguration("reflowMarkdown", document.uri));
      return computeReflowEdits(document, undefined, settings);
    }
    provideDocumentRangeFormattingEdits(document: vscode.TextDocument, range: vscode.Range): vscode.TextEdit[] {
      const settings = getSettings(vscode.workspace.getConfiguration("reflowMarkdown", document.uri));
      return computeReflowEdits(document, range, settings);
    }
  }

  context.subscriptions.push(
    vscode.languages.registerDocumentFormattingEditProvider(selector, new MarkdownReflowFormatter())
  );
  context.subscriptions.push(
    vscode.languages.registerDocumentRangeFormattingEditProvider(selector, new MarkdownReflowFormatter())
  );
}

// Ensure formatting never edits front matter
function computeReflowEdits(
  document: vscode.TextDocument,
  targetRange: vscode.Range | undefined,
  settings: ReturnType<typeof getSettings>
): vscode.TextEdit[] {
  const edits: vscode.TextEdit[] = [];
  const fm = getFrontMatterRange(document);
  const fenced = getFencedCodeBlockRanges(document);
  const indented = getIndentedCodeBlockRanges(document, fenced, fm);
  const jsxExpr = getJsxExpressionRanges(document, fenced);

  const hasRange = !!targetRange;
  const startLine = hasRange ? targetRange!.start.line : 0;
  const endLine = hasRange ? targetRange!.end.line : document.lineCount - 1;

  // If whole document: start after front matter
  let i = (!hasRange && fm) ? Math.max(startLine, fm.end.line + 1) : startLine;

  // If selection entirely inside front matter: nothing to do
  if (hasRange && fm && fm.contains(targetRange!)) {
    return edits;
  }

  const lineAtFunc = (line: number) => document.lineAt(line);

  while (i <= endLine) {
    // Skip lines inside front matter
    if (fm && i >= fm.start.line && i <= fm.end.line) {
      i = fm.end.line + 1;
      continue;
    }

    // Skip lines inside fenced code blocks
    const fencedRange = findRangeContainingLine(fenced, i);
    if (fencedRange) {
      i = fencedRange.end.line + 1;
      continue;
    }

    // Skip lines inside indented code blocks
    const indentedRange = findRangeContainingLine(indented, i);
    if (indentedRange) {
      i = indentedRange.end.line + 1;
      continue;
    }

    // Skip lines inside JSX expression ranges
    const jsxRange = findRangeContainingLine(jsxExpr, i);
    if (jsxRange) {
      i = jsxRange.end.line + 1;
      continue;
    }

    const midLine = document.lineAt(i);
    const o = new OtherInfo();
    const s = getStartLine(lineAtFunc, midLine);
    const e = getEndLine(lineAtFunc, midLine, document.lineCount - 1, o);
    o.indents = getLineIndent(s.firstNonWhitespaceCharacterIndex, s.text);

    const sei: StartEndInfo = {
      lineStart: s.lineNumber,
      lineEnd: e.lineNumber,
      otherInfo: o
    };

    // For range formatting: skip paragraphs outside or crossing the selection
    if (hasRange) {
      if (sei.lineEnd < startLine) { i = sei.lineEnd + 1; continue; }
      if (sei.lineStart > endLine) { break; }
      if (sei.lineStart < startLine || sei.lineEnd > endLine) { i = sei.lineEnd + 1; continue; }
    }

    const skipContext: ParagraphSkipContext = {
      document,
      lineStart: sei.lineStart,
      lineEnd: sei.lineEnd,
      fencedRanges: fenced,
      indentedRanges: indented,
      jsxExprRanges: jsxExpr,
      frontMatterRange: fm,
      settings
    };

    if (shouldSkipParagraph(skipContext)) {
      i = sei.lineEnd + 1;
      continue;
    }

    const rng = new vscode.Range(
      sei.lineStart, 0,
      sei.lineEnd, document.lineAt(sei.lineEnd).text.length
    );
    const original = document.getText(rng);
    const reflowed = getReflowedText(sei, original, settings);
    if (original !== reflowed) {
      edits.push(vscode.TextEdit.replace(rng, reflowed));
    }

    i = sei.lineEnd + 1;
  }

  return edits;
}

export function deactivate() {
}
