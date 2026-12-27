package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"strings"
	"text/tabwriter"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/api"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/workspace"
)

const keyFileHelp = "file that holds the management key, mode 600 (default: env MIRABASE_MANAGEMENT_KEY)"

const spaceUsage = `Usage:
  mirabase space list
  mirabase space create <name> [--id team-design] [--description text]
  mirabase space rename <space> <new name>
  mirabase space delete <space> --confirm-name <its name>
  mirabase space access <space>                                   who can use it
  mirabase space access <space> <member> viewer|editor|none [--write direct|proposal] [--folder /path]

<space> is an id, ext:<your own id> or default. <member> is the id that space access and key list print. delete removes
the Space and everything in it, and cannot be undone. These commands need a management key: MIRABASE_MANAGEMENT_KEY, or
--key-file.`

// manageFlags makes the flag set of a command that takes a management key.
func manageFlags(name, usage string) (*flag.FlagSet, *string) {
	fs := flag.NewFlagSet(name, flag.ExitOnError)
	setUsage(fs, usage)
	return fs, fs.String("key-file", "", keyFileHelp)
}

// table prints rows in columns. Every cell passes through cell: names come from the server.
func table(out io.Writer, rows [][]string) error {
	w := tabwriter.NewWriter(out, 0, 4, 2, ' ', 0)
	for _, row := range rows {
		cells := make([]string, len(row))
		for i, c := range row {
			cells[i] = cell(c)
		}
		fmt.Fprintln(w, strings.TrimRight(strings.Join(cells, "\t"), "\t"))
	}
	return w.Flush()
}

// cell keeps a server's text on one line and out of the terminal's control sequences.
func cell(s string) string {
	s = strings.Map(func(r rune) rune {
		if r < 0x20 || r == 0x7f || (r >= 0x80 && r < 0xa0) || r == '\u2028' || r == '\u2029' || (r >= '\u202a' && r <= '\u202e') || (r >= '\u2066' && r <= '\u2069') {
			return ' '
		}
		return r
	}, s)
	if s == "" {
		return "-"
	}
	return s
}

// spaceAddress is how a person names the Space: its own id when it has one.
func spaceAddress(s *api.Space) string {
	if s.ExternalID != "" {
		return "ext:" + s.ExternalID
	}
	return s.ID
}

