"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Icon } from "@/components/ui/icons";

type WithId = { id: string };

/** What each row gets: the drag handle to place in its header, and whether it is being dragged. */
export type SortableRow = { handle: ReactNode; dragging: boolean };

/** The row that is held: where it floats on the screen, and where inside it the pointer grabbed. */
type Held = { id: string; top: number; left: number; width: number; height: number; grabY: number };

const EDGE = 72;

/**
 * A list the person reorders by dragging a handle (mouse, pen or touch) or with the up and down arrow keys on the handle.
 * The held row lifts off the page and follows the pointer; a dashed gap shows where it will land and the other rows move out of the way.
 * The page scrolls near its edges. Escape puts everything back. onReorder gets the ids in the new order; if it throws, the old order returns.
 */
export function SortableList<T extends WithId>({ items, getLabel, onReorder, children, className = "" }: {
  items: T[];
  getLabel: (item: T) => string;
  onReorder: (ids: string[]) => Promise<void> | void;
  children: (item: T, row: SortableRow) => ReactNode;
  className?: string;
}) {
  const itemsKey = items.map((i) => i.id).join("|");
  const [order, setOrder] = useState<string[]>(() => items.map((i) => i.id));
  const [seenKey, setSeenKey] = useState(itemsKey);
  const [held, setHeld] = useState<Held | null>(null);
  const [message, setMessage] = useState("");
  const rows = useRef(new Map<string, HTMLLIElement>());
  const handles = useRef(new Map<string, HTMLButtonElement>());
  const live = useRef({ order, startOrder: order, pointerY: 0 });
  const stop = useRef<(() => void) | null>(null);
  const refocus = useRef<string | null>(null);

  // A new list from the server (after a save or a reload) replaces the local order.
  if (itemsKey !== seenKey) {
    setSeenKey(itemsKey);
    setOrder(items.map((i) => i.id));
  }

  useEffect(() => {
    live.current.order = order;
  }, [order]);

  useEffect(() => () => stop.current?.(), []);

  useLayoutEffect(() => {
    if (refocus.current) handles.current.get(refocus.current)?.focus();
    refocus.current = null;
  }, [order]);

  const apply = useCallback((next: string[]) => {
    live.current.order = next;
    setOrder(next);
  }, []);

  const persist = useCallback(async (next: string[], previous: string[]) => {
    try {
      await onReorder(next);
    } catch {
      apply(previous);
      setMessage("Could not save the new order. It was put back.");
    }
  }, [onReorder, apply]);

  // The other rows stay in the page, so the held row goes after every row whose middle is above the pointer.
  const placeAt = useCallback((id: string, y: number) => {
    const others = live.current.order.filter((x) => x !== id);
    let index = 0;
    for (const other of others) {
      const rect = rows.current.get(other)?.getBoundingClientRect();
      if (rect && rect.top + rect.height / 2 < y) index += 1;
    }
    const next = [...others];
    next.splice(index, 0, id);
    if (next.join("|") !== live.current.order.join("|")) apply(next);
  }, [apply]);

  // The listeners go on the window the moment the pointer goes down (not after a render), so a quick drag is never missed.
  const startDrag = (id: string) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || stop.current) return;
    const row = rows.current.get(id);
    if (!row) return;
    e.preventDefault();
    const rect = row.getBoundingClientRect();
    live.current.startOrder = live.current.order;
    live.current.pointerY = e.clientY;
    setMessage("");
    setHeld({ id, top: rect.top, left: rect.left, width: rect.width, height: rect.height, grabY: e.clientY - rect.top });
    document.body.style.userSelect = "none";
    document.body.style.cursor = "grabbing";

    const finish = (cancelled: boolean) => {
      stop.current?.();
      const { order: now, startOrder } = live.current;
      if (cancelled) {
        apply(startOrder);
        return;
      }
      if (now.join("|") !== startOrder.join("|")) {
        setMessage(`Moved to position ${now.indexOf(id) + 1} of ${now.length}.`);
        void persist(now, startOrder);
      }
    };
    const onMove = (ev: globalThis.PointerEvent) => {
      live.current.pointerY = ev.clientY;
      setHeld((h) => (h ? { ...h, top: ev.clientY - h.grabY } : h));
      placeAt(id, ev.clientY);
    };
    const onUp = () => finish(false);
    const onCancel = () => finish(true);
    const onKey = (ev: globalThis.KeyboardEvent) => {
      if (ev.key === "Escape") finish(true);
    };
    let frame = 0;
    const scroll = () => {
      const y = live.current.pointerY;
      const speed = y < EDGE ? -(EDGE - y) / 4 : y > window.innerHeight - EDGE ? (y - (window.innerHeight - EDGE)) / 4 : 0;
      if (speed !== 0) {
        window.scrollBy(0, Math.max(-24, Math.min(24, speed)));
        placeAt(id, y);
      }
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
    stop.current = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      setHeld(null);
      stop.current = null;
    };
  };

  const moveByKey = (id: string, label: string) => (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const from = order.indexOf(id);
    const to = from + (e.key === "ArrowUp" ? -1 : 1);
    if (from < 0 || to < 0 || to >= order.length) return;
    const next = [...order];
    next.splice(from, 1);
    next.splice(to, 0, id);
    refocus.current = id;
    apply(next);
    setMessage(`${label} moved to position ${to + 1} of ${order.length}.`);
    void persist(next, order);
  };

  const byId = new Map(items.map((i) => [i.id, i]));
  return (
    <>
      <ul className={className}>
        {order.map((id) => {
          const item = byId.get(id);
          if (!item) return null;
          const label = getLabel(item);
          const lifted = held?.id === id ? held : null;
          const handle = (
            <button
              type="button"
              ref={(el) => {
                if (el) handles.current.set(id, el);
                else handles.current.delete(id);
              }}
              aria-label={`Reorder ${label}. Drag it, or press the up or down arrow key.`}
              onPointerDown={startDrag(id)}
              onKeyDown={moveByKey(id, label)}
              style={{ touchAction: "none" }}
              className={`flex h-9 w-7 shrink-0 items-center justify-center rounded-md text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-primary ${lifted ? "cursor-grabbing" : "cursor-grab"}`}
            >
              <Icon name="grip" className="h-5 w-5" />
            </button>
          );
          // The wrapper stays in the page as the dashed gap; the inner box is the card, which floats while held.
          // Both are always there, so the card (and what was typed in it) is never rebuilt when a drag starts or ends.
          return (
            <li
              key={id}
              ref={(el) => {
                if (el) rows.current.set(id, el);
                else rows.current.delete(id);
              }}
              style={lifted ? { height: lifted.height } : undefined}
              className={lifted ? "rounded-md border-2 border-dashed border-primary/60 bg-primary/5" : undefined}
            >
              <div
                style={lifted ? { position: "fixed", top: lifted.top, left: lifted.left, width: lifted.width, zIndex: 60 } : undefined}
                className={lifted ? "rounded-md shadow-xl ring-2 ring-primary" : undefined}
              >
                {children(item, { handle, dragging: Boolean(lifted) })}
              </div>
            </li>
          );
        })}
      </ul>
      <p role="status" aria-live="polite" className="sr-only">{message}</p>
    </>
  );
}
