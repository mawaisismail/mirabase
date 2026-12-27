package main

import (
	"context"
	"strings"
	"testing"
)

// A subcommand that does not exist is named, with the usage after it, before a Space, a key or a server is needed.
func TestUnknownSubcommandIsNamed(t *testing.T) {
	for _, name := range []string{"MIRABASE_SPACE", "MIRABASE_API_KEY", "MIRABASE_MANAGEMENT_KEY"} {
		t.Setenv(name, "")
	}
	for _, c := range []struct {
		name, usage string
		run         func(context.Context, []string) error
	}{
		{"branch", branchUsage, cmdBranch},
		{"git", gitUsage, cmdGit},
		{"space", spaceUsage, cmdSpace},
		{"key", keyUsage, cmdKey},
		{"team", teamUsage, cmdTeam},
	} {
		t.Run(c.name, func(t *testing.T) {
			err := c.run(context.Background(), []string{"lst"})
			if err == nil {
				t.Fatal("no error for an unknown subcommand")
			}
			if want := "unknown " + c.name + " subcommand \"lst\"\n\n" + c.usage; err.Error() != want {
				t.Errorf("error %q, want %q", err, want)
			}
			if code := exitCode(err, 0); code != 2 {
				t.Errorf("exit code %d, want 2", code)
			}
			// Without a subcommand only the usage is printed, as before.
			if err := c.run(context.Background(), nil); err == nil || err.Error() != c.usage {
				t.Errorf("without a subcommand: error %v, want the usage", err)
			}
		})
	}
}

// Every subcommand the completion scripts offer gets past the check.
func TestListedSubcommandsAreKnown(t *testing.T) {
	for _, c := range commands {
		for _, sub := range c.sub {
			if err := checkSubcommand(c.name, sub, "usage"); err != nil {
				t.Errorf("%s %s: %v", c.name, sub, err)
			}
		}
	}
	if err := checkSubcommand("space", strings.ToUpper("list"), "usage"); err == nil {
		t.Error("space LIST passed the check")
	}
}
