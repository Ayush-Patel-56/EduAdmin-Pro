import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode, type RefObject } from 'react'

type Edges = { start: boolean; end: boolean }

type Props = Omit<HTMLAttributes<HTMLDivElement>, 'className'> & {
  /** Which way the content scrolls. */
  axis?: 'x' | 'y'
  /** Classes for the scrolling box itself (layout, gaps, padding). */
  className?: string
  /** Classes for the outer box that holds the fades (margins, borders, flex sizing). */
  outerClassName?: string
  /** The Tailwind "from-" colour the fades blend into; match the background behind the content. */
  fade?: string
  /** Pass a ref to scroll the box from outside, e.g. to start at the end. */
  scrollRef?: RefObject<HTMLDivElement | null>
  /** Set false when a sticky first column already marks the start edge. */
  fadeStart?: boolean
  children: ReactNode
}

/** Measures whether there is more content before or after the visible part. */
function edgesOf(el: HTMLElement, axis: 'x' | 'y'): Edges {
  const pos = axis === 'x' ? Math.abs(el.scrollLeft) : el.scrollTop
  const max = axis === 'x' ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight
  return { start: pos > 1, end: pos < max - 1 }
}

/**
 * A scrolling box that fades the edge where more content is hidden. Phones and macOS hide
 * scrollbars, so without the fade a cut off table, tab row or list looks like it simply ends.
 */
export function ScrollFade({ axis = 'x', className = '', outerClassName = '', fade = 'from-white', scrollRef, fadeStart = true, children, ...rest }: Props) {
  const ownRef = useRef<HTMLDivElement | null>(null)
  const ref = scrollRef ?? ownRef
  const [edges, setEdges] = useState<Edges>({ start: false, end: false })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const next = edgesOf(el, axis)
      setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next))
    }
    const resize = new ResizeObserver(update)
    const watch = () => {
      resize.disconnect()
      resize.observe(el)
      for (const child of el.children) resize.observe(child)
      update()
    }
    // Rows arrive after loading, so watch for new children as well as size changes.
    const mutations = new MutationObserver(watch)
    mutations.observe(el, { childList: true, subtree: true })
    el.addEventListener('scroll', update, { passive: true })
    watch()
    return () => {
      el.removeEventListener('scroll', update)
      mutations.disconnect()
      resize.disconnect()
    }
  }, [axis, ref])

  const x = axis === 'x'
  const fadeBase = `pointer-events-none absolute z-10 ${fade} to-transparent transition-opacity duration-200`
  return (
    <div className={`relative ${outerClassName}`}>
      <div
        ref={ref}
        // relative keeps absolutely placed children (like visually hidden labels) inside the scroller.
        className={`relative ${x ? 'overflow-x-auto' : 'overflow-y-auto'} ${className}`}
        {...rest}
      >
        {children}
      </div>
      <div aria-hidden data-fade="start" className={`${fadeBase} ${x ? 'inset-y-0 left-0 w-6 bg-linear-to-r' : 'inset-x-0 top-0 h-6 bg-linear-to-b'} ${edges.start && fadeStart ? 'opacity-100' : 'opacity-0'}`} />
      <div aria-hidden data-fade="end" className={`${fadeBase} ${x ? 'inset-y-0 right-0 w-10 bg-linear-to-l' : 'inset-x-0 bottom-0 h-10 bg-linear-to-t'} ${edges.end ? 'opacity-100' : 'opacity-0'}`} />
    </div>
  )
}
