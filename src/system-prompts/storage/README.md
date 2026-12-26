# Cloud storage (.storage) — Ask AI system prompt

**What this is:** the rules the AI gets for cloud storage files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A `.storage` file connects the workspace to the user's own Supabase project. Files only move when the user presses Upload, Download or Sync.

## What the AI should know about the format
- JSON settings: the project address, its publishable key, and whether secret files are uploaded too.
- The username and password are not in the file.

## What the AI helps with
- The setup steps: the SQL script, turning off "Confirm email", and pasting the project's `.env` text or its URL and key.
- The difference between Upload, Download and Sync, what "Delete all files in the cloud" removes, what happens to a file changed in two places, and which files are left out.

## What the AI must not do
- Ask for or repeat a password or a secret key.

## Why
The publishable key is safe to keep in a file. A password or a secret key is not: it would end up in chats and backups.
