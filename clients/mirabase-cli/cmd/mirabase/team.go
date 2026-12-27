package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/api"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/workspace"
)

const teamUsage = `Usage:
  mirabase team add <name> --space s[,s2] --out <file> [--role editor|viewer] [--write direct|proposal] [--folder /path]
                    [--expires 90d] [--own-space]

Makes an AI agent named <name>, lets it use the Spaces and writes an access key for it to <file>, which only you can
read (mode 600). The key is never printed. Give the file to that person over a private channel, then delete your copy.
The first Space is the one the agent writes to when nobody names another.
--folder lets it write only under one folder of that first Space; the folder is made when it is not there. Colleagues
are then not told which files it edits, because that note lies outside the folder.
--own-space also makes a Space for this person's own notes and conversations. You own it, so you can read it: say so.
Needs a management key: MIRABASE_MANAGEMENT_KEY, or --key-file. Example:
  mirabase team add "Lin" --space ext:design,ext:product --out lin.env`

// What a member's agent may do. The same sets as an access key made in the console for reading, and for reading and
// writing; managing Spaces is never among them.
var (
	readerCapabilities = []string{"knowledge:read", "knowledge:answer"}
	writerCapabilities = append(append([]string{}, readerCapabilities...), "knowledge:write", "memory:candidate", "memory:confirm")
)

type teamMember struct {
	name, role, write, folder, expires string
	spaces                             []string
	ownSpace                           bool
}

func cmdTeam(ctx context.Context, args []string) error {
	if isHelp(args) {
		fmt.Println(teamUsage)
		return nil
	}
	wrong := usageError{errors.New(teamUsage)}
	if len(args) == 0 {
		return wrong
	}
	if err := checkSubcommand("team", args[0], teamUsage); err != nil {
		return err
	}
	fs, keyFile := manageFlags("team add", teamUsage)
	space := fs.String("space", "", "the Spaces to share, separated by commas; the first is the default")
	out := fs.String("out", "", "file to write the member's access key to; it must not exist")
	role := fs.String("role", "editor", "editor or viewer")
	write := fs.String("write", "", "direct (default) or proposal: changes wait for review")
	folder := fs.String("folder", "", "write only under this folder of the first Space, which is made when it is not there")
	expires := fs.String("expires", "", "when the key ends: a number of days (90d) or a date; without it, never")
	own := fs.Bool("own-space", false, "also make a Space for this person's own notes")
	pos := parseFlags(fs, args[1:])
	m := teamMember{role: *role, write: *write, folder: *folder, spaces: splitList(*space), ownSpace: *own}
	if len(pos) != 1 || *out == "" || len(m.spaces) == 0 || !oneOf(m.role, "editor", "viewer") || !oneOf(m.write, "", "direct", "proposal") {
		return wrong
	}
	if m.folder != "" && (m.role != "editor" || !folderPath(m.folder)) {
		return usageError{errors.New("--folder is for an editor and a path from the top of the Space, such as /copy")}
	}
	m.name = strings.TrimSpace(pos[0])
	if m.name == "" || len([]rune(m.name)) > 64 || cell(m.name) != m.name {
		return usageError{errors.New("the name is 1 to 64 characters on one line")}
	}
	var err error
	if m.expires, err = expiry(*expires, time.Now()); err != nil {
		return err
	}
	c, err := api.ManagementClient(*keyFile)
	if err != nil {
		return err
	}
	return teamAdd(ctx, c, m, *out)
}

// teamAdd makes the member and writes the key file. The file is created first, so that a key is never issued that
// cannot be stored; when a later step fails, the agent is removed again and the file deleted.
func teamAdd(ctx context.Context, c *api.Client, m teamMember, out string) (err error) {
	resolved := make([]*api.Space, 0, len(m.spaces))
	for _, ref := range m.spaces {
		space, err := c.GetSpace(ctx, ref)
		if err != nil {
			return fmt.Errorf("Space %s: %w", ref, err)
		}
		resolved = append(resolved, space)
	}
	file, err := os.OpenFile(out, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
	if err != nil {
		if errors.Is(err, os.ErrExist) {
			return fmt.Errorf("%s exists: name a new file", out)
		}
		return err
	}
	done := false
	agent := ""
	defer func() {
		file.Close()
		if done {
			return
		}
		os.Remove(out)
		if agent == "" {
			return
		}
		// Also after Ctrl-C, when ctx is already over.
		undo, cancel := context.WithTimeout(context.WithoutCancel(ctx), 30*time.Second)
		defer cancel()
		if failed := c.RemovePrincipal(undo, agent); failed != nil {
			err = fmt.Errorf("%w; the agent %s was made and could not be removed: %v", err, agent, failed)
		}
	}()

	capabilities := writerCapabilities
	if m.role == "viewer" {
		capabilities = readerCapabilities
	}
	principal, err := c.CreatePrincipal(ctx, api.CreatePrincipalRequest{Kind: "agent", DisplayName: m.name, GrantCapabilities: capabilities}, "mb-team-"+workspace.NewInstance())
	if err != nil {
		return err
	}
	agent = principal.ID
	for i, space := range resolved {
		folder := ""
		if i == 0 {
			folder = m.folder
		}
		if _, err := c.SetMember(ctx, space.ID, agent, memberAccess(m.role, m.write, folder)); err != nil {
			return fmt.Errorf("Space %s: %w", spaceAddress(space), err)
		}
	}
	key, token, err := c.CreateKey(ctx, api.CreateAPIKeyRequest{ActorID: agent, Name: m.name, GrantCapabilities: capabilities, ExpiresAt: m.expires})
	if err != nil {
		return err
	}
	if token == "" {
		return errors.New("the server returned no key")
	}
	// The own Space comes last: a Space is not taken back when a step after it fails.
	content := fmt.Sprintf("MIRABASE_API_KEY=%s\nMIRABASE_API_URL=%s\nMIRABASE_SPACE=%s\n", token, c.BaseURL, spaceAddress(resolved[0]))
	if _, err := file.WriteString(content); err != nil {
		return err
	}
	if err := file.Sync(); err != nil {
		return err
	}
	done = true
	shown := out
	if abs, err := filepath.Abs(out); err == nil {
		shown = abs
	}
	fmt.Printf("%s can use:\n", cell(m.name))
	for i, space := range resolved {
		note := ""
		if i == 0 && len(resolved) > 1 {
			note = ", written to when nobody names another"
		}
		fmt.Printf("  %s (%s)%s\n", cell(space.Name), cell(spaceAddress(space)), note)
	}
	fmt.Printf("key file: %s, expires: %s\n", shown, day(key.ExpiresAt))
	if !m.ownSpace {
		fmt.Printf("They have no Space of their own. To give them one, which you can read too:\n  mirabase space create \"%s (own notes)\"\n  mirabase space access <that Space> %s editor\n", cell(m.name), cell(agent))
		return nil
	}
	private, err := c.CreateSpace(ctx, api.CreateSpaceRequest{Name: m.name + " (own notes)"}, "mb-own-"+agent)
	if err == nil {
		_, err = c.SetMember(ctx, private.ID, agent, memberAccess("editor", "direct", ""))
	}
	if err != nil {
		return fmt.Errorf("the key file is ready, but the Space for own notes is not: %w", err)
	}
	fmt.Printf("own notes: %s (%s). You own this Space and can read it; tell them.\n", cell(private.Name), cell(private.ID))
	return nil
}
