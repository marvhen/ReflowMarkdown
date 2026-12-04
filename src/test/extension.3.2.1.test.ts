import * as assert from 'assert';

// Regression tests for the wrapLongLinks fixes,
// plus guards for pre-existing behavior that the simplification of
// reflow() onto getReflowedText must not break.  Written in the same style as
// extension.test.ts: the reflow cases drive getReflowedText paragraph
// by paragraph with a MockTextLine, exactly like the
// getReflowedText_compare_before_and_after fixture test does.
import * as vscode from 'vscode';
import {
  replaceSpacesInLinkTextWithBs,
  getReflowedText,
  StartEndInfo,
  getLineIndent,
  getStartLine,
  getEndLine,
  Settings,
  getSettings,
  OtherInfo
} from "../testable";

// builds a fresh Settings object (getSettings() returns the shared
// defaults object, so clone it before overriding anything)
function makeSettings(overrides: object): Settings {
  const s: Settings = JSON.parse(JSON.stringify(getSettings()));
  return Object.assign(s, overrides);
}

// reflows a whole document (array of lines) paragraph by paragraph,
// the same way the befor.md/after.md fixture test does
function reflowAll(lines: string[], settings: Settings): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const mock = new MockTextLine(lines, i);
    const o = new OtherInfo();
    const s = getStartLine(mock.lineAtFunc, mock);
    const e = getEndLine(mock.lineAtFunc, mock, lines.length - 1, o);
    o.indents = getLineIndent(s.firstNonWhitespaceCharacterIndex, s.text);
    const sei: StartEndInfo = { lineStart: s.lineNumber, lineEnd: e.lineNumber, otherInfo: o };
    const text = lines.slice(sei.lineStart, sei.lineEnd + 1).join("\r\n");
    out.push(...getReflowedText(sei, text, settings).split("\n"));
    i = sei.lineEnd + 1;
  }
  return out;
}

// a paragraph whose link the 3.2.0 reflow had already split inside
// its link text
const splitLinkParagraph = [
  "This documentation covers the latest version **Widget.Documentation.MarkdownTools** v1.1.1. For a",
  "list of differences between versions, see the [What's new in",
  "MarkdownTools?](/documentation/docs/markdowntools/markdowntools-release-notes)."
];

