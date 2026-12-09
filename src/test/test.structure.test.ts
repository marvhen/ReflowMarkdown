import * as assert from 'assert';
import { makeSettings, reflowAll } from "./test.helpers.test";

// Guards for pre-existing behavior that the simplification of
// reflow() onto getReflowedText must not break.

suite('Document Structure', () => {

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
    const settings = makeSettings({ preferredLineLength: 80, resizeHeaderDashLines: true });
    assert.deepStrictEqual(reflowAll(["A Short Heading", "---"], settings), ["A Short Heading", "---------------"]);
    assert.deepStrictEqual(reflowAll(["A Short Heading", "==="], settings), ["A Short Heading", "==============="]);
  });

  test("html_comment_is_not_reflowed", () => {
    // a multi-line HTML comment is left exactly as it is, including
    // its text and its closing delimiter: the delimiter is not
    // replaced by a line of dashes, and the text is not wrapped
    const settings = makeSettings({ preferredLineLength: 80 });
    const doc = [
      "<!--",
      "lorem ipsum dolor sit amet consectetur adipiscing elit reprehenderit dolores velit id quidem et ut et provident sint molestias maxime et do id eos autem et commodo non dolor aut dolore ut corrupti excepturi libero atque laborum officia vero incididunt eu iusto est voluptatum minus ipsum voluptas aliquip voluptate sit",
      "-->",
      "",
      "# Markdown"
    ];
    assert.deepStrictEqual(reflowAll(doc, settings), doc);
  });

  test("html_comment_spanning_a_blank_line_is_not_reflowed", () => {
    // a comment is one block even when a blank line splits its text;
    // the paragraph after it reflows normally
    const settings = makeSettings({ preferredLineLength: 80 });
    const doc = [
      "<!--",
      "A comment whose text is split by a blank line,",
      "",
      "so it reads as two paragraphs but is one comment.",
      "-->",
      "",
      "Text after the comment that is long enough to need reflowing when it is written out on a single line like this."
    ];
    const expected = [
      "<!--",
      "A comment whose text is split by a blank line,",
      "",
      "so it reads as two paragraphs but is one comment.",
      "-->",
      "",
      "Text after the comment that is long enough to need reflowing when it is written",
      "out on a single line like this."
    ];
    assert.deepStrictEqual(reflowAll(doc, settings), expected);
  });

  test("html_block_contents_are_not_reflowed", () => {
    // a block-level element and everything between its opening and
    // closing tags -- nested elements included -- is left exactly
    // as it is, while the paragraphs around the block reflow
    const settings = makeSettings({ preferredLineLength: 80 });
    const doc = [
      "A paragraph of plain text that is long enough to need reflowing when it is written out on a single line like this one.",
      "<div>",
      "  <section>",
      "    Text inside the nested elements that is written across several short",
      "    lines and would normally be joined and wrapped by reflow if it were",
      "    an ordinary Markdown paragraph instead of HTML contents here.",
      "  </section>",
      "</div>",
      "Another paragraph of plain text that is also long enough to need reflowing when it is written out on one line."
    ];
    const expected = [
      "A paragraph of plain text that is long enough to need reflowing when it is",
      "written out on a single line like this one.",
      "<div>",
      "  <section>",
      "    Text inside the nested elements that is written across several short",
      "    lines and would normally be joined and wrapped by reflow if it were",
      "    an ordinary Markdown paragraph instead of HTML contents here.",
      "  </section>",
      "</div>",
      "Another paragraph of plain text that is also long enough to need reflowing when",
      "it is written out on one line."
    ];
    assert.deepStrictEqual(reflowAll(doc, settings), expected);
  });

  test("split_html_tag_survives_reflow", () => {
    // an HTML tag split across lines is left exactly as it is, while
    // the paragraphs before and after it reflow normally
    const settings = makeSettings({ preferredLineLength: 80 });
    const doc = [
      "A paragraph of plain text that is long enough to need reflowing when it is written out on a single line like this one.",
      "<img",
      "  src=\"images/team-photo.jpg\"",
      "  alt=\"The whole team in front of the office building\">",
      "Another paragraph of plain text that is also long enough to need reflowing when it is written out on one line."
    ];
    const expected = [
      "A paragraph of plain text that is long enough to need reflowing when it is",
      "written out on a single line like this one.",
      "<img",
      "  src=\"images/team-photo.jpg\"",
      "  alt=\"The whole team in front of the office building\">",
      "Another paragraph of plain text that is also long enough to need reflowing when",
      "it is written out on one line."
    ];
    assert.deepStrictEqual(reflowAll(doc, settings), expected);
  });

  test("inline_html_tag_is_not_split_or_changed", () => {
    // a tag embedded in a Markdown paragraph moves as the paragraph
    // wraps, but the tag itself -- attributes and their spaces
    // included -- is never split or changed
    const settings = makeSettings({ preferredLineLength: 40 });
    assert.deepStrictEqual(
      reflowAll(["Use the <span class=\"highlighted text\">marked words</span> when the build finishes and then check the log output carefully"], settings),
      [
        "Use the",
        "<span class=\"highlighted text\">marked",
        "words</span> when the build finishes and",
        "then check the log output carefully"
      ]);
  });

  test("void_html_element_on_its_own_line_survives_reflow", () => {
    // a void element has no closing tag: the line holding it is a
    // boundary that reflow leaves alone, and the paragraphs around
    // it reflow normally
    const settings = makeSettings({ preferredLineLength: 80 });
    const doc = [
      "Text before the break that is long enough to need reflowing when it is written out on a single line like this.",
      "<hr>",
      "Text after the break that is also long enough to need reflowing when it is written out on a single line."
    ];
    const expected = [
      "Text before the break that is long enough to need reflowing when it is written",
      "out on a single line like this.",
      "<hr>",
      "Text after the break that is also long enough to need reflowing when it is",
      "written out on a single line."
    ];
    assert.deepStrictEqual(reflowAll(doc, settings), expected);
  });

  test("html_tag_with_attributes_on_its_own_line_survives_reflow", () => {
    // a tag whose attributes contain spaces is not wrapped or
    // respaced, even when the tag is longer than the preferred
    // line length
    const settings = makeSettings({ preferredLineLength: 80 });
    const doc = [
      "Text before the image that is long enough to need reflowing when it is written out on a single line like this.",
      "<img src=\"images/team-photo.jpg\" alt=\"The whole team in front of the office building\">",
      "Text after the image that is also long enough to need reflowing when it is written out on a single line."
    ];
    const expected = [
      "Text before the image that is long enough to need reflowing when it is written",
      "out on a single line like this.",
      "<img src=\"images/team-photo.jpg\" alt=\"The whole team in front of the office building\">",
      "Text after the image that is also long enough to need reflowing when it is",
      "written out on a single line."
    ];
    assert.deepStrictEqual(reflowAll(doc, settings), expected);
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

});
