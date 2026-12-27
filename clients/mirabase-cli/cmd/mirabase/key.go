package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/api"
)

const keyUsage = `Usage:
  mirabase key list
  mirabase key narrow <key id> [--capabilities a,b] [--spaces s,s2] [--expires 30d] [--name text]
  mirabase key revoke <key id>

narrow only takes access away: fewer capabilities, fewer Spaces, an earlier end. The key itself stays the same, so
nobody has to replace it. These commands need a management key: MIRABASE_MANAGEMENT_KEY, or --key-file.`

func cmdKey(ctx context.Context, args []string) error {
	if isHelp(args) {
		fmt.Println(keyUsage)
		return nil
	}
	wrong := usageError{errors.New(keyUsage)}
	if len(args) == 0 {
		return wrong
	}
	sub, rest := args[0], args[1:]
	if err := checkSubcommand("key", sub, keyUsage); err != nil {
		return err
	}
	fs, keyFile := manageFlags("key "+sub, keyUsage)
	switch sub {
	case "list":
		if len(parseFlags(fs, rest)) != 0 {
			return wrong
		}
		c, err := api.ManagementClient(*keyFile)
		if err != nil {
			return err
		}
		keys, err := c.ListKeys(ctx)
		if err != nil {
			return err
		}
		rows := [][]string{{"KEY", "NAME", "MEMBER", "STARTS WITH", "EXPIRES", "LAST USED"}}
		for _, k := range keys {
			if k.RevokedAt != "" {
				continue
			}
			rows = append(rows, []string{k.ID, k.Name, k.PrincipalID, k.Prefix, day(k.ExpiresAt), day(k.LastUsedAt)})
		}
		return table(os.Stdout, rows)
	case "narrow":
		name := fs.String("name", "", "a new name")
		capabilities := fs.String("capabilities", "", "the capabilities it keeps, separated by commas")
		spaces := fs.String("spaces", "", "the Spaces it keeps, separated by commas")
		expires := fs.String("expires", "", "when it ends: a number of days (30d) or a date (2027-03-31)")
		pos := parseFlags(fs, rest)
		if len(pos) != 1 || *name == "" && *capabilities == "" && *spaces == "" && *expires == "" {
			return wrong
		}
		until, err := expiry(*expires, time.Now())
		if err != nil {
			return err
		}
		c, err := api.ManagementClient(*keyFile)
		if err != nil {
			return err
		}
		in := api.NarrowAPIKeyRequest{Name: *name, GrantCapabilities: splitList(*capabilities), ExpiresAt: until}
		// The key keeps Space ids; ext:<id> is looked up first.
		for _, ref := range splitList(*spaces) {
			space, err := c.GetSpace(ctx, ref)
			if err != nil {
				return fmt.Errorf("Space %s: %w", ref, err)
			}
			in.AllowedSpaceIds = append(in.AllowedSpaceIds, space.ID)
		}
		key, err := c.NarrowKey(ctx, pos[0], in)
		if err != nil {
			return err
		}
		reach := "every Space its member can use"
		if len(key.AllowedSpaceIds) > 0 {
			reach = strconv.Itoa(len(key.AllowedSpaceIds)) + " Spaces"
		}
		fmt.Printf("%s now has %s in %s, expires: %s\n", cell(key.Name), cell(strings.Join(key.Capabilities, ", ")), reach, day(key.ExpiresAt))
		return nil
	case "revoke":
		pos := parseFlags(fs, rest)
		if len(pos) != 1 {
			return wrong
		}
		c, err := api.ManagementClient(*keyFile)
		if err != nil {
			return err
		}
		key, err := c.RevokeKey(ctx, pos[0])
		if err != nil {
			return err
		}
		fmt.Printf("revoked %s\n", cell(key.Name))
		return nil
	}
	return wrong
}

// day shortens an RFC 3339 time to its date.
func day(s string) string {
	if t, err := time.Parse(time.RFC3339, s); err == nil {
		return t.Format(time.DateOnly)
	}
	return cell(s)
}

func splitList(s string) []string {
	var out []string
	for part := range strings.SplitSeq(s, ",") {
		if part = strings.TrimSpace(part); part != "" {
			out = append(out, part)
		}
	}
	return out
}

// expiry reads --expires: a number of days from now, or a date, whose end in UTC is meant. Empty means none.
func expiry(s string, now time.Time) (string, error) {
	if s == "" {
		return "", nil
	}
	if days, ok := strings.CutSuffix(s, "d"); ok {
		if n, err := strconv.Atoi(days); err == nil && n > 0 && n <= 3650 {
			return now.UTC().AddDate(0, 0, n).Truncate(time.Second).Format(time.RFC3339), nil
		}
	}
	if t, err := time.Parse(time.DateOnly, s); err == nil {
		if end := t.AddDate(0, 0, 1).Add(-time.Second); end.After(now) {
			return end.Format(time.RFC3339), nil
		}
		return "", usageError{fmt.Errorf("--expires %s is in the past", s)}
	}
	return "", usageError{fmt.Errorf("--expires takes a number of days (30d) or a date (2027-03-31), not %q", s)}
}
