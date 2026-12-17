// Copies the app's favicon to public/, so the docs keep the same icon as the app.
import { copyFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const site = join(dirname(fileURLToPath(import.meta.url)), '..')
copyFileSync(join(site, '..', 'public', 'favicon.svg'), join(site, 'public', 'favicon.svg'))
