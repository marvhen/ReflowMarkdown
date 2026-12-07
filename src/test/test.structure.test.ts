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
