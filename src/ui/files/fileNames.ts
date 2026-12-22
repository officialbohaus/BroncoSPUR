// The names a downloaded or uploaded circuit file goes by (Decisions/Sharing.md). Writing and
// checking the file itself is #sim/tools/circuitFile.ts.

/** A file name for `name`: lower case, words joined by `-`, ending in `.json`. */
export function fileName(name: string): string {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    return `${slug || 'circuit'}.json`
}

/** The name to show for a file: its name without the `.json`. */
export function circuitName(file: string): string {
    return file.replace(/\.json$/i, '') || 'Imported circuit'
}
