import * as assert from 'assert';
import * as vscode from 'vscode';
import {
  getFrontMatterRange,
  paragraphHasMdxImport
} from "../testable";

suite('Front Matter', () => {

  test("getFrontMatterRange_returns_undefined_if_no_frontmatter", async () => {
      const content = `# My First Post

This is a simple Markdown file with no YAML frontmatter at the top.
      `;
      const doc = await vscode.workspace.openTextDocument({ content, language: 'markdown' });
      await vscode.window.showTextDocument(doc);
      const frontMatterRange = getFrontMatterRange(doc);
      assert.strictEqual(frontMatterRange, undefined);
  });

  test("getFrontMatterRange_returns_the_expected_start_and_end_of_yaml_frontmatter", async () => {
      const content = `---
title: "My First Post"
date: 2025-11-14
tags:
  - notes
  - markdown
draft: false
---

# My First Post

This is a simple Markdown file with YAML frontmatter at the top.
      `;
      const doc = await vscode.workspace.openTextDocument({ content, language: 'markdown' });
      await vscode.window.showTextDocument(doc);
      const frontMatterRange = getFrontMatterRange(doc);
      assert.ok(frontMatterRange);
      if (frontMatterRange) {
        assert.strictEqual(frontMatterRange.start.line, 0);
        assert.strictEqual(frontMatterRange.end.line, 7);
      }
  });

  test("getFrontMatterRange_returns_the_expected_start_and_end_of_toml_frontmatter", async () => {
      const content = `+++
title = "My First TOML Post"
date = 2025-11-14T12:00:00Z
tags = ["markdown", "toml", "example"]
draft = false
+++

# My First Post

This is a simple Markdown file with TOML frontmatter at the top.
      `;
      const doc = await vscode.workspace.openTextDocument({ content, language: 'markdown' });
      await vscode.window.showTextDocument(doc);
      const frontMatterRange = getFrontMatterRange(doc);
      assert.ok(frontMatterRange);
      if (frontMatterRange) {
        assert.strictEqual(frontMatterRange.start.line, 0);
        assert.strictEqual(frontMatterRange.end.line, 5);
      }
  });

  test("getFrontMatterRange_returns_the_expected_start_and_end_of_unterminated_yaml_frontmatter", async () => {
      const content = `---
title: "My First Post"
date: 2025-11-14
tags:
  - notes
  - markdown
draft: false

# My First Post

This is a simple Markdown file with unterminated YAML frontmatter at the top.
      `;
      const doc = await vscode.workspace.openTextDocument({ content, language: 'markdown' });
      await vscode.window.showTextDocument(doc);
      const frontMatterRange = getFrontMatterRange(doc);
      assert.ok(frontMatterRange);
      if (frontMatterRange) {
        assert.strictEqual(frontMatterRange.start.line, 0);
        assert.strictEqual(frontMatterRange.end.line, 11);
      }
  });

  test("getFrontMatterRange_returns_the_expected_start_and_end_of_unterminated_toml_frontmatter", async () => {
      const content = `+++
title = "My First TOML Post"
date = 2025-11-14T12:00:00Z
tags = ["markdown", "toml", "example"]
draft = false

# My First Post

This is a simple Markdown file with unterminated TOML frontmatter at the top.
      `;
      const doc = await vscode.workspace.openTextDocument({ content, language: 'markdown' });
      await vscode.window.showTextDocument(doc);
      const frontMatterRange = getFrontMatterRange(doc);
      assert.ok(frontMatterRange);
      if (frontMatterRange) {
        assert.strictEqual(frontMatterRange.start.line, 0);
        assert.strictEqual(frontMatterRange.end.line, 9);
      }
  });

  test("paragraphHasMdxImport_detects_mdx_imports", async () => {
      const content = `import Something from "somewhere";
# My First Post

This is a simple Markdown file with unterminated TOML frontmatter at the top.
      `;

      const doc = await vscode.workspace.openTextDocument({ content, language: 'markdown' });
      await vscode.window.showTextDocument(doc);
      assert.strictEqual(paragraphHasMdxImport(doc, 0, 0), true);
      assert.strictEqual(paragraphHasMdxImport(doc, 1, 3), false);
  });

});
