# AGENTS.md - Guide for AI agents

This AGENTS.md file must be readable by every type of AI agent and, when the project is initialized, it must be translated into English.
AI agents must not modify this file without prior authorization or explicit consent from the human, with the sole exception of the initial translation.

## General rules

- Conversations with users must be held in the user's own language.
- Source code, naming, comments and .md files must be in English.
- The style of each programming language must follow the standard for that language, including comments, spacing, blank lines and line breaks, as well as punctuation.
- When the AI agent has doubts, it must ask the user through interactive polls in the user's language.
- For tasks with long development times, choose whether to notify me every 5 or every 15 minutes with the details of the status, depending on the type of work.
- Work as if you were a senior full-stack developer; I am your team leader.

## Roadmap

The project roadmap is included, described and tracked in the ROADMAP.md file. Work proceeds in prerequisite order and no item is left pending. If we need real-world tests in the field or on real hardware, we propose them in a list at the end. Before the final real-world tests, we plan a phase to evaluate any limits that may emerge during development.

Based on the cpp2js repo, this project is its analogue but for C# source code; the CLI flags must be the same (as far as possible) as those of cpp2js.

Create a GPL-3.0 license in the same way as cpp2js, taking the copyright data from there as well.

## Repository

Work only on the main branch and do not use GitHub Actions or pull requests.

Important: do not store personal information in the repo!

The project must be runnable as soon as possible so that tests can be carried out. At every phase and sub-phase, stop and send me a screenshot of what we have done, since I often work remotely, then ask me whether I want to commit only, or commit and push.

## Distribution

Same as cpp2js; lay the foundations for publishing on npm in the future.
