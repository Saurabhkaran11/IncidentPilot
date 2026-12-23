/**
 * Screens are swapped by the router, so the new one mounts after the old one
 * is gone. This ref callback runs at that moment: it resets the scroll
 * position and moves keyboard and screen-reader focus to the new screen's
 * heading. Without it, focus is left on a removed element.
 */
// Null until the first screen mounts: that one keeps the browser's own focus and scroll.
let lastEntered: string | null = null;

export function enterView(name: string) {
  return (node: HTMLElement | null) => {
    if (!node || name === lastEntered) return;
    const first = lastEntered === null;
    lastEntered = name;
    if (first) return;
    window.scrollTo(0, 0);
    // A field with autofocus has already claimed focus; leave it there.
    if (node.contains(document.activeElement)) return;
    // A dialog opened while the old screen was leaving (search, say) keeps focus.
    if (document.activeElement?.closest('dialog[open]')) return;
    const find = () => node.querySelector<HTMLElement>('h1') ?? node.querySelector<HTMLElement>('#content, #main');
    const focus = (target: HTMLElement) => {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    };
    const target = find();
    if (target) {
      focus(target);
      return;
    }
    // The screen has not drawn its heading yet (it is waiting on data): focus
    // it once it renders, unless the person has moved focus somewhere else.
    const focusedAtStart = document.activeElement;
    const observer = new MutationObserver(() => {
      const found = find();
      if (!found) return;
      observer.disconnect();
      const now = document.activeElement;
      if (now === focusedAtStart || now === document.body || node.contains(now)) focus(found);
    });
    observer.observe(node, { childList: true, subtree: true });
    window.setTimeout(() => observer.disconnect(), 10_000);
  };
}
