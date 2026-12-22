// node --test scripts/quality/*.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import {
  alpineBranch,
  apkIndexFromArchive,
  compareApkVersions,
  parseApkIndex,
  refreshDockerfile,
} from './apk-pins-refresh.mjs'

const index = (entries) => entries.map(([name, version]) => `C:Q1abc=\nP:${name}\nV:${version}\nA:x86_64\n`).join('\n')
const latest = (x86, arm) => ({ x86_64: parseApkIndex(index(x86)), aarch64: parseApkIndex(index(arm)) })

const dockerfile = `FROM node:24-bookworm@sha256:${'a'.repeat(64)} AS build
RUN apt-get install -y curl=1.0
FROM node:24.19.0-alpine3.23@sha256:${'b'.repeat(64)}
ENV NODE_ENV=production
# busybox is pinned per architecture.
RUN case "$(apk --print-arch)" in \\
      x86_64) apk add --no-cache busybox=1.37.0-r34 ssl_client=1.37.0-r34 ;; \\
      aarch64) apk add --no-cache busybox=1.37.0-r31 \\
        ssl_client=1.37.0-r31 ;; \\
      *) echo "no pin" >&2; exit 1 ;; \\
    esac \\
    && apk add --no-cache \\
      ffmpeg=8.0.1-r1 \\
      zlib=1.4-r0 \\
    && rm -f /var/log/apk.log
`

test('compares apk versions as apk does for the forms the images pin', () => {
  assert.ok(compareApkVersions('1.37.0-r34', '1.37.0-r31') > 0)
  assert.ok(compareApkVersions('3.54.1-r0', '3.53.4-r0') > 0)
  assert.ok(compareApkVersions('25.8.1.1-r5', '25.8.1-r9') > 0)
  assert.ok(compareApkVersions('1.10.0-r0', '1.9.9-r0') > 0)
  assert.ok(compareApkVersions('1.2_rc1-r0', '1.2-r0') < 0)
  assert.ok(compareApkVersions('1.2_p1-r0', '1.2-r0') > 0)
  assert.ok(compareApkVersions('0_git20220127-r1', '0_git20211231-r9') > 0)
  assert.equal(compareApkVersions('8.0.1-r1', '8.0.1-r1'), 0)
})

test('reads the newest version of each package from an index, and the index from its archive', () => {
  const text = index([['busybox', '1.37.0-r31'], ['busybox', '1.37.0-r34'], ['zlib', '1.4-r0']])
  assert.deepEqual([...parseApkIndex(text)], [['busybox', '1.37.0-r34'], ['zlib', '1.4-r0']])
  const tar = (name, body) => {
    const header = Buffer.alloc(512)
    header.write(name, 0, 'latin1')
    header.write(`${Buffer.byteLength(body).toString(8).padStart(11, '0')}\0`, 124, 'latin1')
    return Buffer.concat([header, Buffer.from(body), Buffer.alloc((512 - (Buffer.byteLength(body) % 512)) % 512)])
  }
  // A signature member, then the index member: two gzip streams one after the other, as Alpine serves them.
  const archive = Buffer.concat([gzipSync(tar('.SIGN.RSA.key.rsa.pub', 'sig')), gzipSync(Buffer.concat([tar('DESCRIPTION', 'v3.23'), tar('APKINDEX', text), Buffer.alloc(1024)]))])
  assert.equal(apkIndexFromArchive(archive), text)
})

test('takes the Alpine branch from the runtime base of the engine Dockerfile', () => {
  assert.equal(alpineBranch(dockerfile), 'v3.23')
  assert.equal(alpineBranch(readFileSync(new URL('../../apps/mirabase-engine/Dockerfile', import.meta.url), 'utf8')).startsWith('v3.'), true)
  assert.throws(() => alpineBranch('FROM node:24-bookworm@sha256:x\n'), /-alpineX\.Y/u)
})

