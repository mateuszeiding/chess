# Superpowers: project additions

The superpowers skills are the base workflow for every task in this repository.
This file only adds to them, per skill. Where an addition changes a skill's
default, the default named here is replaced; everything else in the skill
stays as it is. If superpowers is not available in your tool, follow the skill
names below as plain steps.

The split of roles: the user brings abstract and critical thinking (design,
abstractions, contracts); the AI brings technical knowledge and writes the
code. Design is decided together, implementation is the AI's job.

## Documents

- Specs go to `.ai/docs/specs/YYYY-MM-DD-<topic>-design.md`, plans to
  `.ai/docs/plans/YYYY-MM-DD-<topic>.md` (instead of `docs/superpowers/`).
- Every change that lands in the repository has a spec or a plan. For a small
  change, the short design from brainstorming is enough.
- Record decisions, not the discussion. Link to code instead of copying it.

## superpowers:brainstorming

- Never settle an abstraction silently. When there is more than one sensible
  design (class hierarchy, pattern, where a responsibility lives), show the
  options with their trade-offs and let the user choose.
- **Inventory** - before proposing approaches, find what already exists and
  present it as:
  - *Reusing:* path - what for
  - *Extending:* existing piece + how (new parameter, new implementation of an
    existing interface, extension point)
  - *New:* what + why nothing existing fits
- **Contract as code** - after the design doc is approved and before
  `superpowers:writing-plans`, write the contract into the code: interfaces,
  types, enums, constants. Invariants and business rules go in doc comments
  above the relevant code. Update every implementation and call site (stub
  values are fine) so the type check passes. Present the contract for
  approval; this is the main design review. The plan builds on the approved
  contract.

## superpowers:writing-plans

- Mark which tasks are independent of each other.
- When a task replaces existing code, the old code stays until the new code
  works; its removal is its own task at the end of the plan.

## superpowers:test-driven-development

- Write tests from the approved contract, not from the planned implementation.
- First fix existing tests broken by the contract change.
- Focus on good ROI: invariants, boundaries and edge cases, core rules (happy
  path and key failure paths). Do not test trivial getters, setters or
  boilerplate.
- If a test fails, fix the implementation. Change the test only if it
  contradicts the contract.

## superpowers:executing-plans, superpowers:subagent-driven-development

- Commits made during execution stay on a local working branch. `main` gets
  one commit for the task, only after the user has verified the result (see
  `superpowers:finishing-a-development-branch`).
- For a small plan, prefer inline execution; subagent-driven pays off when
  there are several independent tasks.

## superpowers:verification-before-completion

Before presenting a result as done: type check, lint, tests (see the commands
in `README.md`), and run the app and check the change in the browser.

## superpowers:requesting-code-review

Before the review, clean up everything touched in the task: old code that was
replaced, unused imports, dead code, scaffolding, code smells (duplication,
poor naming, needless complexity). No new type check or lint warnings.

## superpowers:finishing-a-development-branch

After the user has verified the result: squash-merge the working branch into
`main` as one commit following the commit convention, then delete the branch.
Do not push unless the user asks.
