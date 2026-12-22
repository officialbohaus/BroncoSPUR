import { useRef, type MouseEvent } from 'react'
import { circuitJson } from '#src/sim/tools/circuitFile.ts'
import { fileOf } from '#src/session/document.ts'
import { useSession } from '../workbench/SessionContext.ts'
import { fileName } from './fileNames.ts'
import { Icon } from '../shared/Icon.tsx'

/**
 * The File menu in the header (Decisions/Sharing.md): Import… opens a circuit file, which
 * then shows in the Circuit picker as imported; Export downloads the open circuit, as
 * currently arranged, as a circuit file (`{ version, components, wires, layout }`).
 * The menu is a browser popover, so Escape and a click outside close it.
 */
export function FileMenu({ circuitName, onImport }: { circuitName: string; onImport(file: File): void }) {
    const session = useSession()
    const input = useRef<HTMLInputElement>(null)
    const menu = useRef<HTMLDivElement>(null)
    const name = fileName(circuitName)

    // A popover sits in the top layer, not under its button, so it's placed by hand
    // just below the button each time it opens.
    const place = (e: MouseEvent<HTMLButtonElement>) => {
        const r = e.currentTarget.getBoundingClientRect()
        menu.current?.style.setProperty('top', `${r.bottom + 4}px`)
        menu.current?.style.setProperty('left', `${r.left}px`)
    }

    const download = () => {
        const url = URL.createObjectURL(new Blob([circuitJson(fileOf(session.document))], { type: 'application/json' }))
        const a = document.createElement('a')
        a.href = url
        a.download = name
        a.click()
        URL.revokeObjectURL(url)
    }

    const runAndClose = (action: () => void) => {
        menu.current?.hidePopover()
        action()
    }
    const pickFile = () => input.current?.click()

    return (
        <>
            <button className="tool file-button" popoverTarget="file-menu" onClick={place} aria-haspopup="menu"
                title="Import or export a circuit file">
                <Icon name="file" /><span>File</span><Icon name="chevron" />
            </button>
            <div ref={menu} id="file-menu" popover="auto" role="menu" className="menu">
                <button role="menuitem" className="menu-item" onClick={() => runAndClose(pickFile)}>
                    <Icon name="upload" />
                    <span className="menu-label">Import…<span className="menu-hint">.json circuit file</span></span>
                </button>
                <button role="menuitem" className="menu-item" onClick={() => runAndClose(download)}>
                    <Icon name="download" />
                    <span className="menu-label">Export<span className="menu-hint">{name}</span></span>
                </button>
            </div>
            <input ref={input} type="file" accept=".json,application/json" hidden onChange={e => {
                const file = e.target.files?.[0]
                e.target.value = ''   // so picking the same file again still fires
                if (file) onImport(file)
            }} />
        </>
    )
}
