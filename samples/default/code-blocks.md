# Code blocks

Put the cursor inside a block and run Reflow: the paragraph at
the cursor joins and wraps, keeping the block's fences or
indentation. Put the cursor out here instead: both blocks are
left exactly as they are. Format Document leaves both blocks
alone either way.

```text
This is a paragraph inside
a fenced code block whose
lines reflow joins and wraps
at the preferred line length.
This line is deliberately made much longer than eighty characters so reflow has to wrap it into several shorter lines when it runs inside the block.
```

    This is a paragraph inside
    an indented code block whose
    lines reflow joins the same
    way, keeping the indentation.
    This line is deliberately made much longer than eighty characters so reflow has to wrap it into several shorter lines when it runs inside the block.
