## MODIFIED Requirements

### Requirement: Channel triggers map commands to appropriate channels

The config SHALL define `[shell_integration.channel_triggers]` with at least the triggers listed in the scenario "Required triggers present". It SHALL NOT map `z`: zoxide is initialized with `--cmd cd`, so no `z` command exists.

#### Scenario: git checkout triggers git-branch channel

- **WHEN** the user types `git checkout ` and presses Ctrl+T
- **THEN** tv launches with the `git-branch` channel

#### Scenario: bun run triggers npm-scripts channel

- **WHEN** the user types `bun run ` and presses Ctrl+T
- **THEN** tv launches with the `npm-scripts` channel

#### Scenario: Unknown command falls back to files

- **WHEN** the user types an unrecognized command and presses Ctrl+T
- **THEN** tv launches with the default `files` channel

#### Scenario: No trigger for a command that does not exist

- **WHEN** reading `[shell_integration.channel_triggers]`
- **THEN** no channel lists `z` as a trigger

#### Scenario: Required triggers present

- **WHEN** reading `[shell_integration.channel_triggers]`
- **THEN** it maps at least these commands to these channels:

| Channel           | Trigger commands                                               |
| ----------------- | -------------------------------------------------------------- |
| git-branch        | git checkout, git switch, git merge, git rebase                |
| git-log           | git show, git revert, git cherry-pick                          |
| git-diff          | git add, git restore                                           |
| git-stash         | git stash apply, git stash pop, git stash drop                 |
| docker-images     | docker run, docker rmi                                         |
| docker-containers | docker stop, docker start, docker rm, docker logs, docker exec |
| ssh-hosts         | ssh, scp                                                       |
| tmux-sessions     | tmux attach, tmux switch                                       |
| dirs              | cd, ls, rmdir                                                  |
| npm-scripts       | bun run                                                        |
| brew-packages     | brew uninstall, brew info                                      |
