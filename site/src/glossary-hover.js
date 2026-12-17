// The hover card on links to a Glossary term: docs-links.mjs puts the term and its definition
// on the link; this shows them on hover or keyboard focus, and hides them on leave, blur or Esc.
const pop = document.createElement('div')
pop.className = 'glossary-pop'
pop.setAttribute('role', 'tooltip')
pop.id = 'glossary-pop'
pop.hidden = true
document.body.append(pop)

const show = (link) => {
    pop.replaceChildren(Object.assign(document.createElement('strong'), { textContent: link.dataset.term }), link.dataset.definition)
    pop.hidden = false
    link.setAttribute('aria-describedby', pop.id)
    const r = link.getBoundingClientRect()
    const left = Math.min(r.left, document.documentElement.clientWidth - pop.offsetWidth - 16)
    // Below the link, or above it when there's no room below.
    const below = r.bottom + 6 + pop.offsetHeight < window.innerHeight
    pop.style.left = `${Math.max(16, left) + scrollX}px`
    pop.style.top = `${(below ? r.bottom + 6 : r.top - 6 - pop.offsetHeight) + scrollY}px`
}
const hide = () => {
    pop.hidden = true
    document.querySelector('[aria-describedby="glossary-pop"]')?.removeAttribute('aria-describedby')
}

for (const link of document.querySelectorAll('a.glossary-link')) {
    link.addEventListener('mouseenter', () => show(link))
    link.addEventListener('focus', () => show(link))
    link.addEventListener('mouseleave', hide)
    link.addEventListener('blur', hide)
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide() })
