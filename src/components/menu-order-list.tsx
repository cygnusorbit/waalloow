"use client";
import { useState, useTransition } from "react";
import { saveMenuOrderAction } from "@/core/menu/order-action";

type Item = { key: string; label: string; group: string };

export function MenuOrderList({ surface, initial }: { surface: "app" | "admin"; initial: Item[] }) {
  const [items, setItems] = useState(initial);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [saved, setSaved] = useState<string>("");
  const [pending, start] = useTransition();

  const persist = (next: Item[]) => {
    setItems(next);
    setSaved("");
    start(async () => {
      try {
        await saveMenuOrderAction(surface, next.map((i) => i.key));
        setSaved("Saved");
      } catch {
        setSaved("Could not save. Try again.");
      }
    });
  };

  const move = (key: string, delta: number) => {
    const from = items.findIndex((i) => i.key === key);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= items.length) return;
    const next = [...items];
    const [it] = next.splice(from, 1);
    if (it) next.splice(to, 0, it);
    persist(next);
  };

  const drop = (targetKey: string) => {
    if (!dragKey || dragKey === targetKey) return;
    const from = items.findIndex((i) => i.key === dragKey);
    const to = items.findIndex((i) => i.key === targetKey);
    const next = [...items];
    const [it] = next.splice(from, 1);
    if (it) next.splice(to, 0, it);
    setDragKey(null);
    persist(next);
  };

  return (
    <div>
      <ul className="max-w-md divide-y divide-neutral-200 rounded-lg border border-neutral-200">
        {items.map((i) => (
          <li
            key={i.key}
            draggable
            onDragStart={() => setDragKey(i.key)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => drop(i.key)}
            className={`flex cursor-grab items-center justify-between gap-2 p-3 text-sm ${dragKey === i.key ? "opacity-50" : ""}`}
          >
            <span><span aria-hidden="true">⠿ </span>{i.label} <span className="text-neutral-400">· {i.group}</span></span>
            <span className="flex gap-1">
              <button type="button" aria-label={`Move ${i.label} up`} onClick={() => move(i.key, -1)} className="rounded border border-neutral-300 px-2 hover:bg-neutral-100">↑</button>
              <button type="button" aria-label={`Move ${i.label} down`} onClick={() => move(i.key, 1)} className="rounded border border-neutral-300 px-2 hover:bg-neutral-100">↓</button>
            </span>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="mt-2 h-5 text-sm text-neutral-500">{pending ? "Saving…" : saved}</p>
    </div>
  );
}