func cmdSpace(ctx context.Context, args []string) error {
	if isHelp(args) {
		fmt.Println(spaceUsage)
		return nil
	}
	if len(args) == 0 {
		return usageError{errors.New(spaceUsage)}
	}
	sub, rest := args[0], args[1:]
	if err := checkSubcommand("space", sub, spaceUsage); err != nil {
		return err
	}
	fs, keyFile := manageFlags("space "+sub, spaceUsage)
	wrong := usageError{errors.New(spaceUsage)}
	switch sub {
	case "list":
		if len(parseFlags(fs, rest)) != 0 {
			return wrong
		}
		c, err := api.ManagementClient(*keyFile)
		if err != nil {
			return err
		}
		spaces, err := c.ListSpaces(ctx)
		if err != nil {
			return err
		}
		rows := [][]string{{"SPACE", "NAME", "AGENTS SEND A VERSION"}}
		for i := range spaces {
			safe := "no"
			if spaces[i].RequireIfMatchForAgents {
				safe = "yes"
			}
			rows = append(rows, []string{spaceAddress(&spaces[i]), spaces[i].Name, safe})
		}
		return table(os.Stdout, rows)
	case "create":
		id := fs.String("id", "", "your own id for the Space; ext:<id> then names it everywhere")
		description := fs.String("description", "", "what the Space holds")
		pos := parseFlags(fs, rest)
		if len(pos) != 1 || strings.TrimSpace(pos[0]) == "" {
			return wrong
		}
		c, err := api.ManagementClient(*keyFile)
		if err != nil {
			return err
		}
		space, err := c.CreateSpace(ctx, api.CreateSpaceRequest{Name: pos[0], ExternalID: strings.TrimPrefix(*id, "ext:"), Description: *description}, "mb-space-"+workspace.NewInstance())
		if err != nil {
			return err
		}
		fmt.Printf("created %s (%s)\n", cell(space.Name), cell(spaceAddress(space)))
		return nil
	case "rename":
		pos := parseFlags(fs, rest)
		if len(pos) != 2 || strings.TrimSpace(pos[1]) == "" {
			return wrong
		}
		c, err := api.ManagementClient(*keyFile)
		if err != nil {
			return err
		}
		space, err := c.RenameSpace(ctx, pos[0], pos[1])
		if err != nil {
			return err
		}
		fmt.Printf("renamed %s to %s\n", cell(spaceAddress(space)), cell(space.Name))
		return nil
	case "delete":
		confirm := fs.String("confirm-name", "", "the Space's name, to confirm that it and everything in it is deleted for good")
		pos := parseFlags(fs, rest)
		if len(pos) != 1 || *confirm == "" {
			return wrong
		}
		c, err := api.ManagementClient(*keyFile)
		if err != nil {
			return err
		}
		gone, err := c.DeleteSpace(ctx, pos[0], *confirm)
		if err != nil {
			return err
		}
		fmt.Printf("deleted %s with %d items\n", cell(*confirm), gone.Entries)
		return nil
	case "access":
		write := fs.String("write", "", "direct (default for a new editor) or proposal: its changes wait for review")
		folder := fs.String("folder", "", "write only under this folder, which is made when it is not there; / removes the limit")
		pos := parseFlags(fs, rest)
		if len(pos) != 1 && len(pos) != 3 || len(pos) == 1 && (*write != "" || *folder != "") {
			return wrong
		}
		if *folder != "" && (pos[2] != "editor" || !folderPath(*folder)) {
			return usageError{errors.New("--folder is for an editor and a path from the top of the Space, such as /copy")}
		}
		if len(pos) == 3 && !oneOf(pos[2], "viewer", "editor", "none") || !oneOf(*write, "", "direct", "proposal") {
			return wrong
		}
		c, err := api.ManagementClient(*keyFile)
		if err != nil {
			return err
		}
		if len(pos) == 1 {
			return printAccess(ctx, c, pos[0])
		}
		if pos[2] == "none" {
			if err := c.RemoveMember(ctx, pos[0], pos[1]); err != nil {
				return err
			}
			fmt.Printf("%s can no longer use %s\n", cell(pos[1]), cell(pos[0]))
			return nil
		}
		change := memberAccess(pos[2], *write, *folder)
		if *write == "" && pos[2] == "editor" {
			// Somebody whose changes wait for review keeps that unless --write says otherwise.
			members, err := c.ListMembers(ctx, pos[0])
			if err != nil {
				return err
			}
			for _, m := range members {
				if m.PrincipalID == pos[1] && m.Role == "editor" {
					change.WriteMode = ""
				}
			}
		}
		member, err := c.SetMember(ctx, pos[0], pos[1], change)
		if err != nil {
			return err
		}
		fmt.Printf("%s is %s of %s, writes: %s\n", cell(member.PrincipalID), cell(member.Role), cell(pos[0]), writes(*member))
		return nil
	}
	return wrong
}

func oneOf(s string, options ...string) bool {
	for _, o := range options {
		if s == o {
			return true
		}
	}
	return false
}

// memberAccess is the request for a role. The server decides the write mode of a member when none is sent; an editor
// added here writes directly unless the caller asks for review.
func memberAccess(role, write, folder string) api.SetSpaceMemberRequest {
	if role == "editor" && write == "" {
		write = "direct"
	}
	if role == "viewer" {
		write = ""
	}
	return api.SetSpaceMemberRequest{Role: role, WriteMode: write, WriteRoot: folder}
}

// folderPath says whether --folder was given as a path from the top of the Space, or not at all.
func folderPath(folder string) bool {
	return folder == "" || strings.HasPrefix(folder, "/") && cell(folder) == folder
}

// writes is how a member writes, for a table or a sentence: "direct, only in /copy".
func writes(m api.SpaceMember) string {
	switch {
	case m.Role == "viewer":
		return ""
	case m.WriteRoot != "":
		return cell(m.WriteMode) + ", only in " + cell(m.WriteRoot)
	}
	return cell(m.WriteMode)
}

func printAccess(ctx context.Context, c *api.Client, space string) error {
	members, err := c.ListMembers(ctx, space)
	if err != nil {
		return err
	}
	people, err := c.ListPrincipals(ctx)
	if err != nil {
		return err
	}
	names := map[string]api.Principal{}
	for _, p := range people {
		names[p.ID] = p
	}
	rows := [][]string{{"MEMBER", "NAME", "KIND", "ROLE", "WRITES"}}
	for _, m := range members {
		kind := names[m.PrincipalID].Kind
		if names[m.PrincipalID].Removed {
			kind += ", removed"
		}
		rows = append(rows, []string{m.PrincipalID, names[m.PrincipalID].DisplayName, kind, m.Role, writes(m)})
	}
	return table(os.Stdout, rows)
}
