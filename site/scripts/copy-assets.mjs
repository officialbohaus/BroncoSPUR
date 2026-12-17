// Copies the app's favicon to public/, so the docs keep the same icon as the app.
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const site = join(dirname(fileURLToPath(import.meta.url)), '..')
// public/ holds only this ignored copy, so git doesn't keep the folder: a fresh checkout has none.
mkdirSync(join(site, 'public'), { recursive: true })
copyFileSync(join(site, '..', 'public', 'favicon.svg'), join(site, 'public', 'favicon.svg'))
