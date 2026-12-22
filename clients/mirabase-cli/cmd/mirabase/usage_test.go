package main

import (
	"context"
	"errors"
	"io"
	"os"
	"strings"
	"testing"
)

// The sync and mount help say how <dir> maps to the Space and that main changes only on merge.
func TestWorkspaceUsageExplainsRootAndMerge(t *testing.T) {
	for name, usage := range map[string]string{"sync": syncUsage, "mount": mountUsage} {
		flat := strings.Join(strings.Fields(usage), " ")
		for _, want := range []string{
			"<dir> is the root (/) of the Space: <dir>/a/b.md is /a/b.md.",
			"Changes go to the branch; main changes only after mirabase branch merge.",
		} {
			if !strings.Contains(flat, want) {
				t.Errorf("%s usage lacks %q:\n%s", name, want, usage)
			}
		}
		for i, line := range strings.Split(usage, "\n") {
			if len(line) > 120 {
				t.Errorf("%s usage line %d is %d characters", name, i+1, len(line))
			}
		}
	}
}

// A command line that cannot be run as written exits with 2 in ls, mount, unmount, branch and git, as in cat;
// an environment error (no API key) still exits with 1. Every case fails before any request is sent.
func TestUsageErrorsExitWith2(t *testing.T) {
	t.Setenv("MIRABASE_SPACE", "")
	t.Setenv("MIRABASE_API_KEY", "test-key")
	t.Setenv("MIRABASE_API_URL", "")
	t.Setenv("MIRABASE_BRANCH", "")
	ctx := context.Background()
	for _, tc := range []struct {
		name string
		run  func() error
	}{
		{"ls two paths", func() error { return cmdLs(ctx, []string{"/a", "/b", "--space", "s"}) }},
		{"ls without space", func() error { return cmdLs(ctx, nil) }},
		{"mount without dir", func() error { return cmdMount(ctx, []string{"--space", "s"}) }},
		{"mount without space", func() error { return cmdMount(ctx, []string{"dir"}) }},
		{"unmount without dir", func() error { return cmdUnmount(nil) }},
		{"unmount two dirs", func() error { return cmdUnmount([]string{"a", "b"}) }},
		{"branch without subcommand", func() error { return cmdBranch(ctx, nil) }},
		{"branch unknown subcommand", func() error { return cmdBranch(ctx, []string{"bogus", "--space", "s"}) }},
		{"branch without space", func() error { return cmdBranch(ctx, []string{"list"}) }},
		{"branch get without branch", func() error { return cmdBranch(ctx, []string{"get", "--space", "s"}) }},
		{"branch rename without name", func() error { return cmdBranch(ctx, []string{"rename", "b", "--space", "s"}) }},
		{"branch extend without ttl-days", func() error { return cmdBranch(ctx, []string{"extend", "b", "--space", "s"}) }},
		{"branch merge without message", func() error { return cmdBranch(ctx, []string{"merge", "b", "--space", "s"}) }},
		{"git without subcommand", func() error { return cmdGit(ctx, nil) }},
		{"git without space", func() error { return cmdGit(ctx, []string{"restore", "c", "dir"}) }},
		{"git restore without dir", func() error { return cmdGit(ctx, []string{"restore", "c", "--space", "s"}) }},
		{"git worktree without ref", func() error { return cmdGit(ctx, []string{"worktree", "c", "dir", "--space", "s"}) }},
		{"git worktree without dir", func() error { return cmdGit(ctx, []string{"worktree", "c", "--ref", "r", "--space", "s"}) }},
		{"git unknown subcommand", func() error { return cmdGit(ctx, []string{"bogus", "--space", "s"}) }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.run()
			var usage usageError
			if !errors.As(err, &usage) {
				t.Fatalf("error is %v, not a usage error", err)
			}
			if code := exitCode(err, 0); code != 2 {
				t.Fatalf("exit code %d, want 2", code)
			}
		})
	}
	// Without an API key, a command line that cannot run is still a usage error: the key is read only after the
	// whole command line has been checked, and extra operands are refused instead of ignored.
	t.Setenv("MIRABASE_API_KEY", "")
	t.Setenv("MIRABASE_STATE_DIR", t.TempDir())
	for _, tc := range []struct {
		name string
		run  func() error
	}{
		{"git unknown subcommand without key", func() error { return cmdGit(ctx, []string{"bogus", "--space", "s"}) }},
		{"git save extra operand", func() error { return cmdGit(ctx, []string{"save", "extra", "--space", "s"}) }},
		{"git restore without dir, no key", func() error { return cmdGit(ctx, []string{"restore", "c", "--space", "s"}) }},
		{"git restore extra operand", func() error { return cmdGit(ctx, []string{"restore", "c", "dir", "x", "--space", "s"}) }},
		{"git worktree without ref, no key", func() error {
			return cmdGit(ctx, []string{"worktree", "c", "dir", "--space", "s"})
		}},
		{"branch get without branch, no key", func() error { return cmdBranch(ctx, []string{"get", "--space", "s"}) }},
		{"branch merge without message, no key", func() error {
			return cmdBranch(ctx, []string{"merge", "b", "--space", "s"})
		}},
		{"branch merge unknown on-conflict", func() error {
			return cmdBranch(ctx, []string{"merge", "b", "--message", "m", "--on-conflict", "bogus", "--space", "s"})
		}},
		{"branch extend without ttl-days, no key", func() error {
			return cmdBranch(ctx, []string{"extend", "b", "--space", "s"})
		}},
		{"branch list extra operand", func() error { return cmdBranch(ctx, []string{"list", "extra", "--space", "s"}) }},
		{"branch abandon extra operand", func() error {
			return cmdBranch(ctx, []string{"abandon", "b", "extra", "--space", "s"})
		}},
		{"drain two dirs", func() error { _, err := cmdDrain(ctx, []string{"a", "b"}); return err }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.run()
			var usage usageError
			if !errors.As(err, &usage) {
				t.Fatalf("error is %v, not a usage error", err)
			}
			if code := exitCode(err, 0); code != 2 {
				t.Fatalf("exit code %d, want 2", code)
			}
		})
	}
	err := cmdBranch(ctx, []string{"list", "--space", "s"})
	var usage usageError
	if err == nil || errors.As(err, &usage) {
		t.Fatalf("missing API key: %v", err)
	}
	if code := exitCode(err, 0); code != 1 {
		t.Fatalf("missing API key exits %d, want 1", code)
	}
}

