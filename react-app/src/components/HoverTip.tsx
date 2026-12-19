import { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * One shared tooltip for the whole app. Any element (HTML or SVG) carrying a
 * data-tip attribute shows its text on hover, and on keyboard focus. Rendered
 * position: fixed at the document root, so it is never clipped by a scrolling
 * tab bar, table or card. Text lives in data/hints.ts. Text may carry labelled
 * sections ("\n§Label\nbody"), shown under small headings. An element may also
 * carry data-tip-url: the address is shown under the text as a real link, and
 * that tip waits a moment before closing so the pointer can reach it.
 */
interface Tip { text: string; url: string | null; go: string | null; stay: boolean; rect: DOMRect; x: number | null; y: number | null; atPointer: boolean }

const GAP = 8;
const EDGE = 8;

export default function HoverTip() {
  const [tip, setTip] = useState<Tip | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const current = useRef<Element | null>(null);
  // A tip that carries a link stays up long enough for the pointer to travel
  // into it, so the address can be clicked. Any other tip changes at once.
  const sticky = useRef(false);

  useEffect(() => {
    let pending: number | undefined;
    const cancel = () => {
      if (pending !== undefined) window.clearTimeout(pending);
      pending = undefined;
    };
    const find = (t: EventTarget | null) => (t instanceof Element ? t.closest("[data-tip]") : null);
    const inTip = (t: EventTarget | null) => t instanceof Node && !!box.current && box.current.contains(t);
    const show = (el: Element, x: number | null, y: number | null) => {
      cancel();
      const text = el.getAttribute("data-tip");
      if (!text) return;
      current.current = el;
      // A tip with a link, or one long enough to have sections, stays up while
      // the pointer travels into it, so it can be read, selected and clicked.
      const stay = el.hasAttribute("data-tip-url") || el.hasAttribute("data-tip-go") || text.includes("\n\u00a7");
      sticky.current = stay;
      setTip({ text, url: el.getAttribute("data-tip-url"), go: el.getAttribute("data-tip-go"), stay, rect: el.getBoundingClientRect(), x, y, atPointer: el.getAttribute("data-tip-at") === "pointer" && y != null });
    };
    const hide = () => {
      cancel();
      if (!current.current) return;
      current.current = null;
      sticky.current = false;
      setTip(null);
    };
    const onOver = (e: MouseEvent) => {
      // Inside the tip itself, or back on its own element: keep it.
      if (inTip(e.target)) return cancel();
      const el = find(e.target);
      if (el && el === current.current) return cancel();
      const next = () => (el ? show(el, e.clientX, e.clientY) : hide());
      if (sticky.current) {
        cancel();
        pending = window.setTimeout(next, 700);
      } else next();
    };
    const onDown = (e: MouseEvent) => {
      // A click on the link inside the tip must reach the link.
      if (!inTip(e.target)) hide();
    };
    const onFocus = (e: FocusEvent) => {
      const el = find(e.target);
      // Keyboard focus only: a mouse click should not pin the tip open.
      if (el && el.matches(":focus-visible")) show(el, null, null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    const onBlur = (e: FocusEvent) => {
      if (!inTip(e.target) && !inTip(e.relatedTarget)) hide();
    };
    document.addEventListener("mouseover", onOver);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    document.addEventListener("keydown", onKey);
    document.documentElement.addEventListener("mouseleave", hide);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      cancel();
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
      document.removeEventListener("keydown", onKey);
      document.documentElement.removeEventListener("mouseleave", hide);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, []);

  // Place the box once its size is known: below the target (above when there
  // is no room, or by the pointer when the target is taller than the window),
  // centred on the pointer, kept inside the window.
  useLayoutEffect(() => {
    if (!tip || !box.current) {
      setPos(null);
      return;
    }
    const b = box.current.getBoundingClientRect();
    const centre = tip.x ?? tip.rect.left + tip.rect.width / 2;
    const left = Math.max(EDGE, Math.min(centre - b.width / 2, window.innerWidth - b.width - EDGE));
    // data-tip-at="pointer": anchor to the cursor instead of the element's box
    // (a long connector line has a box far larger than the line itself).
    const anchorTop = tip.atPointer ? (tip.y as number) - 10 : tip.rect.top;
    const anchorBottom = tip.atPointer ? (tip.y as number) + 14 : tip.rect.bottom;
    let top = anchorBottom + GAP;
    const above = anchorTop - GAP - b.height;
    if (top + b.height > window.innerHeight - EDGE) {
      if (above >= EDGE) top = above;
      // Target taller than the window: sit just under the pointer instead.
      else top = Math.max(EDGE, Math.min((tip.y ?? tip.rect.top) + 18, window.innerHeight - b.height - EDGE));
    }
    setPos({ left, top });
  }, [tip]);

  if (!tip) return null;
  return (
    <div
      ref={box}
      className={"hover-tip" + (tip.stay ? " has-link" : "")}
      role="tooltip"
      style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: "hidden" }}
    >
      {tip.text.split("\n\u00a7").map((part, i) => {
        // Plain text, optionally followed by labelled sections: "\n§Label\nbody".
        // A hint that opens "Tables: stored rows…" gets its lead as a title line.
        if (i === 0) {
          const lead = /^([A-Za-z_][^:.\n]{0,40}): (?=\S)/.exec(part);
          if (!lead) return <div key={i}>{part}</div>;
          const rest = part.slice(lead[0].length);
          return (
            <div key={i}>
              <div className="hover-tip-title">{lead[1]}</div>
              {rest.charAt(0).toUpperCase() + rest.slice(1)}
            </div>
          );
        }
        const cut = part.indexOf("\n");
        const label = part.slice(0, cut);
        let body = part.slice(cut + 1);
        const inferred = body.startsWith("Inference: ");
        if (inferred) body = body.charAt(11).toUpperCase() + body.slice(12);
        return (
          <div key={i} className="hover-tip-sec">
            <div className="hover-tip-label">{label}{inferred && <span className="hover-tip-badge">Inference, to confirm</span>}</div>
            {label === "Click" && tip.go ? (
              <a
                className="hover-tip-go"
                href={tip.go}
                onClick={() => {
                  current.current = null;
                  sticky.current = false;
                  setTip(null);
                }}
              >
                {body.replace(/^Click to (\w)/, (_, c: string) => c.toUpperCase()).replace(/\.$/, "")} ›
              </a>
            ) : body}
          </div>
        );
      })}
      {tip.url && (
        <div className="hover-tip-url">
          <a href={tip.url} target="_blank" rel="noopener noreferrer">{tip.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a>
          <em>Opens in a new tab. Move the pointer here to click it.</em>
        </div>
      )}
    </div>
  );
}
