import * as assert from 'assert';
import * as vscode from 'vscode';
import {
  replaceSpacesInLinkTextWithBs,
  replaceSpacesInInlineCodeWithBs,
  replaceSpacesInHtmlTagsWithBs,
  getListStart,
  getBlockQuote,
  lineTooLong,
  getReflowedText,
  StartEndInfo,
  getLineIndent,
  getStartLine,
  getEndLine,
  Settings,
  getSettings,
  OtherInfo
} from "../testable";

// Shared helpers for the other suites, kept here with the helper
// tests: MockTextLine mocks a vscode text line, makeSettings builds
// a Settings object from the real configuration, and reflowAll
// reflows a whole document paragraph by paragraph.

// builds a fresh Settings object from the real configuration
// (cloned, so overriding a field never mutates the config's values)
export function makeSettings(overrides: object): Settings {
  const s: Settings = JSON.parse(JSON.stringify(getSettings(vscode.workspace.getConfiguration("reflowMarkdown"))));
  return Object.assign(s, overrides);
}

// reflows a whole document (array of lines) paragraph by paragraph,
// the same way the befor.md/after.md fixture test does
export function reflowAll(lines: string[], settings: Settings): string[] {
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

// takes an array of lines and an index and turns it into a mock vscode text line
export class MockTextLine implements vscode.TextLine {

  constructor(private lines: string[], private lineNum: number) {

  }

  lineAtFunc = (line: number): vscode.TextLine => {
      if (line < 0 || line > this.lines.length - 1) {
          throw(new Error("rut row!"));
      }

      return new MockTextLine(this.lines, line);
  };
   /**
   * The zero-based line number.
   *
   * @readonly
   */
  get lineNumber(): number { return this.lineNum; }

  /**
   * The text of this line without the line separator characters.
   *
   * @readonly
   */
  get text(): string { return  this.lines[this.lineNumber]; }
   

  /**
   * The range this line covers without the line separator characters.
   *
   * @readonly
   */
  get range(): vscode.Range { return { } as vscode.Range; }

  /**
   * The range this line covers with the line separator characters.
   *
   * @readonly
   */
  get rangeIncludingLineBreak(): vscode.Range { return {} as vscode.Range; }

  /**
   * The offset of the first character which is not a whitespace character as defined
   * by `/\s/`. **Note** that if a line is all whitespaces the length of the line is returned.
   *
   * @readonly
   */
  get firstNonWhitespaceCharacterIndex(): number { 
      let firstNonWhitespaceCharacterMatch = this.text.match(/\S/);
      if (firstNonWhitespaceCharacterMatch) {
          return this.text.indexOf(firstNonWhitespaceCharacterMatch[0]);
      } else {
          return this.text.length;
      }
  }

  /**
   * Whether this line is whitespace only, shorthand
   * for [TextLine.firstNonWhitespaceCharacterIndex](#TextLine.firstNonWhitespaceCharacterIndex) === [TextLine.text.length](#TextLine.text).
   *
   * @readonly
   */
  get isEmptyOrWhitespace(): boolean {
      return this.firstNonWhitespaceCharacterIndex === this.text.length;
  }

};


suite('Text Helpers', () => {

  test("replaceSpacesInLinkTextWithBs", () => {
    assert.strictEqual(replaceSpacesInLinkTextWithBs("[abc]"             /**/), "[abc]"                   /**/);
    assert.strictEqual(replaceSpacesInLinkTextWithBs("xxx[abc]xxx"       /**/), "xxx[abc]xxx"             /**/);
    assert.strictEqual(replaceSpacesInLinkTextWithBs("[a b]"             /**/), "[a\x08b]"                /**/);
    assert.strictEqual(replaceSpacesInLinkTextWithBs("asdf [a b a] asdf" /**/), "asdf [a\x08b\x08a] asdf" /**/);
  });

  test("replaceSpacesInInlineCodeWithBs", () =>{
    assert.strictEqual(replaceSpacesInInlineCodeWithBs("`abc`"       /**/), "`abc`"               /**/);
    assert.strictEqual(replaceSpacesInInlineCodeWithBs("`a b`"       /**/), "`a\x08b`"            /**/);
    assert.strictEqual(replaceSpacesInInlineCodeWithBs("``abc``"     /**/), "``abc``"             /**/);
    assert.strictEqual(replaceSpacesInInlineCodeWithBs("``a b``"     /**/), "``a\x08b``"          /**/);
    assert.strictEqual(replaceSpacesInInlineCodeWithBs("``a ` b``"   /**/), "``a\x08`\x08b``"     /**/);
  });

  test("replaceSpacesInHtmlTagsWithBs", () => {
    assert.strictEqual(replaceSpacesInHtmlTagsWithBs("a < b"), "a < b");
    assert.strictEqual(replaceSpacesInHtmlTagsWithBs("<span class=\"a b\">x</span>"), "<span\x08class=\"a\x08b\">x</span>");
    assert.strictEqual(replaceSpacesInHtmlTagsWithBs("no tags at all"), "no tags at all");
  });

  test("getListStart", () => {
    assert.ok(getListStart("1. "      /**/));
    assert.ok(getListStart(" 1. "     /**/));
    assert.ok(getListStart("  1. "    /**/));
    assert.ok(getListStart("99. "     /**/));
    assert.ok(getListStart(" 99. "    /**/));
    assert.ok(getListStart("  99. "   /**/));
    assert.ok(getListStart("* "       /**/));
    assert.ok(getListStart("* abc"    /**/));
    assert.ok(getListStart("*  "      /**/));
    assert.ok(getListStart("*  abc"   /**/));
    assert.ok(getListStart("- "       /**/));
    assert.ok(getListStart("- abc"    /**/));
    assert.ok(getListStart("-  "      /**/));
    assert.ok(getListStart("-  abc"   /**/));
    assert.ok(!getListStart("  1."     /**/));
    assert.ok(!getListStart("  1.abc"  /**/));
    assert.ok(!getListStart("  99."    /**/));
    assert.ok(!getListStart("  99.abc" /**/));
    assert.ok(!getListStart("*"        /**/));
    assert.ok(!getListStart("*abc"     /**/));
    assert.ok(!getListStart("-"        /**/));
    assert.ok(!getListStart("-abc"     /**/));
  });

  // line beginning + [zero or more spaces + 1 greater than sign](one-or-more) + 1 or more spaces
  test("getBlockQuote", () =>{
      
    assert.ok(getBlockQuote("> "      /**/));
    assert.ok(getBlockQuote(">> "     /**/));
    assert.ok(getBlockQuote(">>> "    /**/));
    assert.ok(getBlockQuote(" >"      /**/));
    assert.ok(getBlockQuote(" >>"     /**/));
    assert.ok(getBlockQuote(" >>>"    /**/));
    assert.ok(getBlockQuote(" > "     /**/));
    assert.ok(getBlockQuote(" > > "   /**/));
    assert.ok(getBlockQuote(" > > >"  /**/));
    assert.ok(getBlockQuote(" >  x"   /**/));   //multiple spaces....bad but still treat as blockquote for now
    assert.ok(getBlockQuote(" >  > "  /**/));   //multiple spaces....bad but still treat as blockquote for now
    assert.ok(getBlockQuote(" >  >  >"/**/));   //multiple spaces....bad but still treat as blockquote for now
  });

  test("lineTooLong", () => {
    assert.strictEqual(lineTooLong('', 1), false);
    assert.strictEqual(lineTooLong('', 0), false);
    assert.strictEqual(lineTooLong('x', 1), false);
    assert.strictEqual(lineTooLong('x', 0), true);
  });

});
