#!/usr/bin/env node
// Moves the Alpine package pins of the runtime images to the revisions Alpine serves today, for each architecture.
//
//   node scripts/quality/apk-pins-refresh.mjs [--write] [--index-dir DIR] [--summary FILE]
//
// Alpine keeps only the newest revision of a package in a stable branch, so a pinned revision that it has superseded
// fails a build without cache ("unable to select packages"; .github/workflows/image-cold-build.yml), and the image keeps
// the findings that the new revision fixes. This reads the package indexes (APKINDEX) of the branch the engine's runtime
// base names (`-alpine3.23` -> v3.23, main and community) for x86_64 and aarch64, and for every `name=revision` of an
// `apk add` in the runtime stage of apps/mirabase-engine/Dockerfile and deploy/all-in-one/Dockerfile:
//
// - inside a `case "$(apk --print-arch)" in` arm (`x86_64)` or `aarch64)`), moves the pin to that architecture's
//   newest revision;
// - outside one, moves the pin when both architectures serve the same newer revision. When they serve different ones,
//   one pin cannot build both: that is reported, for a maintainer to move the package into the per-architecture arms.
//
// A pin never moves down, and a package missing from an index is reported. What counts as a pinned package is what
// scripts/quality/dockerfile-pins.mjs checks (`apkPackages`), and the result must pass that check before it is written.
//
// The comments above the pins are not rewritten; the summary says to update them by hand.
//
// A version read from an index is used only when it has the form of an apk version (digits, letters, `.`, `_`, `~`,
// `+`, then `-rN`), so nothing else can be written into a Dockerfile.
//
// Without --write nothing changes on disk. --index-dir reads `<branch>-<repo>-<arch>.APKINDEX` files (for example
// v3.23-main-aarch64.APKINDEX) instead of downloading the indexes. --summary writes a Markdown report (the pull
// request body of .github/workflows/apk-pins-refresh.yml).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { apkPackages, dockerfilePinProblems } from './dockerfile-pins.mjs'

export const DOCKERFILES = ['apps/mirabase-engine/Dockerfile', 'deploy/all-in-one/Dockerfile']
export const ARCHES = ['x86_64', 'aarch64']
const REPOS = ['main', 'community']
const MIRROR = 'https://dl-cdn.alpinelinux.org/alpine'

const APK_VERSION = /^[0-9][0-9A-Za-z._~+]*-r\d+$/u
const PRE = ['alpha', 'beta', 'pre', 'rc']
const POST = ['cvs', 'svn', 'git', 'hg', 'p']

/** The comparable parts of an apk version (`1.37.0-r34`, `0_git20220127-r1`, `25.8.1.1-r5`, `1.2_rc1`). */
function versionParts(version) {
  const match = /^(.*?)(?:-r(\d+))?$/u.exec(version)
  const parts = []
  for (const token of match[1].matchAll(/(\d+)|_([a-z]+)(\d*)|([a-z])|~[0-9a-f]+/gu)) {
    if (token[1] !== undefined) parts.push([2, Number(token[1])])
    else if (token[2] !== undefined) {
      const pre = PRE.indexOf(token[2])
      const post = POST.indexOf(token[2])
      // A pre-release suffix sorts before the end of the version, a post-release one after it.
      parts.push(pre >= 0 ? [-1, pre * 1e12 + Number(token[3] || 0)] : [1, Math.max(post, 0) * 1e12 + Number(token[3] || 0)])
    } else if (token[4] !== undefined) parts.push([3, token[4].charCodeAt(0)])
  }
  return { parts, revision: Number(match[2] ?? 0) }
}

/** Compares two apk versions: negative when a is older, positive when newer, 0 when equal. */
export function compareApkVersions(a, b) {
  const left = versionParts(a)
  const right = versionParts(b)
  for (let i = 0; i < Math.max(left.parts.length, right.parts.length); i++) {
    const [kindA, valueA] = left.parts[i] ?? [0, 0]
    const [kindB, valueB] = right.parts[i] ?? [0, 0]
    if (kindA !== kindB) return kindA - kindB
    if (valueA !== valueB) return valueA - valueB
  }
  return left.revision - right.revision
}

