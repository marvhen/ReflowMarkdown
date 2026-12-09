# HTML

Reflow never changes HTML. An HTML block -- a comment, or
a block-level element like a div together with everything
between its opening and closing tags -- is left exactly as it is, however the text inside it is laid out.

<div>
The text between these tags is not reflowed either. It
stays on the lines it was written on, even when those
lines are nowhere near the preferred line length that
the Markdown around the block wraps to.
</div>

<!--
This is a long HTML comment of the kind from issue 18.
Its text is not reflowed, and the closing delimiter on
its own line below is never replaced by a line of
dashes.
-->

<img
  src="example.png"
  alt="An image tag split across lines">

<hr>

A tag embedded in a Markdown paragraph, like
<span class="sample">this one</span>, may move as the
paragraph wraps, but the tag itself is never split or
changed, and neither is the paragraph after the rule.