// ls with two paths names the extra path instead of asking for a --space that was given.
func TestLsTwoPathsNamesTheExtraPath(t *testing.T) {
	t.Setenv("MIRABASE_SPACE", "")
	t.Setenv("MIRABASE_API_KEY", "")
	err := cmdLs(context.Background(), []string{"/a", "/b", "--space", "s"})
	if err == nil || !strings.Contains(err.Error(), `unexpected argument "/b"`) {
		t.Fatalf("error is %v, want one naming /b", err)
	}
	if strings.Contains(err.Error(), "is required") {
		t.Fatalf("error asks for --space although it was given: %v", err)
	}
}

// captureStdout returns what fn prints on stdout.
func captureStdout(t *testing.T, fn func()) string {
	t.Helper()
	read, write, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	stdout := os.Stdout
	os.Stdout = write
	t.Cleanup(func() { os.Stdout = stdout })
	captured := make(chan string, 1)
	go func() {
		raw, _ := io.ReadAll(read)
		captured <- string(raw)
	}()
	fn()
	os.Stdout = stdout
	write.Close()
	return <-captured
}

// unmount --help and -h print the usage and succeed instead of unmounting a directory named --help.
func TestUnmountHelp(t *testing.T) {
	for _, arg := range []string{"--help", "-h"} {
		var err error
		out := captureStdout(t, func() { err = cmdUnmount([]string{arg}) })
		if err != nil {
			t.Fatalf("unmount %s: %v", arg, err)
		}
		if !strings.Contains(out, "Usage: mirabase unmount <dir>") {
			t.Fatalf("unmount %s printed %q, want the usage", arg, out)
		}
	}
}

// <dir> is a path, as in "mount help", so "unmount help" tries to unmount ./help rather than print the usage.
func TestUnmountHelpWordIsADirectory(t *testing.T) {
	t.Chdir(t.TempDir())
	var err error
	out := captureStdout(t, func() { err = cmdUnmount([]string{"help"}) })
	if strings.Contains(out, "Usage") {
		t.Fatalf("unmount help printed the usage: %q", out)
	}
	var usage usageError
	if err == nil || errors.As(err, &usage) {
		t.Fatalf("unmount help (nothing mounted): error %v, want an unmount error", err)
	}
}

// Command lines that main already refused with exit 2 keep their messages; the new checks do not run first.
func TestUsageMessagesMainAlreadyGaveStayTheSame(t *testing.T) {
	t.Setenv("MIRABASE_SPACE", "")
	t.Setenv("MIRABASE_API_KEY", "test-key")
	ctx := context.Background()
	ttlRequired := "--ttl-days is required: the number of days from now until the branch expires"
	for _, tc := range []struct {
		name string
		run  func() error
		want string
	}{
		{"git restore extra operand", func() error {
			return cmdGit(ctx, []string{"restore", "c", "dir", "x", "--space", "s"})
		}, gitUsage},
		{"git worktree extra operand", func() error {
			return cmdGit(ctx, []string{"worktree", "c", "dir", "x", "--ref", "r", "--space", "s"})
		}, gitUsage},
		{"branch extend extra operand without ttl-days", func() error {
			return cmdBranch(ctx, []string{"extend", "b", "extra", "--space", "s"})
		}, ttlRequired},
		{"branch merge extra operand without message", func() error {
			return cmdBranch(ctx, []string{"merge", "b", "extra", "--space", "s"})
		}, "--message is required"},
		{"branch get without branch", func() error { return cmdBranch(ctx, []string{"get", "--space", "s"}) }, branchUsage},
	} {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.run()
			if err == nil || err.Error() != tc.want {
				t.Fatalf("error is %v, want %q", err, tc.want)
			}
		})
	}
}

