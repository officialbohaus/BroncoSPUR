import { useEffect, useRef, useState } from 'react'

type IconName =
  | 'alu'
  | 'back'
  | 'chevron'
  | 'clock'
  | 'cpu'
  | 'cursor'
  | 'memory'
  | 'menu'
  | 'minus'
  | 'mux'
  | 'plus'
  | 'redo'
  | 'register'
  | 'reset'
  | 'search'
  | 'step'
  | 'wire'
  | 'zoom'

function Icon({ name, className = 'size-4' }: { name: IconName; className?: string }) {
  const paths: Record<IconName, React.ReactNode> = {
    alu: <><path d="M4 3h5l2.5 4L14 3h6l-4 18h-5L9 16l-2 5H3l4-9Z" /><path d="M8 8h8" /></>,
    back: <><path d="m9 14-4-4 4-4" /><path d="M5 10h8a5 5 0 0 1 5 5v1" /></>,
    chevron: <path d="m8 10 4 4 4-4" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    cpu: <><rect x="6" y="6" width="12" height="12" rx="2" /><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4" /><rect x="10" y="10" width="4" height="4" /></>,
    cursor: <path d="m5 3 12 8-6 1-3 6Z" />,
    memory: <><path d="M5 4h14v16H5z" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    minus: <path d="M5 12h14" />,
    mux: <><path d="M6 4h8l4 4v8l-4 4H6Z" /><path d="M2 8h4m-4 8h4m12-4h4" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    redo: <><path d="m15 6 4 4-4 4" /><path d="M19 10h-8a5 5 0 0 0-5 5v1" /></>,
    register: <><rect x="4" y="7" width="16" height="10" rx="1" /><path d="M8 7V4m4 3V4m4 3V4M8 17v3m4-3v3m4-3v3" /></>,
    reset: <><path d="M4 8V3m0 5h5" /><path d="M5.5 16a8 8 0 1 0 .5-9" /></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
    step: <><path d="m7 5 9 7-9 7Z" /><path d="M19 5v14" /></>,
    wire: <><circle cx="5" cy="17" r="2" /><circle cx="19" cy="7" r="2" /><path d="M7 17h3c5 0 2-10 7-10" /></>,
    zoom: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5M8 10.5h5m-2.5-2.5v5" /></>,
  }
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

type BlockType = 'register' | 'alu' | 'mux' | 'memory' | 'clock' | 'cpu'
type NodeData = { id: string; type: BlockType; label: string; sublabel: string; x: number; y: number }
type WireData = { from: string; to: string; color?: string }

const componentGroups: { title: string; items: { type: BlockType; label: string; icon: IconName }[] }[] = [
  { title: 'Logic', items: [{ type: 'alu', label: 'ALU', icon: 'alu' }, { type: 'mux', label: 'Multiplexer', icon: 'mux' }] },
  { title: 'Storage', items: [{ type: 'register', label: 'Register', icon: 'register' }, { type: 'memory', label: 'Memory', icon: 'memory' }] },
  { title: 'Timing', items: [{ type: 'clock', label: 'Clock', icon: 'clock' }] },
]

const initialNodes: NodeData[] = [
  { id: 'pc', type: 'register', label: 'PC', sublabel: '32-bit register', x: 80, y: 170 },
  { id: 'imem', type: 'memory', label: 'Instruction memory', sublabel: '1024 × 32', x: 290, y: 92 },
  { id: 'decoder', type: 'cpu', label: 'Control unit', sublabel: 'Instruction decode', x: 510, y: 92 },
  { id: 'reg', type: 'register', label: 'Register file', sublabel: '32 × 32-bit', x: 510, y: 288 },
  { id: 'alu', type: 'alu', label: 'ALU', sublabel: 'Arithmetic logic', x: 750, y: 272 },
  { id: 'dmem', type: 'memory', label: 'Data memory', sublabel: '1024 × 32', x: 960, y: 272 },
  { id: 'mux', type: 'mux', label: 'MUX', sublabel: '2 to 1', x: 755, y: 475 },
]

const initialWires: WireData[] = [
  { from: 'pc', to: 'imem' }, { from: 'imem', to: 'decoder' }, { from: 'decoder', to: 'reg' },
  { from: 'reg', to: 'alu' }, { from: 'alu', to: 'dmem' }, { from: 'mux', to: 'alu' },
]

const blockSize = { width: 152, height: 76 }

function BlockIcon({ type }: { type: BlockType }) {
  const icon = type === 'alu' ? 'alu' : type === 'mux' ? 'mux' : type === 'memory' ? 'memory' : type === 'clock' ? 'clock' : type === 'cpu' ? 'cpu' : 'register'
  return <Icon name={icon as IconName} className="size-5" />
}

export default function App() {
  const [nodes, setNodes] = useState<NodeData[]>(initialNodes)
  const [wires, setWires] = useState<WireData[]>(initialWires)
  const [tool, setTool] = useState<'select' | 'wire'>('select')
  const [wireStart, setWireStart] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>('alu')
  const [cycle, setCycle] = useState(0)
  const [running, setRunning] = useState(false)
  const [zoom, setZoom] = useState(100)
  const [search, setSearch] = useState('')
  const drag = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null)

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setCycle(value => value + 1), 850)
    return () => window.clearInterval(timer)
  }, [running])

  const addNode = (type: BlockType, label: string) => {
    const count = nodes.filter(node => node.type === type).length + 1
    const id = `${type}-${Date.now()}`
    setNodes(items => [...items, { id, type, label: `${label} ${count}`, sublabel: 'New component', x: 360 + count * 18, y: 400 + count * 12 }])
    setSelected(id)
  }

  const handleNodeClick = (id: string) => {
    if (tool !== 'wire') {
      setSelected(id)
      return
    }
    if (!wireStart) {
      setWireStart(id)
    } else if (wireStart !== id) {
      if (!wires.some(wire => wire.from === wireStart && wire.to === id)) setWires(items => [...items, { from: wireStart, to: id }])
      setWireStart(null)
    }
  }

  const onPointerDown = (event: React.PointerEvent, node: NodeData) => {
    if (tool !== 'select') return
    const target = event.currentTarget as HTMLElement
    target.setPointerCapture(event.pointerId)
    drag.current = { id: node.id, offsetX: event.clientX - node.x, offsetY: event.clientY - node.y }
    setSelected(node.id)
  }

  const onPointerMove = (event: React.PointerEvent) => {
    if (!drag.current) return
    const { id, offsetX, offsetY } = drag.current
    setNodes(items => items.map(node => node.id === id ? { ...node, x: Math.max(24, event.clientX - offsetX), y: Math.max(50, event.clientY - offsetY) } : node))
  }

  const selectedNode = nodes.find(node => node.id === selected)
  const visibleGroups = componentGroups.map(group => ({ ...group, items: group.items.filter(item => item.label.toLowerCase().includes(search.toLowerCase())) })).filter(group => group.items.length)

  return (
    <main className="h-screen min-h-[640px] overflow-hidden bg-[#0d0f12] text-[#d9dde3]">
      <header className="flex h-14 items-center border-b border-white/[.08] bg-[#111318] px-4">
        <div className="flex w-[276px] items-center gap-3">
          <div className="grid size-7 place-items-center rounded-md bg-[#b6f09c] text-[#10150e]"><Icon name="cpu" className="size-[18px]" /></div>
          <div>
            <div className="text-[13px] font-semibold leading-none tracking-tight text-white">Pathforge</div>
            <div className="mt-1 text-[9px] font-medium uppercase tracking-[.18em] text-[#747b86]">Datapath studio</div>
          </div>
        </div>
        <div className="h-5 w-px bg-white/[.08]" />
        <button className="ml-5 flex items-center gap-2 text-[12px] font-medium text-[#c1c6ce]">Single-cycle CPU <Icon name="chevron" className="size-3 text-[#69717c]" /></button>
        <div className="ml-auto flex items-center gap-3">
          <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[.13em] text-[#6e7681]"><span className="size-1.5 rounded-full bg-[#b6f09c] shadow-[0_0_8px_#b6f09c]" /> Saved</div>
          <div className="h-5 w-px bg-white/[.08]" />
          <button className="grid size-8 place-items-center rounded-md text-[#8f96a1] hover:bg-white/[.06]"><Icon name="menu" /></button>
        </div>
      </header>

      <div className="flex h-[calc(100vh-56px)]">
        <aside className="flex w-[276px] shrink-0 flex-col border-r border-white/[.08] bg-[#121419]">
          <div className="p-4 pb-3">
            <div className="mb-3 flex items-end justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-[#6f7782]">Library</p>
                <h1 className="mt-1 text-sm font-medium text-[#e4e7eb]">Components</h1>
              </div>
              <button className="grid size-7 place-items-center rounded border border-white/[.08] text-[#838b97] hover:bg-white/[.05]"><Icon name="plus" className="size-3.5" /></button>
            </div>
            <label className="flex h-9 items-center gap-2 rounded-md border border-white/[.08] bg-[#0c0e12] px-3 text-[#626a75] focus-within:border-[#b6f09c]/40">
              <Icon name="search" className="size-3.5" />
              <input value={search} onChange={e => setSearch(e.target.value)} className="w-full bg-transparent text-[11px] text-[#c8cdd4] outline-none placeholder:text-[#59616c]" placeholder="Search components" />
            </label>
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-5">
            {visibleGroups.map(group => (
              <section key={group.title} className="mt-3">
                <button className="flex w-full items-center gap-2 px-1.5 py-2 text-[10px] font-semibold uppercase tracking-[.13em] text-[#777f8b]">
                  <Icon name="chevron" className="size-3" /> {group.title}
                  <span className="ml-auto text-[9px] font-normal text-[#515864]">{group.items.length}</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  {group.items.map(item => (
                    <button key={item.type} onClick={() => addNode(item.type, item.label)} className="group flex h-[82px] flex-col items-start justify-between rounded-md border border-white/[.08] bg-[#171a20] p-3 text-left transition hover:border-[#b6f09c]/40 hover:bg-[#1b1f25]">
                      <Icon name={item.icon} className="size-5 text-[#9da5b0] transition group-hover:text-[#b6f09c]" />
                      <span className="text-[10px] font-medium text-[#b9bfc8]">{item.label}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div className="border-t border-white/[.08] p-4">
            <div className="flex items-center justify-between text-[10px] text-[#6e7681]"><span>Components</span><span>{nodes.length}</span></div>
            <div className="mt-2 flex items-center justify-between text-[10px] text-[#6e7681]"><span>Connections</span><span>{wires.length}</span></div>
          </div>
        </aside>

        <section className="relative flex-1 overflow-hidden bg-[#0b0d10]" onPointerMove={onPointerMove} onPointerUp={() => { drag.current = null }}>
          <div className="absolute inset-0 canvas-grid opacity-80" style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top left' }} />

          <div className="absolute left-4 top-4 z-30 flex items-center rounded-lg border border-white/[.09] bg-[#17191e]/95 p-1 shadow-2xl shadow-black/30 backdrop-blur">
            <button onClick={() => { setTool('select'); setWireStart(null) }} className={`tool-button ${tool === 'select' ? 'tool-active' : ''}`} title="Select"><Icon name="cursor" /></button>
            <button onClick={() => setTool('wire')} className={`tool-button ${tool === 'wire' ? 'tool-active' : ''}`} title="Connect wire"><Icon name="wire" /></button>
            <span className="mx-1 h-5 w-px bg-white/[.08]" />
            <button className="tool-button" title="Undo"><Icon name="back" /></button>
            <button className="tool-button" title="Redo"><Icon name="redo" /></button>
          </div>

          <div className="absolute right-5 top-4 z-30 flex items-center gap-1.5 rounded-lg border border-white/[.1] bg-[#17191e]/95 p-1.5 shadow-2xl shadow-black/40 backdrop-blur">
            <button onClick={() => setCycle(value => Math.max(0, value - 1))} className="control-button" title="Previous cycle"><Icon name="back" /><span>Back</span></button>
            <button onClick={() => setCycle(value => value + 1)} className="control-button" title="Step simulation"><Icon name="step" /><span>Step</span></button>
            <button onClick={() => { setRunning(false); setCycle(0) }} className="control-button icon-only" title="Reset"><Icon name="reset" /></button>
            <div className="mx-0.5 h-6 w-px bg-white/[.09]" />
            <button onClick={() => setRunning(value => !value)} className={`run-button ${running ? 'running' : ''}`}>
              <span className="relative flex size-2"><span className={`absolute inline-flex size-full rounded-full ${running ? 'animate-ping bg-[#10150e]' : ''}`} /><span className="relative inline-flex size-2 rounded-full bg-[#10150e]" /></span>
              {running ? 'Pause' : 'Start'}
            </button>
          </div>

          <div className="absolute inset-0 origin-top-left" style={{ transform: `scale(${zoom / 100})` }}>
            <svg className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible">
              <defs><filter id="glow"><feGaussianBlur stdDeviation="2.5" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
              {wires.map((wire, index) => {
                const from = nodes.find(node => node.id === wire.from)
                const to = nodes.find(node => node.id === wire.to)
                if (!from || !to) return null
                const x1 = from.x + blockSize.width, y1 = from.y + blockSize.height / 2
                const x2 = to.x, y2 = to.y + blockSize.height / 2
                const bend = Math.max(35, Math.abs(x2 - x1) / 2)
                const active = cycle % Math.max(wires.length, 1) === index
                return <path key={`${wire.from}-${wire.to}`} d={`M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`} fill="none" stroke={active ? '#b6f09c' : '#49515d'} strokeWidth={active ? 2.2 : 1.35} filter={active ? 'url(#glow)' : undefined} strokeDasharray={active ? '5 5' : undefined} className={active && running ? 'flowing-wire' : ''} />
              })}
            </svg>

            {nodes.map(node => {
              const isSelected = selected === node.id
              const isWireStart = wireStart === node.id
              return (
                <button key={node.id} onClick={() => handleNodeClick(node.id)} onPointerDown={event => onPointerDown(event, node)}
                  className={`node-card ${isSelected ? 'node-selected' : ''} ${isWireStart ? 'node-wiring' : ''}`}
                  style={{ left: node.x, top: node.y, width: blockSize.width, height: blockSize.height }}>
                  <span className="node-port -left-[5px]" />
                  <span className="node-port -right-[5px]" />
                  <span className="grid size-9 shrink-0 place-items-center rounded-md border border-white/[.08] bg-[#20242b] text-[#aeb5bf]"><BlockIcon type={node.type} /></span>
                  <span className="min-w-0 text-left">
                    <span className="block truncate text-[11px] font-semibold text-[#e1e4e8]">{node.label}</span>
                    <span className="mt-1 block truncate text-[9px] text-[#747c88]">{node.sublabel}</span>
                  </span>
                </button>
              )
            })}
          </div>

          {tool === 'wire' && <div className="absolute bottom-16 left-1/2 z-30 -translate-x-1/2 rounded-full border border-[#b6f09c]/20 bg-[#171b19] px-4 py-2 text-[10px] text-[#a9b6a5] shadow-xl">{wireStart ? 'Now select a destination component' : 'Select a source component to begin wiring'}</div>}

          <div className="absolute bottom-4 left-4 z-30 flex items-center gap-2 rounded-md border border-white/[.08] bg-[#15171c]/95 px-3 py-2 text-[10px] text-[#747c87]">
            <span>Cycle</span><strong className="font-mono text-[#d5d9df]">{String(cycle).padStart(3, '0')}</strong>
            <span className="mx-1 h-3 w-px bg-white/[.1]" />
            <span className={running ? 'text-[#b6f09c]' : ''}>{running ? 'RUNNING' : 'IDLE'}</span>
          </div>

          {selectedNode && <div className="absolute bottom-4 left-1/2 z-30 -translate-x-1/2 rounded-md border border-white/[.08] bg-[#15171c]/95 px-3 py-2 text-[10px] text-[#747c87]"><span className="text-[#aeb5bf]">{selectedNode.label}</span><span className="mx-2 text-[#3f4650]">/</span>{selectedNode.sublabel}</div>}

          <div className="absolute bottom-4 right-5 z-30 flex items-center rounded-md border border-white/[.08] bg-[#15171c]/95 p-1">
            <button onClick={() => setZoom(value => Math.max(60, value - 10))} className="tool-button"><Icon name="minus" /></button>
            <span className="w-12 text-center font-mono text-[9px] text-[#8c949f]">{zoom}%</span>
            <button onClick={() => setZoom(value => Math.min(140, value + 10))} className="tool-button"><Icon name="plus" /></button>
          </div>
        </section>
      </div>
    </main>
  )
}
