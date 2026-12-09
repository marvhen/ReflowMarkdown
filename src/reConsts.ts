// MDX import detection (matches `import X from "..."` and `import "..."`)
export const MDX_IMPORT_RE = /^\s*import\s+(?:[^'";]+?\s+from\s+)?['"][^'"]+['"]\s*;?\s*$/;

// Lines starting with ':::'
export const TRIPLE_COLON_RE = /^\s*:::/;

// Lines that only contain an opening or closing XML tag or HTML comment
export const XML_TAG_ONLY_RE = /^\s*<\/?[a-zA-Z][a-zA-Z0-9\-]*(?:\s[^>]*)?\/?>\s*$/;

// The start of an HTML tag at the beginning of a line: optional leading
// whitespace, then '<' immediately followed by a tag name or '/' and a
// tag name. HTML does not allow whitespace between '<' and the name.
// The tag's closing '>' may be on a later line.
export const HTML_TAG_START_RE = /^\s*<\/?[a-zA-Z][a-zA-Z0-9\-]*/;

// Lines that only contain a complete HTML comment, from '<!--' to
// '-->' on the same line
export const HTML_COMMENT_ONLY_RE = /^\s*<!--.*?-->\s*$/;

// Lines that only contain the closing delimiter of a multi-line
// HTML comment
export const HTML_COMMENT_CLOSE_RE = /^\s*-->\s*$/;

// A complete HTML tag (or comment, declaration, or processing
// instruction) anywhere in text: '<' immediately followed by a tag
// name, '/', '!' or '?', up to the closing '>' (or '-->' for a
// comment). A '<' followed by anything else, such as the '<' in
// "a < b", is not a tag.
export const HTML_TAG_TOKEN_RE = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<![^>]*>|<\/?[a-zA-Z][a-zA-Z0-9\-]*[^>]*>/g;

// The block-level HTML element names (the CommonMark HTML block
// list, plus the raw-text elements script, pre, style and textarea):
// one of these at the start of a line opens an HTML block whose
// contents are never reflowed
export const HTML_BLOCK_TAGS: ReadonlySet<string> = new Set([
  "address", "article", "aside", "basefont", "blockquote", "body",
  "caption", "center", "col", "colgroup", "dd", "details", "dialog",
  "dir", "div", "dl", "dt", "fieldset", "figcaption", "figure",
  "footer", "form", "frame", "frameset", "h1", "h2", "h3", "h4",
  "h5", "h6", "head", "header", "hr", "html", "iframe", "legend",
  "li", "main", "menu", "menuitem", "nav", "noframes", "ol",
  "optgroup", "option", "p", "param", "pre", "script", "search",
  "section", "style", "summary", "table", "tbody", "td", "textarea",
  "tfoot", "th", "thead", "title", "tr", "track", "ul",
]);

// Void HTML elements never have contents or a closing tag, so they
// never open an HTML block
export const HTML_VOID_TAGS: ReadonlySet<string> = new Set([
  "area", "base", "basefont", "br", "col", "embed", "frame", "hr",
  "img", "input", "link", "meta", "param", "source", "track", "wbr",
]);

// Raw-text elements: their contents are literal text, so no tag
// inside them opens or closes anything until their own closing tag
export const HTML_RAWTEXT_TAGS: ReadonlySet<string> = new Set([
  "script", "pre", "style", "textarea",
]);

// Markdown footnote or reference definition lines, e.g. `[tags]: /path` or `[^1]: text`
export const FOOTNOTE_DEF_RE = /^\s*\[\^?[^\]]+\]:[ \t]+/;

// Lines that only contain a list symbol (- or *) and a Markdown link
export const LIST_LINK_ONLY_RE = /^\s*[-*]\s+\[[^\]]*\]\([^)]*\)\.?\s*$/;

// List item markers at the start of a line: a bullet (-, *, +) or an ordered marker of 1-9 digits ending in '.' or ')'
export const LIST_ITEM_RE = /^([-*+]|\d{1,9}[.)])\s/;

// Markdown table detection (pipe rows and header separator lines)
export const MD_TABLE_SEPARATOR_RE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/;
export const MD_TABLE_ROW_RE = /^\s*\|.*\|.*$/;

// ATX heading lines starting with up to 3 spaces and 1-6 '#'
export const ATX_HEADING_RE = /^\s{0,3}#{1,6}(?:\s|$)/;

// Thematic break (horizontal rule) lines: at least 3 of -, _ or * in a row, with up to 3 leading spaces
export const THEMATIC_BREAK_RE = /^\s{0,3}(-{3,}|_{3,}|\*{3,})\s*$/;

// Hyperlink detection within a line
export const HYPERLINK_RE = /\[[\s\S]*?\]/g; // [\s\S] so link text already wrapped across lines still matches

// Opening fence of a fenced code block: 3 or more backticks or tildes with up to 3 leading spaces; capture group 1 is the fence sequence itself
export const FENCE_OPEN_RE = /^\s{0,3}(`{3,}|~{3,})/;

// Closing fence of a fenced code block: the fence character repeated at least as many times as in the opening fence, and nothing else on the line
export function fenceCloseRe(fenceChar: string, fenceLength: number): RegExp {
  return new RegExp(`^\\s{0,3}${fenceChar}{${fenceLength},}\\s*$`);
}
