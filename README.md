Reflow Markdown
===============

Reflow Markdown is a Visual Studio Code Extension originally forked from the [Reflow paragraph](https://marketplace.visualstudio.com/items?itemName=TroelsDamgaard.reflow-paragraph)
extension by [Troels Damgaard](https://github.com/dontrolle/vscode-reflow-lines).
Instead of targeting any line of text, however it focuses on Markdown files
only and the specific formatting constructs unique to it such as paragraphs,
headings, block quotes, lists, and code blocks.

Format the current heading, paragraph, list, or blockquote to have lines no
longer than your preferred line length, using the `alt+q` shortcut or your own
user-specific keyboard-binding.

Alternatively, you can use the extension as a formatter for Markdown files.
This lets you reflow the entire document or a selected range using the built-in
`Format Document` command.

HTML in a Markdown file is never reflowed. An HTML block -- a
comment, or a block-level element together with everything between
its opening and closing tags -- is left exactly as it is. A tag
embedded in a Markdown paragraph may move as the paragraph wraps,
but the tag itself is never split or changed.

When installed, this extension sets itself as the default Markdown formatter unless you
already have one configured.

This extension defaults to reflowing lines to be no more than 80 characters
long. The preferred line length may be overridden using the config value of
`reflowMarkdown.preferredLineLength`.

Setup
-----

To automatically reformat Markdown files on save, add the following to your user or
workspace settings:

```json
"[markdown]": {
    "editor.defaultFormatter": "marvhen.reflow-markdown",
    "editor.formatOnSave": true
}
```

To manually trigger formatting, set `formatOnSave` to `false` and use the
`Format Document` command from the Command Palette (default shortcut: `shift+alt+f`).

Extension Settings
------------------

This extension contributes the following settings:

- `reflowMarkdown.preferredLineLength`: Set the preferred line length for
  reflowing paragraph (default: `80`).

- `reflowMarkdown.doubleSpaceBetweenSentences`: Insert two spaces instead of
  one between each sentence (default `false`).

- `reflowMarkdown.doubleSpaceBetweenSentencesAbbreviationsToIgnore`:
  Abbreviations that do not end a sentence (Mr., Mrs., Ms., Dr., Prof., St.,
  Sr., Jr., Hon., Rev., Gov., Sen., Rep., etc., e.g., i.e., vs., a.m., p.m.,
  U.S., U.K., and the month abbreviations).  A word in the list is followed by
  one space instead of two.  Editing the list replaces the built-in list.
  Only applies when `reflowMarkdown.doubleSpaceBetweenSentences` is enabled.

- `reflowMarkdown.resizeHeaderDashLines`: Modifies the length of the ---'s or
  ==='s under H1s and H2s to be the same length as the header text.  If the
  header text spans multiple lines, the dashes are set to be the length of the
  longest line.

- `reflowMarkdown.wrapLongLinks`: Specifies how links will be wrapped when they
  cause a line to extend beyond the preferred length.

- `reflowMarkdown.neverReflowFirstParagraph`: Never reflow the first paragraph of a
  document (default `false`).

All of these settings are resource-scoped. In a multi-root workspace they
can also be set for an individual folder, and the folder's values then
apply to the files in that folder, overriding the workspace and user
settings.

Keyboard Shortcuts
------------------

- Invoke a reflow using `alt+q` (default).
