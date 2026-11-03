# Challenge Tracker

The app and its project-specific plans live in `challenge-app/`. The [README](README.md) covers the current 75 Hard and 75 Soft implementation, backup migration, and the planned XP and levels work. [PR #5](https://github.com/ExcaliburGroupLead/Experiments-/pull/5) records the scope and design decisions for the React rebuild.

## Working across machines

- Run `git status` and `git fetch origin` before starting. For new work, create a named branch from the latest default branch with `git switch -c <branch> origin/HEAD`. If the default branch has changed, refresh the reference first with `git remote set-head origin -a`.
- To continue on another machine, fetch and switch to the same branch. Use `git switch --track origin/<branch>` on the first checkout, or `git switch <branch>` followed by `git pull --ff-only` if the branch already exists locally.
- Keep related plan updates with the code. Commit on the working branch and push before every handoff. Use `git push -u origin HEAD` for the first push and `git push` for later commits.
- Open or update a pull request against the repository's default branch. Leave it open for review and merge from either machine unless the user asks to merge it.
- Before handing off, verify that `git rev-parse HEAD` matches the SHA returned by `git ls-remote origin refs/heads/<branch>`. Share the branch name, PR link, and any unpushed changes.