// Valid command lines pass every client check and reach the missing API key (exit 1), so a check that refuses too
// much (a dropped --on-conflict value or subcommand) fails here.
func TestValidCommandLinesReachTheAPIKey(t *testing.T) {
	t.Setenv("MIRABASE_SPACE", "")
	t.Setenv("MIRABASE_API_KEY", "")
	t.Setenv("MIRABASE_API_URL", "")
	t.Setenv("MIRABASE_BRANCH", "")
	ctx := context.Background()
	branch := func(args ...string) func() error {
		return func() error { return cmdBranch(ctx, append(args, "--space", "s")) }
	}
	git := func(args ...string) func() error {
		return func() error { return cmdGit(ctx, append(args, "--space", "s")) }
	}
	for name, run := range map[string]func() error{
		"branch create":                      branch("create", "n"),
		"branch list":                        branch("list"),
		"branch get":                         branch("get", "b"),
		"branch rename":                      branch("rename", "b", "n"),
		"branch extend":                      branch("extend", "b", "--ttl-days", "3"),
		"branch diff":                        branch("diff", "b"),
		"branch checkpoint":                  branch("checkpoint", "b"),
		"branch checkpoints":                 branch("checkpoints", "b"),
		"branch rollback":                    branch("rollback", "b", "c"),
		"branch merge":                       branch("merge", "b", "--message", "m"),
		"branch merge on-conflict abort":     branch("merge", "b", "--message", "m", "--on-conflict", "abort"),
		"branch merge on-conflict keep_main": branch("merge", "b", "--message", "m", "--on-conflict", "keep_main"),
		"branch merge on-conflict keep_branch": branch("merge", "b", "--message", "m", "--on-conflict",
			"keep_branch"),
		"branch abandon": branch("abandon", "b"),
		"git save":       git("save"),
		"git restore":    git("restore", "c", "dir"),
		"git worktree":   git("worktree", "c", "dir", "--ref", "r"),
		"ls one path":    func() error { return cmdLs(ctx, []string{"/a", "--space", "s"}) },
	} {
		t.Run(name, func(t *testing.T) {
			err := run()
			var usage usageError
			if err == nil || errors.As(err, &usage) {
				t.Fatalf("error is %v, want the missing API key", err)
			}
			if !strings.Contains(err.Error(), "MIRABASE_API_KEY is not set") {
				t.Fatalf("error is %v, want the missing API key", err)
			}
			if code := exitCode(err, 0); code != 1 {
				t.Fatalf("exit code %d, want 1", code)
			}
		})
	}
}

// drain takes one optional directory: with it, and no workspace in the state directory, the answer is that there
// is no workspace for it, not a usage error.
func TestDrainOneDirIsNotAUsageError(t *testing.T) {
	t.Setenv("MIRABASE_STATE_DIR", t.TempDir())
	dir := t.TempDir()
	code, err := cmdDrain(context.Background(), []string{dir})
	var usage usageError
	if err == nil || errors.As(err, &usage) {
		t.Fatalf("error is %v, want no workspace for %s", err, dir)
	}
	if !strings.Contains(err.Error(), "no workspace for") {
		t.Fatalf("error is %v, want no workspace for %s", err, dir)
	}
	if got := exitCode(err, code); got != 1 {
		t.Fatalf("exit code %d, want 1", got)
	}
}

// Without an API key, command lines the client refuses still exit 2 with their usage message, before the key.
func TestRefusedCommandLinesExit2WithoutAKey(t *testing.T) {
	t.Setenv("MIRABASE_SPACE", "")
	t.Setenv("MIRABASE_API_KEY", "")
	t.Setenv("MIRABASE_API_URL", "")
	t.Setenv("MIRABASE_BRANCH", "")
	ctx := context.Background()
	for _, tc := range []struct {
		name string
		run  func() error
		want string
	}{
		{"branch merge empty on-conflict", func() error {
			return cmdBranch(ctx, []string{"merge", "b", "--message", "m", "--on-conflict", "", "--space", "s"})
		}, ""},
		{"branch extend without branch", func() error {
			return cmdBranch(ctx, []string{"extend", "--space", "s"})
		}, branchUsage},
		{"branch merge without branch", func() error {
			return cmdBranch(ctx, []string{"merge", "--space", "s"})
		}, branchUsage},
		{"git worktree without dir", func() error {
			return cmdGit(ctx, []string{"worktree", "c", "--ref", "r", "--space", "s"})
		}, gitUsage},
	} {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.run()
			if code := exitCode(err, 0); code != 2 {
				t.Fatalf("error is %v (exit %d), want a usage error", err, code)
			}
			if tc.want != "" && err.Error() != tc.want {
				t.Fatalf("error is %v, want %q", err, tc.want)
			}
		})
	}
}
