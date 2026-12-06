/**
 * Fallback for the animation of the expandable lists (<details>), from the portfolio
 * style guide (personal_web_style, patterns/fade-in.md, section 5).
 *
 * Browsers with `interpolate-size` animate the height in CSS (styles/fade-in.css). In
 * the rest, this module animates it on open and close with the Web Animations API, with
 * the same duration and curve. It listens to clicks on the document, so it also works for
 * lists created later. It does nothing where the browser supports the property, and can
 * be deleted once every browser does.
 */

/** Same values as --fade-details (styles/tokens/shadows.css). */
const DURATION = 260
const EASING = 'cubic-bezier(0.2, 0, 0, 1)'

/** The running animation of each list, so a second click can take over from it. */
const running = new WeakMap<HTMLDetailsElement, Animation>()

/**
 * Opens or closes a list animating its height; at the end it leaves the native state.
 *
 * @param details The list whose summary was clicked.
 */
function toggle(details: HTMLDetailsElement): void {
  const target = details.dataset.motionTarget
  const opening = target ? target === 'closed' : !details.open
  const start = details.offsetHeight
  running.get(details)?.cancel()

  // Both states are measured without painting in between.
  details.open = false
  const closed = details.offsetHeight
  details.open = true
  const open = details.offsetHeight

  details.dataset.motionTarget = opening ? 'open' : 'closed'
  const animation = details.animate({ height: [`${start}px`, `${opening ? open : closed}px`] }, { duration: DURATION, easing: EASING })
  running.set(details, animation)
  animation.onfinish = () => {
    details.open = opening
    delete details.dataset.motionTarget
    running.delete(details)
  }
}

if (!CSS.supports('interpolate-size', 'allow-keywords')) {
  document.addEventListener('click', (event) => {
    const summary = event.target instanceof Element ? event.target.closest('summary') : null
    const details = summary?.parentElement
    if (!(details instanceof HTMLDetailsElement) || typeof details.animate !== 'function') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    event.preventDefault()
    toggle(details)
  })
}
