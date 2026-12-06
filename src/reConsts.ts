// MDX import detection (matches `import X from "..."` and `import "..."`)
export const MDX_IMPORT_RE = /^\s*import\s+(?:[^'";]+?\s+from\s+)?['"][^'"]+['"]\s*;?\s*$/;

// Lines starting with ':::'
export const TRIPLE_COLON_RE = /^\s*:::/;

// Lines that only contain an opening or closing XML tag or HTML comment
export const XML_TAG_ONLY_RE = /^\s*<\/?[a-zA-Z][a-zA-Z0-9\-]*(?:\s[^>]*)?\/?>\s*$/;
export const HTML_COMMENT_ONLY_RE = /^\s*<!--.*?-->\s*$/;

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
