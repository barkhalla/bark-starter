---
title: Making it yours
date: 2026-12-15
author: you
summary: Where the look, the pages and the forms live, for when you want to change more than words.
---
- **The words and pictures** are in `content/`. Bark edits them.
- **The forms** are described in `content/bark.config.yml`: which collections there are and which fields each has. Admins can change them in Bark → Settings too.
- **The look** is `site/site.css`, and **the pages** are written by `build.mjs`, which reads `content/` and writes plain HTML to `dist/`. Replace it with any site generator that reads Markdown: Bark doesn't mind.
