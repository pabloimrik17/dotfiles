#!/bin/bash
# Stands in for `npx -y skills` in tests. The global skills list
# lives in $SKILLS_STATE; installed names listed in $FAIL_ADDS fail to install,
# upstream names listed in $MISSING_UPSTREAM are not in their source, names
# listed in $FAIL_REMOVES fail to be removed, and list calls from number
# $FAIL_LISTS_FROM on fail. Removing a name in $QUIET_FAIL_REMOVES leaves its
# folder, and one in $LINK_FAIL_REMOVES its Claude Code link; both exit 0.
# Like skills.sh, a skill gets one folder under ~/.agents/skills and a Claude
# Code link under ~/.claude/skills when Claude Code is among its agents.
# `update` links the names in $SKILLS_LEAK whatever their agents, then exits
# with status ${FAIL_UPDATE:-0}.
# As in skills.sh, only the lock file has a skill's upstream path; `list` does not.
# $STUB_JQ is for tests that hide jq from the script.
printf '%s\n' "$*" >>"$NPX_LOG"
[ "$1" = "-y" ] && shift
[ "$1" = "skills" ] && shift
command="$1"
shift

lock="$HOME/.agents/.skill-lock.json"
[ -z "$XDG_STATE_HOME" ] || lock="$XDG_STATE_HOME/skills/.skill-lock.json"

update_file() {
    local file="$1"
    shift
    "${STUB_JQ:-jq}" "$@" "$file" >"$file.next" && mv "$file.next" "$file"
}

update() {
    update_file "$SKILLS_STATE" "$@"
}

update_lock() {
    mkdir -p "$(dirname "$lock")"
    [ -s "$lock" ] || echo '{"version":3,"skills":{}}' >"$lock"
    update_file "$lock" "$@"
}

case "$command" in
    list)
        echo x >>"$SKILLS_STATE.lists"
        if [ -n "$FAIL_LISTS_FROM" ] && [ "$(wc -l <"$SKILLS_STATE.lists")" -ge "$FAIL_LISTS_FROM" ]; then
            exit 1
        fi
        cat "$SKILLS_STATE"
        ;;
    add)
        repo="$1"
        shift
        name=""
        installed=""
        agents='["Claude Code","OpenCode","Junie"]'
        while [ $# -gt 0 ]; do
            case "$1" in
                --skill) name="$2"; shift 2 ;;
                --rename) installed="$2"; shift 2 ;;
                --agent)
                    shift
                    case " $* " in
                        *" claude-code "*) ;;
                        *) agents='["OpenCode","Junie"]' ;;
                    esac
                    break
                    ;;
                *) shift ;;
            esac
        done
        installed="${installed:-$name}"
        case " $MISSING_UPSTREAM " in
            *" $name "*)
                echo "[SKILLS_NO_MATCHING_SKILLS] No matching skills found for: $name"
                exit 1
                ;;
        esac
        case " $FAIL_ADDS " in
            *" $installed "*)
                echo "[SKILLS_GIT_CLONE_FAILED] Failed to clone $repo"
                exit 1
                ;;
        esac
        update --arg n "$installed" --arg o "$name" --arg s "$repo" --argjson a "$agents" \
            '[.[] | select(.name != $n)] + [{name: $n, source: $s, renamedFrom: (if $n == $o then null else $o end), agents: $a}]'
        skill_path="skills/$name/SKILL.md"
        [ "$repo $name" != "coderabbitai/skills code-review" ] || skill_path="packaging/mcp/$skill_path"
        update_lock --arg n "$installed" --arg s "$repo" --arg p "$skill_path" \
            '.skills[$n] = {source: $s, skillPath: $p}'
        mkdir -p "$HOME/.agents/skills/$installed"
        if echo "$agents" | grep -q 'Claude Code'; then
            ln -sfn "$HOME/.agents/skills/$installed" "$HOME/.claude/skills/$installed"
        fi
        ;;
    remove)
        # As skills.sh 1.13.1: a removal that fails still exits 0.
        case " $QUIET_FAIL_REMOVES " in
            *" $1 "*)
                rm -f "$HOME/.claude/skills/$1"
                echo "Failed to remove 1 skill"
                echo "  ✗ $1: EACCES: permission denied, rmdir '$HOME/.agents/skills/$1'"
                exit 0
                ;;
        esac
        case " $LINK_FAIL_REMOVES " in
            *" $1 "*)
                update --arg n "$1" '[.[] | select(.name != $n)]'
                update_lock --arg n "$1" 'del(.skills[$n])'
                rm -rf "$HOME/.agents/skills/$1"
                echo "Could not remove skill from Claude Code: EACCES: permission denied, unlink '$HOME/.claude/skills/$1'"
                echo "Removed 1 skill"
                exit 0
                ;;
        esac
        case " $FAIL_REMOVES " in
            *" $1 "*)
                echo "[SKILLS_NO_MATCHING_SKILLS] No matching skills found for: $1"
                exit 1
                ;;
        esac
        update --arg n "$1" '[.[] | select(.name != $n)]'
        update_lock --arg n "$1" 'del(.skills[$n])'
        rm -rf "$HOME/.agents/skills/$1" "$HOME/.claude/skills/$1"
        ;;
    update)
        mkdir -p "$HOME/.claude/skills"
        for name in $SKILLS_LEAK; do
            mkdir -p "$HOME/.agents/skills/$name"
            ln -sfn "../../.agents/skills/$name" "$HOME/.claude/skills/$name"
        done
        exit "${FAIL_UPDATE:-0}"
        ;;
esac
