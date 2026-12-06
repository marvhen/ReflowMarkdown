import * as assert from 'assert';
import * as vscode from 'vscode';
import { reflow } from '../extension';

// The Reflow command reflows the paragraph at the cursor inside an
// indented (4-space) code block, just as it does inside a fenced
// block: the paragraph's lines are joined and wrapped, keeping the
// block's indentation. With the cursor outside the block, the
// command leaves the block's lines exactly as they are instead of
// joining them into the surrounding text.
suite('Indented Code Block', function () {
  this.timeout(20000);

  test("reflow_command_joins_lines_of_a_paragraph_inside_an_indented_code_block", async () => {
    const content = [
      "### Test",
      "",
      "blah blah blah:",
      "",
      "    foo: bar",
      "    baz",
      ""
    ].join("\n");
    const doc = await vscode.workspace.openTextDocument({ language: "markdown", content });
    const editor = await vscode.window.showTextDocument(doc);
    // cursor on the first line of the indented code block
    editor.selection = new vscode.Selection(new vscode.Position(4, 4), new vscode.Position(4, 4));
    await reflow();
    const expected = [
      "### Test",
      "",
      "blah blah blah:",
      "",
      "    foo: bar baz",
      ""
    ].join("\n");
    assert.strictEqual(doc.getText(), expected);
  });

  test("reflow_command_wraps_a_long_line_inside_an_indented_code_block", async () => {
    const content = [
      "Some intro text.",
      "",
      "    This is a long line of text inside an indented code block that the reflow command wraps at the preferred line length",
      ""
    ].join("\n");
    const doc = await vscode.workspace.openTextDocument({ language: "markdown", content });
    const editor = await vscode.window.showTextDocument(doc);
    // cursor on the long line inside the indented code block
    editor.selection = new vscode.Selection(new vscode.Position(2, 4), new vscode.Position(2, 4));
    await reflow();
    const expected = [
      "Some intro text.",
      "",
      "    This is a long line of text inside an indented code block that the reflow",
      "    command wraps at the preferred line length",
      ""
    ].join("\n");
    assert.strictEqual(doc.getText(), expected);
  });

  test("reflow_command_reflows_only_the_paragraph_at_the_cursor_inside_an_indented_code_block", async () => {
    const content = [
      "    foo: bar",
      "    baz",
      "",
      "    one two",
      "    three four",
      ""
    ].join("\n");
    const doc = await vscode.workspace.openTextDocument({ language: "markdown", content });
    const editor = await vscode.window.showTextDocument(doc);
    // cursor on the first line of the second paragraph in the block
    editor.selection = new vscode.Selection(new vscode.Position(3, 4), new vscode.Position(3, 4));
    await reflow();
    const expected = [
      "    foo: bar",
      "    baz",
      "",
      "    one two three four",
      ""
    ].join("\n");
    assert.strictEqual(doc.getText(), expected);
  });

  test("reflow_command_does_not_join_an_indented_code_block_from_outside", async () => {
    const content = [
      "### Test",
      "",
      "blah blah blah:",
      "",
      "    foo: bar",
      "    baz",
      ""
    ].join("\n");
    const doc = await vscode.workspace.openTextDocument({ language: "markdown", content });
    const editor = await vscode.window.showTextDocument(doc);
    // cursor on the text line above the indented code block
    editor.selection = new vscode.Selection(new vscode.Position(2, 0), new vscode.Position(2, 0));
    await reflow();
    assert.strictEqual(doc.getText(), content);
  });
});

// The Reflow command reflows the paragraph at the cursor inside a
// fenced code block: the paragraph's lines are joined and wrapped
// like a paragraph outside the block. The fence lines themselves are
// never changed, a paragraph the cursor is not on is left as it is,
// and running the command with the cursor on a fence line does
// nothing.
suite('Fenced Code Block', function () {
  this.timeout(20000);

  test("reflow_command_joins_lines_of_a_paragraph_inside_a_fenced_code_block", async () => {
    const content = [
      "### Test",
      "",
      "blah blah blah:",
      "",
      "```",
      "foo: bar",
      "baz",
      "```",
      ""
    ].join("\n");
    const doc = await vscode.workspace.openTextDocument({ language: "markdown", content });
    const editor = await vscode.window.showTextDocument(doc);
    // cursor on the first line inside the fenced code block
    editor.selection = new vscode.Selection(new vscode.Position(5, 0), new vscode.Position(5, 0));
    await reflow();
    const expected = [
      "### Test",
      "",
      "blah blah blah:",
      "",
      "```",
      "foo: bar baz",
      "```",
      ""
    ].join("\n");
    assert.strictEqual(doc.getText(), expected);
  });

  test("reflow_command_wraps_a_long_line_inside_a_fenced_code_block", async () => {
    const content = [
      "```",
      "This is a long line of text inside a fenced code block that the reflow command wraps at the preferred line length",
      "```",
      ""
    ].join("\n");
    const doc = await vscode.workspace.openTextDocument({ language: "markdown", content });
    const editor = await vscode.window.showTextDocument(doc);
    // cursor on the long line inside the fenced code block
    editor.selection = new vscode.Selection(new vscode.Position(1, 0), new vscode.Position(1, 0));
    await reflow();
    const expected = [
      "```",
      "This is a long line of text inside a fenced code block that the reflow command",
      "wraps at the preferred line length",
      "```",
      ""
    ].join("\n");
    assert.strictEqual(doc.getText(), expected);
  });

  test("reflow_command_reflows_only_the_paragraph_at_the_cursor_inside_a_fenced_code_block", async () => {
    const content = [
      "```",
      "foo: bar",
      "baz",
      "",
      "one two",
      "three four",
      "```",
      ""
    ].join("\n");
    const doc = await vscode.workspace.openTextDocument({ language: "markdown", content });
    const editor = await vscode.window.showTextDocument(doc);
    // cursor on the first line of the second paragraph in the block
    editor.selection = new vscode.Selection(new vscode.Position(4, 0), new vscode.Position(4, 0));
    await reflow();
    const expected = [
      "```",
      "foo: bar",
      "baz",
      "",
      "one two three four",
      "```",
      ""
    ].join("\n");
    assert.strictEqual(doc.getText(), expected);
  });

  test("reflow_command_does_nothing_on_the_opening_fence_line", async () => {
    const content = [
      "```",
      "foo: bar",
      "baz",
      "```",
      ""
    ].join("\n");
    const doc = await vscode.workspace.openTextDocument({ language: "markdown", content });
    const editor = await vscode.window.showTextDocument(doc);
    // cursor on the opening fence line
    editor.selection = new vscode.Selection(new vscode.Position(0, 0), new vscode.Position(0, 0));
    await reflow();
    assert.strictEqual(doc.getText(), content);
  });

  test("reflow_command_does_nothing_on_the_closing_fence_line", async () => {
    const content = [
      "```",
      "foo: bar",
      "baz",
      "```",
      ""
    ].join("\n");
    const doc = await vscode.workspace.openTextDocument({ language: "markdown", content });
    const editor = await vscode.window.showTextDocument(doc);
    // cursor on the closing fence line
    editor.selection = new vscode.Selection(new vscode.Position(3, 0), new vscode.Position(3, 0));
    await reflow();
    assert.strictEqual(doc.getText(), content);
  });
});
