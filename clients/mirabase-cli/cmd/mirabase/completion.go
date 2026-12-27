package main

import (
	"errors"
	"fmt"
	"io"
	"slices"
	"strings"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/connect"
)

// command is a top-level command as the completion scripts offer it: its name, the line they show for it, and what
// its arguments complete to (subcommands, the host names connect takes, or directories for the commands that take one).
type command struct {
	name, about string
	sub         []string
	dirs        bool
}

// commands lists every top-level command of the usage text; a test checks that the two stay the same. The about lines
// go into the scripts inside single quotes, and zsh splits its entries at ':', so they hold neither.
var commands = []command{
	{name: "ls", about: "list a directory of main"},
	{name: "cat", about: "write a file of main to standard output"},
	{name: "pull", about: "download main into a directory", dirs: true},
	{name: "connect", about: "add the MCP endpoint to an agent host", sub: connect.Hosts},
	{name: "web", about: "start the console in the browser"},
	{name: "mount", about: "mount a Space with FUSE", dirs: true},
	{name: "sync", about: "pull, watch and push a directory, without FUSE", dirs: true},
	{name: "unmount", about: "unmount a directory mounted with mount", dirs: true},
	{name: "drain", about: "wait until every local write is uploaded", dirs: true},
	{name: "branch", about: "create, inspect, merge or abandon branches", sub: []string{"create", "list", "get", "rename", "extend", "diff", "checkpoint", "checkpoints", "rollback", "merge", "abandon"}},
	{name: "git", about: "save and restore a Git working tree", sub: []string{"save", "restore", "worktree"}},
	{name: "space", about: "list, create, rename and delete Spaces, and set who can use them", sub: []string{"list", "create", "rename", "delete", "access"}},
	{name: "key", about: "list, narrow and revoke access keys", sub: []string{"list", "narrow", "revoke"}},
	{name: "team", about: "give a team member an access key for a set of Spaces", sub: []string{"add"}},
	{name: "completion", about: "print a shell completion script", sub: []string{"bash", "zsh", "fish"}},
	{name: "version", about: "print the version"},
	{name: "help", about: "print the usage"},
}

// checkSubcommand reports a subcommand that the commands table does not list for the command name, followed by the
// command's usage. It needs no Space, key or server, so a typo is named before anything else is asked for.
func checkSubcommand(name, sub, usage string) error {
	for _, c := range commands {
		if c.name == name && slices.Contains(c.sub, sub) {
			return nil
		}
	}
	return usageError{fmt.Errorf("unknown %s subcommand %q\n\n%s", name, sub, usage)}
}

const completionUsage = "usage: mirabase completion bash|zsh|fish"

// cmdCompletion writes the completion script of one shell. The scripts are static: they complete the commands, their
// subcommands or host names and directory arguments, so they never run mirabase while a line is being completed.
// That is also why
// Homebrew installs them as files (.goreleaser.yaml) instead of running the binary, which is not notarized yet and
// would still be quarantined at that point of the install.
func cmdCompletion(args []string, out io.Writer) (int, error) {
	if isHelp(args) {
		fmt.Fprintln(out, completionUsage)
		return 0, nil
	}
	if len(args) != 1 {
		return 2, usageError{errors.New(completionUsage)}
	}
	var script string
	switch args[0] {
	case "bash":
		script = bashCompletion()
	case "zsh":
		script = zshCompletion()
	case "fish":
		script = fishCompletion()
	default:
		return 2, usageError{fmt.Errorf("mirabase completion: unknown shell %q (bash, zsh or fish)", args[0])}
	}
	if _, err := io.WriteString(out, script); err != nil {
		return 1, err
	}
	return 0, nil
}

func commandNames(filter func(command) bool) []string {
	var out []string
	for _, c := range commands {
		if filter == nil || filter(c) {
			out = append(out, c.name)
		}
	}
	return out
}

func takesDirs(c command) bool { return c.dirs }

