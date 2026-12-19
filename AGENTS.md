# SpiritSpender

Overview, simulation mode and tests: [README.md](README.md).

## Pull requests
Every PR needs exactly one of these labels. The release drafter uses it to sort the PR into the release notes and
to determine the next version (see [.github/release-drafter.yml](.github/release-drafter.yml)). Without a label the
PR ends up uncategorized. Set it when creating the PR: `gh pr create --label <label>`.

| Label | Use for | Version |
| --- | --- | --- |
| `breaking` | the update needs manual steps on the machine or breaks the API | major |
| `feature`, `enhancement` | new or improved function | minor |
| `bug` | bug fix | patch |
| `refactoring` | cleanup without a change in behavior | patch |
| `docs` | documentation only | patch |
| `dependencies` | package and framework updates | patch |
