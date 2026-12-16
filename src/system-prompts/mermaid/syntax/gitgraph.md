# Git graph — `gitGraph`
Use for: branching strategies, release flows, how commits, branches and merges relate.
Direction: `gitGraph LR:` (default) · `gitGraph TB:` · `gitGraph BT:` — the colon is required after a direction.

## Syntax
- Starts on branch `main`. Commands run in order, like typing git:
- `commit` · `commit id: "a1b2"` · `commit msg: "Fix login"` · `commit tag: "v1.0"` · `commit type: HIGHLIGHT` (`NORMAL`, `REVERSE`, `HIGHLIGHT`). Options combine: `commit id: "feat" tag: "v0.2"`.
- `branch develop` creates it and switches to it · `branch hotfix order: 1` sets lane order.
- `checkout main` (or `switch main`) moves to an existing branch.
- `merge develop` merges into the current branch; options `id:`, `tag:`, `type:`.
- `cherry-pick id: "feat"` copies a commit from another branch; for a merge commit add `parent: "<id>"`.
- Branch names: letters, digits, `-`, `_`, `/`, `.` (`feature/login`), or quoted `"feature login"`.

## Pitfalls
- Option values are quoted strings: `commit id: init` fails; `commit id: "init"`. Types stay bare and uppercase: `type: highlight` fails.
- `gitGraph LR` without `:` fails.
- `checkout dev` before `branch dev` throws; `branch dev` twice throws (use `checkout dev`).
- `merge` needs new commits: merging a branch with no new commits ("same head") throws, and `merge main` while on `main` throws.
- `cherry-pick` of a commit already on the current branch throws.
- A branch cannot be named a keyword: `branch commit` fails.

## Example
```mermaid
gitGraph
  commit id: "init"
  branch develop
  commit id: "api"
  branch feature/login
  commit id: "login-form"
  commit id: "login-tests"
  checkout develop
  merge feature/login
  checkout main
  merge develop tag: "v1.0"
  branch hotfix
  commit id: "fix-crash" type: HIGHLIGHT
  checkout main
  merge hotfix tag: "v1.0.1"
  checkout develop
  cherry-pick id: "fix-crash"
```