/** The newest version of each package in the text of an APKINDEX (records separated by blank lines; `P:` and `V:`). */
export function parseApkIndex(text, into = new Map()) {
  for (const record of text.split(/\n\s*\n/u)) {
    const name = /^P:(.+)$/mu.exec(record)?.[1]
    const version = /^V:(.+)$/mu.exec(record)?.[1]
    if (name === undefined || version === undefined || !APK_VERSION.test(version)) continue
    const known = into.get(name)
    if (known === undefined || compareApkVersions(version, known) > 0) into.set(name, version)
  }
  return into
}

/** The APKINDEX member of an APKINDEX.tar.gz (a signature archive and the index archive, gzip members one after the other). */
export function apkIndexFromArchive(gzipped) {
  const tar = gunzipSync(gzipped)
  for (let offset = 0; offset + 512 <= tar.length; ) {
    const header = tar.subarray(offset, offset + 512)
    const name = header.subarray(0, 100).toString('latin1').replace(/\0.*$/su, '')
    if (name === '') {
      offset += 512
      continue
    }
    const size = Number.parseInt(header.subarray(124, 136).toString('latin1').replace(/\0.*$/su, '').trim() || '0', 8)
    if (name === 'APKINDEX') return tar.subarray(offset + 512, offset + 512 + size).toString('utf8')
    offset += 512 + Math.ceil(size / 512) * 512
  }
  throw new Error('no APKINDEX in the archive')
}

/** The Alpine branch (`v3.23`) of the runtime base: the `-alpineX.Y` suffix of the last FROM of the engine Dockerfile. */
export function alpineBranch(engineDockerfile) {
  const froms = [...engineDockerfile.matchAll(/^FROM\s+(?:--platform=\S+\s+)?(\S+)/gimu)]
  const suffix = /-alpine(\d+\.\d+)[@:\s]/u.exec(`${froms.at(-1)?.[1] ?? ''} `)
  if (suffix === null) throw new Error('the runtime stage of the engine Dockerfile does not name an -alpineX.Y base')
  return `v${suffix[1]}`
}

const PIN = /(?:^|(?<=\s))(?:(x86_64|aarch64|\*)\)|(;;)|([a-z0-9][a-z0-9._+-]*)=([^\s=<>~\\;]+))/giu

/**
 * Moves the pins of one Dockerfile. `latest` maps each architecture to a Map of package name to newest version.
 * Returns the new text, the changes ({ name, arch, from, to }; arch is `both` outside a per-architecture arm) and the
 * problems that need a hand edit.
 */
export function refreshDockerfile(text, latest, file = 'Dockerfile') {
  const lines = text.split('\n')
  let runtimeStart = -1
  lines.forEach((line, index) => {
    if (/^FROM\s/iu.test(line.trim())) runtimeStart = index
  })
  if (runtimeStart < 0) throw new Error(`${file}: no FROM instruction`)
  const changes = []
  const problems = []
  for (let index = runtimeStart + 1; index < lines.length; index++) {
    if (!/^RUN\s/iu.test(lines[index].trim())) continue
    // The RUN instruction: continued lines up to the first one that does not end with a backslash; comment lines inside
    // it are not part of the command.
    const span = [index]
    while (index + 1 < lines.length && (/\\\s*$/u.test(lines[index]) || lines[index].trim().startsWith('#'))) span.push(++index)
    const command = span.map((i) => lines[i]).filter((line) => !line.trim().startsWith('#')).map((line) => line.trim().replace(/\\$/u, '')).join(' ')
    const packages = new Set(apkPackages(command))
    if (packages.size === 0) continue
    let arch // inside `x86_64)` or `aarch64)` until `;;`
    for (const i of span) {
      if (lines[i].trim().startsWith('#')) continue
      lines[i] = lines[i].replace(PIN, (token, label, end, name, pinned) => {
        if (label !== undefined) {
          arch = label === '*' ? undefined : label
          return token
        }
        if (end !== undefined) {
          arch = undefined
          return token
        }
        if (!packages.has(`${name}=${pinned}`)) return token
        const at = `${file}: ${name}=${pinned}`
        let next = pinned
        if (arch !== undefined) {
          const served = latest[arch]?.get(name)
          if (served === undefined) problems.push(`${at} (${arch}): not in the ${arch} index`)
          else if (compareApkVersions(served, pinned) > 0) next = served
          else if (compareApkVersions(served, pinned) < 0) problems.push(`${at} (${arch}): the ${arch} index has only ${served}, older than the pin`)
          if (next !== pinned) changes.push({ file, name, arch, from: pinned, to: next })
          return `${name}=${next}`
        }
        const served = ARCHES.map((a) => latest[a]?.get(name))
        if (served.some((version) => version === undefined)) {
          const missing = ARCHES.filter((_, k) => served[k] === undefined)
          problems.push(`${at}: not in the ${missing.join(' and ')} index${missing.length > 1 ? 'es' : ''}`)
        } else if (served[0] !== served[1]) {
          if (served.some((version) => version !== pinned))
            problems.push(`${at}: x86_64 serves ${served[0]} and aarch64 ${served[1]}; one pin cannot build both, so move it into the per-architecture case`)
        } else if (compareApkVersions(served[0], pinned) > 0) next = served[0]
        else if (compareApkVersions(served[0], pinned) < 0) problems.push(`${at}: the indexes have only ${served[0]}, older than the pin`)
        if (next !== pinned) changes.push({ file, name, arch: 'both', from: pinned, to: next })
        return `${name}=${next}`
      })
    }
  }
  const updated = lines.join('\n')
  const pinProblems = dockerfilePinProblems(updated, file)
  if (pinProblems.length > 0) throw new Error(`refusing to write pins that fail scripts/quality/dockerfile-pins.mjs:\n${pinProblems.join('\n')}`)
  return { text: updated, changes, problems }
}

