// A small helper for building the editor page's elements.

/** An element: tag, with props assigned to it and children appended. */
export const el = (tag, props = {}, ...children) => {
    const e = Object.assign(document.createElement(tag), props)
    e.append(...children)
    return e
}
