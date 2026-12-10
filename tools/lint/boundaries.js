// ESLint rules for the dependency directions between countries, the core and the data tools. Each message says
// what to do instead, so the rule replaces the prose that used to explain it.
import path from 'node:path'

const ROOT = path.resolve(new URL('../..', import.meta.url).pathname)
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/')
const ALIASES = { '#core/': 'src/core/', '#providers/': 'src/providers/', '#sdk/': 'tools/sdk/' }

// Repo-relative path an import points at, or null for packages and node: builtins.
function target(source, file) {
  if (source === '#sdk') return 'tools/sdk/index.mjs'
  for (const [alias, dir] of Object.entries(ALIASES)) if (source.startsWith(alias)) return dir + source.slice(alias.length)
  if (source.startsWith('.')) return rel(path.resolve(path.dirname(file), source.split('?')[0]))
  if (source.startsWith('/')) return source.slice(1).split('?')[0]
  return null
}

const importRule = (check) => ({
  meta: { type: 'problem', schema: [] },
  create(context) {
    const file = rel(context.filename)
    const visit = (node) => {
      const to = node.source && typeof node.source.value === 'string' ? target(node.source.value, context.filename) : null
      const msg = to && check(file, to)
      if (msg) context.report({ node: node.source, message: msg })
    }
    return { ImportDeclaration: visit, ExportNamedDeclaration: visit, ExportAllDeclaration: visit, ImportExpression: visit }
  },
})

// countries/<ISO3>/** imports only its own folder, #core/define.js and #sdk. countries/index.js imports manifests.
const countryImports = importRule((file, to) => {
  if (file === 'countries/index.js') {
    return /^countries\/[A-Z]{3}\/country\.config\.js$/.test(to) ? null : 'countries/index.js lists country manifests only (countries/<ISO3>/country.config.js)'
  }
  const own = file.match(/^countries\/([^/]+)\//)?.[1]
  if (!own) return null
  if (to.startsWith(`countries/${own}/`) || to === 'src/core/define.js' || to.startsWith('tools/sdk/')) return null
  if (to.startsWith('countries/')) return `A country never imports another country's folder (${to}). Shared code belongs in tools/sdk (#sdk).`
  return `Country code imports only its own folder, #core/define.js and #sdk, not ${to}. If you need something more, add it to the SDK.`
})

// Browser code (src/**/*.{js,jsx}) never loads Node-only code or a specific country.
const browserImports = importRule((file, to) => {
  if (!/^src\/.*\.jsx?$/.test(file) || /\/test\//.test(file)) return null
  if (to.startsWith('tools/')) return `Browser code never imports the data tools (${to}).`
  if (to.endsWith('.mjs')) return `Browser code never imports Node-only .mjs modules such as prefills (${to}).`
  if (to.startsWith('countries/') && to !== 'countries/index.js') return `The core finds countries through countries/index.js and src/core/countryData.js, never by importing ${to}.`
  return null
})

// Manifests stay small and pure: the news function and the main bundle load every one of them.
const manifestImports = importRule((file, to) => {
  if (!/(^countries\/[^/]+\/(country\.config|news)\.js|\/provider\.js)$/.test(file)) return null
  if (/\.json$|\/data\/|\/places\.js$|\/country\.data\.js$|\/raw\//.test(to)) {
    return `Manifests and provider definitions carry no data (${to}): datasets and places load through country.data.js.`
  }
  return null
})

// A country provider's prefill records each source file it reads: downloads go through rawStore().fetchOnce,
// files fetched by hand through rawStore().add. Both write raw/manifest.json.
const prefillRaw = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const file = rel(context.filename)
    if (!/providers\/[^/]+\/(prefill|parse)\.mjs$/.test(file)) return {}
    return {
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'fetch') {
          context.report({ node, message: 'Download with rawStore(iso3, id).fetchOnce(url) from #sdk: it honours robots.txt, paces requests and records the file in raw/manifest.json.' })
        }
      },
    }
  },
}

// Browser code holds no secrets: a source that needs a key is a prefill (.env, read by the data tools only).
const noBrowserEnv = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const file = rel(context.filename)
    if (!/^src\/.*\.jsx?$/.test(file) || /\/test\//.test(file)) return {}
    return {
      MemberExpression(node) {
        const o = node.object
        const isEnv = (o.type === 'Identifier' && o.name === 'process' && node.property.name === 'env') ||
          (o.type === 'MetaProperty' && node.property.name === 'env')
        if (isEnv) context.report({ node, message: 'No environment variables or keys in browser code. A source that needs a key is a prefill (tools read .env).' })
      },
    }
  },
}

export default {
  rules: {
    'country-imports': countryImports,
    'browser-imports': browserImports,
    'manifest-imports': manifestImports,
    'prefill-raw': prefillRaw,
    'no-browser-env': noBrowserEnv,
  },
}
