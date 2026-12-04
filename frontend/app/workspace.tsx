"use client";

import {
  Fragment,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { highlightC } from "./highlight";
import { half, layout, move, setRatio, sideOf, type Rect, type Side, type Tree } from "./tiling";

const SAMPLE = `#include <stdio.h>

int main(void) {
    printf("Hello, world!\\n");
    return 0;
}
`;

const GAP = 4;

const place = (r: Rect, g = GAP) => ({
  left: `calc(${r.x * 100}% + ${g}px)`,
  top: `calc(${r.y * 100}% + ${g}px)`,
  width: `calc(${r.w * 100}% - ${2 * g}px)`,
  height: `calc(${r.h * 100}% - ${2 * g}px)`,
});

function Editor({ code, setCode }: { code: string; setCode: (s: string) => void }) {
  const gutter = useRef<HTMLDivElement>(null);
  const hl = useRef<HTMLPreElement>(null);
  const lines = code.split("\n").length;

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const t = e.currentTarget;
    const { selectionStart: s, selectionEnd: end } = t;
    setCode(code.slice(0, s) + "    " + code.slice(end));
    requestAnimationFrame(() => (t.selectionStart = t.selectionEnd = s + 4));
  }

  return (
    <div className="flex h-full bg-zinc-950 font-mono text-sm leading-5">
      <div ref={gutter} className="overflow-hidden bg-zinc-900 px-2 py-2 text-right text-zinc-600 select-none">
        {Array.from({ length: lines }, (_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>
      <div className="relative min-w-0 flex-1">
        <pre
          ref={hl}
          aria-hidden
          className="pointer-events-none absolute inset-0 m-0 overflow-hidden p-2 whitespace-pre text-zinc-100"
        >
          {highlightC(code)}
          {"\n"}
        </pre>
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={onKeyDown}
          onScroll={(e) => {
            const { scrollTop, scrollLeft } = e.currentTarget;
            if (gutter.current) gutter.current.scrollTop = scrollTop;
            if (hl.current) Object.assign(hl.current, { scrollTop, scrollLeft });
          }}
          spellCheck={false}
          wrap="off"
          className="absolute inset-0 h-full w-full resize-none bg-transparent p-2 text-transparent caret-zinc-100 outline-none selection:bg-sky-500/30"
        />
      </div>
    </div>
  );
}

const HELP = [
  ["help", "show this message"],
  ["clear", "clear the screen"],
];

function Shell() {
  const [lines, setLines] = useState<ReactNode[]>([<span key="welcome" className="text-zinc-500">Type &quot;help&quot; for commands.</span>]);
  const [input, setInput] = useState("");
  const end = useRef<HTMLDivElement>(null);

  function run(cmd: string) {
    const out: ReactNode[] = [<><span className="text-sky-400">$ </span><span className="text-zinc-100">{cmd}</span></>];
    switch (cmd.trim()) {
      case "":
        break;
      case "help":
        out.push(
          <div className="grid grid-cols-[auto_1fr] gap-x-4">
            {HELP.map(([name, desc]) => (
              <Fragment key={name}>
                <span className="text-emerald-300">{name}</span>
                <span className="text-zinc-400">{desc}</span>
              </Fragment>
            ))}
          </div>,
        );
        break;
      case "clear":
        setLines([]);
        return;
      default:
        out.push(<span className="text-red-400">{cmd.split(" ")[0]}: command not found</span>);
    }
    setLines((l) => [...l, ...out]);
    requestAnimationFrame(() => end.current?.scrollIntoView());
  }

  return (
    <div
      className="h-full overflow-auto bg-zinc-950 p-2 font-mono text-sm leading-5 text-zinc-300"
      onClick={(e) => e.currentTarget.querySelector("input")?.focus()}
    >
      {lines.map((l, i) => (
        <div key={i} className="whitespace-pre-wrap">{l}</div>
      ))}
      <div ref={end} className="flex">
        <span className="text-sky-400">$&nbsp;</span>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              run(input);
              setInput("");
            }
          }}
          spellCheck={false}
          className="flex-1 bg-transparent text-zinc-100 caret-sky-400 outline-none"
        />
      </div>
    </div>
  );
}

