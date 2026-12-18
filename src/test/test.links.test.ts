import * as assert from 'assert';
import { replaceSpacesInLinkTextWithBs } from "../testable";
import { makeSettings, reflowAll } from "./test.helpers.test";

// Regression tests for the wrapLongLinks fixes.

// a paragraph whose link the 3.2.0 reflow had already split inside
// its link text
const splitLinkParagraph = [
  "This documentation covers the latest version **Widget.Documentation.MarkdownTools** v1.1.1. For a",
  "list of differences between versions, see the [What's new in",
  "MarkdownTools?](/documentation/docs/markdowntools/markdowntools-release-notes)."
];

suite('Link Wrapping', () => {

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

  test("link_ending_exactly_at_preferred_length_stays_on_the_line", () => {
    // issue #20: a link that brings the line to exactly
    // preferredLineLength (80) must stay, like a plain word does;
    // the first line below is exactly 80 characters
    const settings = makeSettings({ preferredLineLength: 80, wrapLongLinks: "wrap" });
    assert.deepStrictEqual(
      reflowAll(["The quick brown fox jumps over the lazy dog and then reads [the docs](abcd.html) for details."], settings),
      [
        "The quick brown fox jumps over the lazy dog and then reads [the docs](abcd.html)",
        "for details."
      ]);
  });

  test("link_ending_one_past_preferred_length_wraps", () => {
    // one character longer (81) and the link still wraps
    const settings = makeSettings({ preferredLineLength: 80, wrapLongLinks: "wrap" });
    assert.deepStrictEqual(
      reflowAll(["The quick brown fox jumps over the lazy dog and then reads [the docs](abcde.html) for details."], settings),
      [
        "The quick brown fox jumps over the lazy dog and then reads",
        "[the docs](abcde.html) for details."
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