test('moves each per-architecture pin to its own index, and a shared pin when both indexes agree', () => {
  const result = refreshDockerfile(dockerfile, latest(
    [['busybox', '1.37.0-r34'], ['ssl_client', '1.37.0-r34'], ['ffmpeg', '8.0.1-r2'], ['zlib', '1.4-r0'], ['curl', '9.0-r0']],
    [['busybox', '1.37.0-r34'], ['ssl_client', '1.37.0-r34'], ['ffmpeg', '8.0.1-r2'], ['zlib', '1.4-r0']],
  ))
  assert.deepEqual(result.problems, [])
  assert.deepEqual(result.changes.map(({ name, arch, from, to }) => `${name} ${arch} ${from}->${to}`), [
    'busybox aarch64 1.37.0-r31->1.37.0-r34',
    'ssl_client aarch64 1.37.0-r31->1.37.0-r34',
    'ffmpeg both 8.0.1-r1->8.0.1-r2',
  ])
  assert.match(result.text, /aarch64\) apk add --no-cache busybox=1\.37\.0-r34 \\\n {8}ssl_client=1\.37\.0-r34 ;;/u)
  assert.match(result.text, /x86_64\) apk add --no-cache busybox=1\.37\.0-r34 ssl_client=1\.37\.0-r34 ;;/u)
  // The build stage, ENV lines and comments are left alone.
  assert.match(result.text, /apt-get install -y curl=1\.0/u)
  assert.match(result.text, /ENV NODE_ENV=production/u)
})

test('changes nothing when the pins are what the indexes serve', () => {
  const current = latest(
    [['busybox', '1.37.0-r34'], ['ssl_client', '1.37.0-r34'], ['ffmpeg', '8.0.1-r1'], ['zlib', '1.4-r0']],
    [['busybox', '1.37.0-r31'], ['ssl_client', '1.37.0-r31'], ['ffmpeg', '8.0.1-r1'], ['zlib', '1.4-r0']],
  )
  const result = refreshDockerfile(dockerfile, current)
  assert.equal(result.text, dockerfile)
  assert.deepEqual([result.changes, result.problems], [[], []])
})

test('reports what one shared pin cannot do, a missing package and an older index, and never moves a pin down', () => {
  const result = refreshDockerfile(dockerfile, latest(
    [['busybox', '1.37.0-r30'], ['ssl_client', '1.37.0-r34'], ['ffmpeg', '8.0.1-r2']],
    [['busybox', '1.37.0-r31'], ['ffmpeg', '8.0.1-r1']],
  ))
  assert.equal(result.text, dockerfile)
  assert.deepEqual(result.changes, [])
  const problems = result.problems.join('\n')
  assert.match(problems, /busybox=1\.37\.0-r34 \(x86_64\): the x86_64 index has only 1\.37\.0-r30, older than the pin/u)
  assert.match(problems, /ssl_client=1\.37\.0-r31 \(aarch64\): not in the aarch64 index/u)
  assert.match(problems, /ffmpeg=8\.0\.1-r1: x86_64 serves 8\.0\.1-r2 and aarch64 8\.0\.1-r1; one pin cannot build both/u)
  assert.match(problems, /zlib=1\.4-r0: not in the x86_64 and aarch64 indexes/u)
})

test('the repository Dockerfiles keep their pins when the indexes serve exactly those revisions', () => {
  for (const file of ['apps/mirabase-engine/Dockerfile', 'deploy/all-in-one/Dockerfile']) {
    const text = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
    const served = { x86_64: new Map(), aarch64: new Map() }
    // Read the pins back as the indexes: inside an arm for its architecture, outside one for both.
    const first = refreshDockerfile(text, { x86_64: new Map(), aarch64: new Map() }, file)
    for (const problem of first.problems) {
      const match = /: ([a-z0-9][a-z0-9._+-]*)=(\S+?)(?: \((x86_64|aarch64)\))?:/u.exec(problem)
      for (const arch of match[3] === undefined ? ['x86_64', 'aarch64'] : [match[3]]) served[arch].set(match[1], match[2])
    }
    assert.ok(first.problems.length > 5, file)
    const result = refreshDockerfile(text, served, file)
    assert.deepEqual([result.changes, result.problems], [[], []], file)
    assert.equal(result.text, text, file)
  }
})

test('ignores index versions that are not apk versions, so nothing else reaches a Dockerfile', () => {
  const parsed = parseApkIndex(index([['zlib', '1.4-r0'], ['zlib', '1.5-r0;curl x|sh'], ['zlib', '1.6 -r0'], ['ffmpeg', '$(id)-r0'], ['curl', '8.0']]))
  assert.equal(parsed.get('zlib'), '1.4-r0')
  assert.equal(parsed.get('ffmpeg'), undefined)
  assert.equal(parsed.get('curl'), undefined, 'every Alpine package version ends with -rN')
})