suite('Regression Tests', () => {

  test("replaceSpacesInLinkTextWithBs_collapses_line_break_in_link_text_to_one_space", () => {
    // a link whose text is already wrapped across lines must still be
    // recognized as one link, and the line break (plus any indent of
    // the continuation line) must come back as a single space
    assert.strictEqual(replaceSpacesInLinkTextWithBs("[What's new in\r\nMarkdownTools?]")   /**/, "[What's\x08new\x08in\x08MarkdownTools?]");
    assert.strictEqual(replaceSpacesInLinkTextWithBs("[What's new in\r\n  MarkdownTools?]") /**/, "[What's\x08new\x08in\x08MarkdownTools?]");
  });

  test("wrap_moves_the_whole_link_to_the_next_line", () => {
    // with wrapLongLinks "wrap" the whole link moves to the next line
    // instead of being split, at a preferredLineLength of 100
    const settings = makeSettings({ preferredLineLength: 100, wrapLongLinks: "wrap" });
    assert.deepStrictEqual(reflowAll(splitLinkParagraph, settings), [
      "This documentation covers the latest version **Widget.Documentation.MarkdownTools** v1.1.1. For a",
      "list of differences between versions, see the",
      "[What's new in MarkdownTools?](/documentation/docs/markdowntools/markdowntools-release-notes)."
    ]);
  });

  test("doNotWrap_never_splits_the_link_text", () => {
    // with wrapLongLinks "doNotWrap" the link is never split and never
    // moved to the next line either (the semantics of the existing
    // befor.md/after.md fixture): it stays glued to the line it is on
    // and that line is allowed to exceed the preferred length.  What
    // matters here is that the already-split link text is
    // rejoined and the setting now takes effect at all.
    const settings = makeSettings({ preferredLineLength: 100, wrapLongLinks: "doNotWrap" });
    assert.deepStrictEqual(reflowAll(splitLinkParagraph, settings), [
      "This documentation covers the latest version **Widget.Documentation.MarkdownTools** v1.1.1. For a",
      "list of differences between versions, see the [What's new in MarkdownTools?](/documentation/docs/markdowntools/markdowntools-release-notes)."
    ]);
  });

  test("horizontal_rule_survives_reflow", () => {
    const settings = makeSettings({ preferredLineLength: 80 });
    const doc = [
      "Text before a rule.",
      "",
      "---",
      "",
      "Text after a rule."
    ];
    assert.deepStrictEqual(reflowAll(doc, settings), doc);
  });

  test("setext_heading_dashes_still_resize_to_the_heading", () => {
    // the horizontal-rule fix must not disable the heading-dash handling:
    // a dash (or equals) line under actual heading text is still
    // resized to the heading's length
    const settings = makeSettings({ preferredLineLength: 80 });
    assert.deepStrictEqual(reflowAll(["A Short Heading", "---"], settings), ["A Short Heading", "---------------"]);
    assert.deepStrictEqual(reflowAll(["A Short Heading", "==="], settings), ["A Short Heading", "==============="]);
  });

  test("inline_code_span_is_not_split", () => {
    const settings = makeSettings({ preferredLineLength: 40 });
    assert.deepStrictEqual(
      reflowAll(["Run the `frobnicate the widget now` command when the build finishes and then check the log output carefully"], settings),
      [
        "Run the `frobnicate the widget now`",
        "command when the build finishes and then",
        "check the log output carefully"
      ]);
  });

  test("list_item_with_long_link_keeps_its_hanging_indent", () => {
    const settings = makeSettings({ preferredLineLength: 50, wrapLongLinks: "wrap" });
    assert.deepStrictEqual(
      reflowAll(["- This list item has a [fairly long link text](http://example.com/some/long/path) and trailing words to wrap"], settings),
      [
        "- This list item has a",
        "  [fairly long link text](http://example.com/some/long/path)",
        "  and trailing words to wrap"
      ]);
  });

  test("image_alt_text_is_not_split", () => {
    const settings = makeSettings({ preferredLineLength: 40 });
    assert.deepStrictEqual(
      reflowAll(["See the diagram ![the big architecture diagram](img/arch.png) for how the pieces fit together in the system"], settings),
      [
        "See the diagram",
        "![the big architecture diagram](img/arch.png)",
        "for how the pieces fit together in the",
        "system"
      ]);
  });

  test("link_longer_than_the_line_goes_on_its_own_line_unsplit", () => {
    const settings = makeSettings({ preferredLineLength: 40, wrapLongLinks: "wrap" });
    assert.deepStrictEqual(
      reflowAll(["Short lead in words then [a link whose text and target are long](http://example.com/very/long/target) plus tail words here"], settings),
      [
        "Short lead in words then",
        "[a link whose text and target are long](http://example.com/very/long/target)",
        "plus tail words here"
      ]);
  });

  test("wrap_lets_the_text_after_the_link_share_its_line", () => {
    // under "wrap" the link starts the next line and the following
    // words fill in after it on that same line
    const settings = makeSettings({ preferredLineLength: 60, wrapLongLinks: "wrap" });
    assert.deepStrictEqual(
      reflowAll(["Alpha beta gamma delta epsilon zeta eta theta [a medium link](http://example.com/page) iota kappa lambda mu nu xi omicron pi rho sigma."], settings),
      [
        "Alpha beta gamma delta epsilon zeta eta theta",
        "[a medium link](http://example.com/page) iota kappa lambda",
        "mu nu xi omicron pi rho sigma."
      ]);
  });
});

// takes an array of lines and an index and turns it into a mock vscode text line
// (same class as in extension.test.ts, which does not export it)
class MockTextLine implements vscode.TextLine {

  constructor(private lines: string[], private lineNum: number) {

  }

  lineAtFunc = (line: number): vscode.TextLine => {
      if (line < 0 || line > this.lines.length - 1) {
          throw(new Error("rut row!"));
      }

      return new MockTextLine(this.lines, line);
  };

  get lineNumber(): number { return this.lineNum; }

  get text(): string { return  this.lines[this.lineNumber]; }

  get range(): vscode.Range { return { } as vscode.Range; }

  get rangeIncludingLineBreak(): vscode.Range { return {} as vscode.Range; }

  get firstNonWhitespaceCharacterIndex(): number {
      let firstNonWhitespaceCharacterMatch = this.text.match(/\S/);
      if (firstNonWhitespaceCharacterMatch) {
          return this.text.indexOf(firstNonWhitespaceCharacterMatch[0]);
      } else {
          return this.text.length;
      }
  }

  get isEmptyOrWhitespace(): boolean {
      return this.firstNonWhitespaceCharacterIndex === this.text.length;
  }

};
