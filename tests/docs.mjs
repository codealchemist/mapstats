// npm test — the prose that remains must not drift from the code: every `npm run <script>` it mentions exists,
// every relative link resolves, and every repository path it names in backticks exists.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { check, done } from '../tools/sdk/test.mjs'
import { ROOT } from '../tools/cli/context.mjs'

const scripts = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts
const docs = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', '*.md'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean)
  .filter((f) => !f.startsWith('evals/agent-text/text/')) // eval inputs, valid where build_condition.py installs them
const ROOTS = /^(src|tools|countries|tests|scripts|netlify|docs|\.github|\.devcontainer)\//
const placeholder = /[<>*…{}]|XXX|CHL\/|\.\.\./

for (const doc of docs) {
  const text = fs.readFileSync(path.join(ROOT, doc), 'utf8')
  const dir = path.dirname(path.join(ROOT, doc))
  const commands = [...text.matchAll(/npm run ([a-z][\w:-]*)/g)].map((m) => m[1])
  const unknown = [...new Set(commands.filter((c) => !scripts[c]))]
  const links = [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]).filter((l) => !/^(https?:|mailto:|#)/.test(l))
  const broken = links.filter((l) => !fs.existsSync(path.resolve(dir, decodeURI(l.split('#')[0]))))
  const paths = [...text.matchAll(/`([\w./-]+)`/g)].map((m) => m[1]).filter((p) => ROOTS.test(p) && !placeholder.test(p))
  const missing = [...new Set(paths.filter((p) => !fs.existsSync(path.join(ROOT, p))))]
  check(`${doc}: npm scripts, links and paths exist`, !unknown.length && !broken.length && !missing.length,
    [...unknown.map((c) => `npm run ${c}`), ...broken, ...missing].join(', '))
}
done()