export function Workspace() {
  const [code, setCode] = useState(SAMPLE);
  const [tree, setTree] = useState<Tree>({ dir: "row", ratio: 0.55, a: { id: "editor" }, b: { id: "shell" } });
  const [active, setActive] = useState("editor");
  const [drag, setDrag] = useState<{ id: string; target?: { id: string; side: Side } } | null>(null);
  const [resizing, setResizing] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { tiles, splits } = layout(tree);

  const windows: Record<string, { title: ReactNode; body: ReactNode }> = {
    editor: {
      title: <><span className="text-zinc-500">Editing </span>main.c</>,
      body: <Editor code={code} setCode={setCode} />
    },
    shell: {
      title: "Shell",
      body: <Shell />
    },
  };

  function point(e: PointerEvent) {
    const b = root.current!.getBoundingClientRect();
    return { x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height };
  }

  function dragMove(e: PointerEvent, id: string) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { x, y } = point(e);
    const hit = Object.entries(tiles).find(
      ([, r]) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h,
    );
    const target = hit && hit[0] !== id ? { id: hit[0], side: sideOf(hit[1], x, y) } : undefined;
    setDrag({ id, target });
  }

  function dragEnd() {
    if (drag?.target) setTree((t) => move(t, drag.id, drag.target!.id, drag.target!.side));
    setDrag(null);
  }

  return (
    <main className="h-screen w-screen overflow-hidden bg-zinc-950">
      <div ref={root} className="absolute inset-1">
        {Object.keys(windows).map((id) => (
          <section
            key={id}
            onPointerDownCapture={() => setActive(id)}
            className={`absolute flex flex-col overflow-hidden rounded border bg-zinc-900 ${resizing ? "" : "transition-all duration-150"
              } ${active === id ? "border-sky-500" : "border-zinc-700"} ${drag?.id === id ? "opacity-50" : ""
              }`}
            style={place(tiles[id])}
          >
            <header
              className="cursor-move select-none border-b border-zinc-700 bg-zinc-800 px-3 py-1 text-sm text-zinc-100"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag({ id });
              }}
              onPointerMove={(e) => dragMove(e, id)}
              onPointerUp={dragEnd}
              onPointerCancel={() => setDrag(null)}
            >
              {windows[id].title}
            </header>
            <div className="min-h-0 flex-1">{windows[id].body}</div>
          </section>
        ))}

        {splits.map(({ path, dir, rect: r, ratio }) => (
          <div
            key={path}
            className={`absolute z-10 ${dir === "row" ? "cursor-col-resize" : "cursor-row-resize"}`}
            style={
              dir === "row"
                ? { left: `calc(${(r.x + r.w * ratio) * 100}% - ${GAP}px)`, width: 2 * GAP, ...vert(r) }
                : { top: `calc(${(r.y + r.h * ratio) * 100}% - ${GAP}px)`, height: 2 * GAP, ...horiz(r) }
            }
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setResizing(true);
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const p = point(e);
              const f = dir === "row" ? (p.x - r.x) / r.w : (p.y - r.y) / r.h;
              setTree((t) => setRatio(t, path, Math.min(0.9, Math.max(0.1, f))));
            }}
            onPointerUp={() => setResizing(false)}
            onPointerCancel={() => setResizing(false)}
          />
        ))}

        {drag?.target && (
          <div
            className="pointer-events-none absolute z-20 rounded border-2 border-sky-500 bg-sky-500/20"
            style={place(half(tiles[drag.target.id], drag.target.side))}
          />
        )}
      </div>
    </main>
  );
}

const vert = (r: Rect) => ({ top: `calc(${r.y * 100}% + ${GAP}px)`, height: `calc(${r.h * 100}% - ${2 * GAP}px)` });
const horiz = (r: Rect) => ({ left: `calc(${r.x * 100}% + ${GAP}px)`, width: `calc(${r.w * 100}% - ${2 * GAP}px)` });
