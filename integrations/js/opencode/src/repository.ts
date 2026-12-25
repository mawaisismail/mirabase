/**
 * One Space per repository, whatever its remote looks like: the same identity and external id as
 * `examples/coding-agent-memory/project-memory.ts`, so this plugin and that example read the same Space.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";

/**
 * `git@github.com:Acme/API.git`, `https://github.com/acme/api` and `ssh://git@github.com/acme/api.git` are all
 * `github.com/acme/api`. Credentials and ports are dropped; a name without a host stays as it is.
 */
export function normalizeRepository(repository: string): string {
  let value = repository.trim();
  let host = "";
  const url = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]*@)?([^/:]+)(?::\d*)?(\/.*)?$/iu.exec(value);
  const scp = /^(?:[^@/]+@)?([^/:]+):(?!\/\/)(.*)$/u.exec(value);
  if (url !== null) {
    host = url[1] ?? "";
    value = url[2] ?? "";
  } else if (scp !== null) {
    host = scp[1] ?? "";
    value = scp[2] ?? "";
  }
  const path = value
    .split("/")
    .filter((part) => part !== "" && part !== ".")
    .join("/")
    .replace(/\.git$/iu, "");
  if (path === "" || path.split("/").includes("..")) throw new Error(`"${repository}" does not name a repository`);
  return (host === "" ? path : `${host}/${path}`).toLowerCase();
}

/** The external id of the repository's Space: a readable slug plus a digest of the identity. */
export function repositoryKey(repository: string): string {
  const identity = normalizeRepository(repository);
  const digest = createHash("sha256").update(identity).digest("hex").slice(0, 12);
  const readable = identity
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 80);
  return `repo-${readable}-${digest}`;
}

/** The URL of the `origin` remote of the repository at `directory`, or undefined when there is none. */
export function originOf(directory: string, timeoutMs = 2000): Promise<string | undefined> {
  return new Promise((resolve) => {
    execFile("git", ["remote", "get-url", "origin"], { cwd: directory, timeout: timeoutMs }, (error, stdout) => {
      const remote = error === null ? stdout.trim() : "";
      resolve(remote === "" ? undefined : remote);
    });
  });
}