async function fetchIndexes(branch, indexDir) {
  const latest = {}
  for (const arch of ARCHES) {
    latest[arch] = new Map()
    for (const repo of REPOS) {
      let text
      if (indexDir !== undefined) text = readFileSync(join(indexDir, `${branch}-${repo}-${arch}.APKINDEX`), 'utf8')
      else {
        const url = `${MIRROR}/${branch}/${repo}/${arch}/APKINDEX.tar.gz`
        const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
        if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
        text = apkIndexFromArchive(Buffer.from(await response.arrayBuffer()))
      }
      parseApkIndex(text, latest[arch])
    }
  }
  return latest
}

function summary({ branch, changes, problems }) {
  const out = [`Alpine ${branch} package revisions served today, read from the x86_64 and aarch64 indexes (main and community).`, '']
  if (changes.length > 0) {
    out.push('| File | Package | Architecture | From | To |', '|---|---|---|---|---|')
    for (const change of changes) out.push(`| \`${change.file}\` | \`${change.name}\` | ${change.arch} | ${change.from} | ${change.to} |`)
    out.push('')
  } else out.push('No pin moves.', '')
  if (problems.length > 0) {
    out.push('Needs a hand edit:', '')
    for (const problem of problems) out.push(`- ${problem}`)
    out.push('')
  }
  out.push(
    'Before merging: update the comments above the pins that name revisions or CVEs. The image cold build (`image-cold-build.yml`, run it on this branch) builds both architectures without cache and runs the vulnerability scan.',
  )
  return `${out.join('\n')}\n`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
  const write = args.includes('--write')
  const root = fileURLToPath(new URL('../..', import.meta.url))
  const texts = Object.fromEntries(DOCKERFILES.map((file) => [file, readFileSync(join(root, file), 'utf8')]))
  const branch = alpineBranch(texts[DOCKERFILES[0]])
  const latest = await fetchIndexes(branch, option('--index-dir'))
  const changes = []
  const problems = []
  for (const file of DOCKERFILES) {
    const result = refreshDockerfile(texts[file], latest, file)
    changes.push(...result.changes)
    problems.push(...result.problems)
    if (write && result.text !== texts[file]) writeFileSync(join(root, file), result.text)
  }
  for (const change of changes) console.log(`${change.file}: ${change.name} ${change.from} -> ${change.to} (${change.arch})`)
  for (const problem of problems) console.warn(`needs a hand edit: ${problem}`)
  if (changes.length === 0) console.log(`apk pins: every pin is the revision Alpine ${branch} serves`)
  const summaryFile = option('--summary')
  if (summaryFile !== undefined) writeFileSync(summaryFile, summary({ branch, changes, problems }))
}
