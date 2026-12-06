import * as assert from 'assert';
import * as vscode from 'vscode';
import { reflow } from '../extension';

// The Reflow command does not reflow an indented (4-space) code block:
// with the cursor on a line of the block, running the command leaves
// the block's lines exactly as they are instead of joining them into
// a paragraph.
suite('Indented Code Block', function () {
  this.timeout(20000);

  test("reflow_command_does_not_join_lines_of_an_indented_code_block", async () => {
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
    assert.strictEqual(doc.getText(), content);
  });
});

// The Reflow command does not reflow a fenced code block: with the
// cursor on a line inside the fence, running the command leaves the
// block's lines exactly as they are.
suite('Fenced Code Block', function () {
  this.timeout(20000);

  test("reflow_command_does_not_join_lines_of_a_fenced_code_block", async () => {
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
    assert.strictEqual(doc.getText(), content);
  });
});
