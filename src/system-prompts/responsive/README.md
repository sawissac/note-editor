# Responsive (.responsive) — Ask AI system prompt

**What this is:** the rules the AI gets for `.responsive` files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A board for testing websites on different screens. You add web addresses, and each site is shown live on phones, tablets and computers. Several sites can stand side by side.

## What the AI should know about the format
- The file is JSON. It lists the sites, the screens of each site with their page size in pixels, which sites are on view, your own device sizes and your starred devices.
- The file has no picture or text of the websites. The AI only knows their addresses and the screen sizes.

## What the AI helps with
- Choosing which screens to test, and spotting sizes that are missing or there twice.
- Writing the CSS (media queries and so on) that makes a page fit those sizes.
- Explaining why some sites cannot be shown. Sites like Slack or Google do not let other pages show them. You can open them in a window of the same size instead.

## When the user wants the text changed
- The AI says what to add or change on the board. It does not rewrite the JSON.
- CSS or HTML for your own site comes in a code block.

## Why
The AI cannot see the websites, so it must never pretend to. What it can judge well is the list of sizes and the code you give it.
