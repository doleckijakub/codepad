export type Side = "left" | "right" | "top" | "bottom";
export type Tree = { id: string } | { dir: "row" | "col"; ratio: number; a: Tree; b: Tree };
export type Rect = { x: number; y: number; w: number; h: number };
export type Split = { path: string; dir: "row" | "col"; rect: Rect; ratio: number };

export function layout(
  t: Tree,
  r: Rect = { x: 0, y: 0, w: 1, h: 1 },
  path = "",
  out: { tiles: Record<string, Rect>; splits: Split[] } = { tiles: {}, splits: [] },
) {
  if ("id" in t) {
    out.tiles[t.id] = r;
    return out;
  }
  const { dir, ratio } = t;
  const a = dir === "row" ? { ...r, w: r.w * ratio } : { ...r, h: r.h * ratio };
  const b =
    dir === "row"
      ? { ...r, x: r.x + a.w, w: r.w - a.w }
      : { ...r, y: r.y + a.h, h: r.h - a.h };
  out.splits.push({ path, dir, rect: r, ratio });
  layout(t.a, a, path + "a", out);
  layout(t.b, b, path + "b", out);
  return out;
}

export function setRatio(t: Tree, path: string, ratio: number): Tree {
  if ("id" in t) return t;
  if (path === "") return { ...t, ratio };
  const [head, rest] = [path[0] as "a" | "b", path.slice(1)];
  return { ...t, [head]: setRatio(t[head], rest, ratio) };
}

function remove(t: Tree, id: string): Tree | null {
  if ("id" in t) return t.id === id ? null : t;
  const a = remove(t.a, id);
  const b = remove(t.b, id);
  if (!a) return b;
  if (!b) return a;
  return { ...t, a, b };
}

function insert(t: Tree, target: string, id: string, side: Side): Tree {
  if ("id" in t) {
    if (t.id !== target) return t;
    const first = side === "left" || side === "top";
    return {
      dir: side === "left" || side === "right" ? "row" : "col",
      ratio: 0.5,
      a: first ? { id } : t,
      b: first ? t : { id },
    };
  }
  return { ...t, a: insert(t.a, target, id, side), b: insert(t.b, target, id, side) };
}

export function move(t: Tree, id: string, target: string, side: Side): Tree {
  if (id === target) return t;
  const rest = remove(t, id);
  return rest ? insert(rest, target, id, side) : t;
}

export function sideOf(r: Rect, x: number, y: number): Side {
  const px = (x - r.x) / r.w;
  const py = (y - r.y) / r.h;
  const d = { left: px, right: 1 - px, top: py, bottom: 1 - py };
  return (Object.keys(d) as Side[]).reduce((m, k) => (d[k] < d[m] ? k : m));
}

export function half(r: Rect, side: Side): Rect {
  switch (side) {
    case "left": return { ...r, w: r.w / 2 };
    case "right": return { ...r, x: r.x + r.w / 2, w: r.w / 2 };
    case "top": return { ...r, h: r.h / 2 };
    case "bottom": return { ...r, y: r.y + r.h / 2, h: r.h / 2 };
  }
}
