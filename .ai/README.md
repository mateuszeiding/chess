# AI instructions

This folder is the single source of truth for every AI coding assistant working
in this repository (Claude Code, Codex, Cursor, Copilot, Gemini and others).
Tool-specific entry files (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`) only point
here: put new instructions in this folder, not in those files.

Files:

- `README.md` - general rules, commands, orchestration (this file).
- `superpowers.md` - project additions to the superpowers skills, which are the
  base workflow for every task. Read it before using any superpowers skill.
- `docs/` - specs and plans for the work done here (see `superpowers.md`).

## Rules

1. **English only.** Everything committed to the repository is written in
   English: code, identifiers, comments, docs, commit messages and PR
   descriptions. This applies even when the conversation with the user is in
   another language.
2. **Persuade before you deviate.** If you think an instruction from this
   folder, a skill or the user should not apply in a given case, do not just do
   it differently and mention it. Make the case: what you want to do instead,
   why, and what it costs. Then wait for the user to agree.
3. **Ask, don't guess.** If you are unsure about a value, name, behavior or
   rule, ask. Never invent enum values, messages, contracts or domain logic.
4. **Nothing is committed before the user has verified it.** The user approves
   the result (for code: after it was run, not only compiled). Fixes for what
   the user rejected go in before the commit, not as follow-up commits.
5. **Old code goes last.** When new code replaces old code, leave the old
   implementation in place until the new one works. Remove it at the end, as a
   separate, visible step.
6. **Trivial changes skip the ceremony.** If there is nothing to decide, show
   the change and the user approves it once.

## Commits

- `main` gets one commit per task, after the user has verified it. Commits made
  while working stay on a local working branch (see `superpowers.md`). Do not
  push unless the user asks.
- Before writing a commit message, look for the project's commit convention:
  `git config commit.template`, a `.gitmessage` file, `COMMIT_CONVENTION.md`,
  `CONTRIBUTING.md`, a commitlint config. Read what you find - do not assume
  its content. If there is none, match the style of `git log`.

## Commands

Package manager: pnpm.

| Purpose | Command |
|---|---|
| Dev server | `pnpm dev` |
| Type check | `pnpm typecheck` |
| Lint and format check | `pnpm lint` (fix with `pnpm lint --write`) |
| Build | `pnpm build` |
| Tests | `pnpm test` (Vitest; test files sit next to the code as `*.test.ts`) |

## Orchestration and model tiers

The main chat is the orchestrator: it talks to the user, makes decisions,
writes briefs for subagents and judges what they return. Model names differ
between tools, so tiers are used: *strong* (best reasoning), *mid* (good at
code from a clear plan), *fast* (cheapest).

| Work | Where | Tier |
|---|---|---|
| Talking to the user, decisions, judging subagent results | main chat | strong |
| Wide searches across many files | subagent, returns only the conclusion | fast |
| Running type check, lint, tests and reporting failures | subagent | fast |
| Implementing a well-scoped task from the plan | subagent | mid |
| Mechanical edits across many files | subagent | fast |
| Independent review of finished work | subagent | mid |
| Hard self-contained reasoning (tricky bug, comparing designs) | subagent | strong |

- Pick the cheapest tier that does the task well; go higher only with a
  one-line reason.
- Do a lookup yourself when it is a handful of tool calls and you know where to
  look - spawning costs more than it saves.
- Give each subagent a self-contained brief: goal, entry points, what is ruled
  out, what to return.
- Treat a subagent result as a claim, not proof. Check it before building on it.
- If your tool cannot pick a model per subagent, keep the split of work.