// bashCompletion works with the bash 3.2 that macOS ships: no mapfile, and `source <(...)` reads nothing there, so
// the hint uses eval.
func bashCompletion() string {
	var b strings.Builder
	b.WriteString("# bash completion for mirabase. Load it with: eval \"$(mirabase completion bash)\"\n")
	b.WriteString("_mirabase_reply() {\n  local line\n  COMPREPLY=()\n")
	b.WriteString("  while IFS= read -r line; do COMPREPLY+=(\"$line\"); done\n}\n\n")
	b.WriteString("_mirabase() {\n  local cur=${COMP_WORDS[COMP_CWORD]}\n")
	b.WriteString("  if [ \"$COMP_CWORD\" -eq 1 ]; then\n")
	fmt.Fprintf(&b, "    _mirabase_reply < <(compgen -W '%s' -- \"$cur\")\n", strings.Join(commandNames(nil), " "))
	b.WriteString("    return\n  fi\n")
	b.WriteString("  case ${COMP_WORDS[1]} in\n")
	for _, c := range commands {
		if len(c.sub) > 0 {
			fmt.Fprintf(&b, "    %s)\n      [ \"$COMP_CWORD\" -eq 2 ] && _mirabase_reply < <(compgen -W '%s' -- \"$cur\") ;;\n", c.name, strings.Join(c.sub, " "))
		}
	}
	fmt.Fprintf(&b, "    %s)\n", strings.Join(commandNames(takesDirs), "|"))
	// compopt (bash 4 and later) quotes the directory names it returns, as for any file name.
	b.WriteString("      type compopt >/dev/null 2>&1 && compopt -o filenames\n")
	b.WriteString("      _mirabase_reply < <(compgen -d -- \"$cur\") ;;\n")
	b.WriteString("  esac\n}\n\n")
	b.WriteString("complete -F _mirabase mirabase\n")
	return b.String()
}

func zshCompletion() string {
	var b strings.Builder
	// Loaded from fpath as _mirabase (Homebrew installs it so), or with: eval "$(mirabase completion zsh)" after
	// compinit.
	b.WriteString("#compdef mirabase\n\n_mirabase() {\n  local -a commands\n  commands=(\n")
	for _, c := range commands {
		fmt.Fprintf(&b, "    '%s:%s'\n", c.name, c.about)
	}
	b.WriteString("  )\n  if (( CURRENT == 2 )); then\n    _describe command commands\n    return\n  fi\n")
	b.WriteString("  case $words[2] in\n")
	for _, c := range commands {
		if len(c.sub) > 0 {
			fmt.Fprintf(&b, "    %s) (( CURRENT == 3 )) && compadd %s ;;\n", c.name, strings.Join(c.sub, " "))
		}
	}
	fmt.Fprintf(&b, "    %s) _files -/ ;;\n", strings.Join(commandNames(takesDirs), "|"))
	b.WriteString("  esac\n}\n\n")
	// Autoloaded from fpath, this file is the body of _mirabase, so it completes; evaluated, it registers itself.
	b.WriteString("if [ \"$funcstack[1]\" = \"_mirabase\" ]; then\n  _mirabase \"$@\"\nelse\n  compdef _mirabase mirabase\nfi\n")
	return b.String()
}

func fishCompletion() string {
	var b strings.Builder
	b.WriteString("# fish completion for mirabase. Load it with: mirabase completion fish | source\n")
	b.WriteString("complete -c mirabase -f\n")
	for _, c := range commands {
		fmt.Fprintf(&b, "complete -c mirabase -n __fish_use_subcommand -a %s -d '%s'\n", c.name, c.about)
	}
	for _, c := range commands {
		if len(c.sub) > 0 {
			subs := strings.Join(c.sub, " ")
			fmt.Fprintf(&b, "complete -c mirabase -n '__fish_seen_subcommand_from %s; and not __fish_seen_subcommand_from %s' -a '%s'\n", c.name, subs, subs)
		}
	}
	fmt.Fprintf(&b, "complete -c mirabase -n '__fish_seen_subcommand_from %s' -a '(__fish_complete_directories)'\n", strings.Join(commandNames(takesDirs), " "))
	return b.String()
}
