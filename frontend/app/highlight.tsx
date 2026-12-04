import type { ReactNode } from "react";

const KEYWORDS = new Set(
  ("if else for while do switch case default break continue return goto sizeof typedef " +
    "struct union enum static extern const volatile register inline restrict auto").split(" "),
);
const TYPES = new Set(
  "void char short int long float double signed unsigned _Bool bool FILE".split(" "),
);
const CONSTANTS = new Set(["NULL", "true", "false", "EOF"]);

const TOKEN = new RegExp(
  [
    String.raw`(?<comment>\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$(?![\s\S])))`,
    String.raw`(?<string>"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|(?<=#[ \t]*include[ \t]*)<[^>\n]*>)`,
    String.raw`(?<preproc>^[ \t]*#[ \t]*\w*)`,
    String.raw`(?<number>\b\d[\w.]*|\.\d[\w.]*)`,
    String.raw`(?<ident>[A-Za-z_]\w*)`,
  ].join("|"),
  "gm",
);

const CALL = /^\s*\(/;

const CLASS = {
  comment: "text-zinc-500 italic",
  string: "text-amber-300",
  preproc: "text-rose-400",
  number: "text-orange-300",
  keyword: "text-fuchsia-400",
  type: "text-sky-400",
  constant: "text-orange-300",
  call: "text-emerald-300",
};

function classify(g: Record<string, string | undefined>, isCall: boolean): string | undefined {
  if (g.comment) return CLASS.comment;
  if (g.string) return CLASS.string;
  if (g.preproc) return CLASS.preproc;
  if (g.number) return CLASS.number;
  const id = g.ident!;
  if (KEYWORDS.has(id)) return CLASS.keyword;
  if (TYPES.has(id) || id.endsWith("_t")) return CLASS.type;
  if (CONSTANTS.has(id)) return CLASS.constant;
  if (isCall) return CLASS.call;
}

export function highlightC(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of code.matchAll(TOKEN)) {
    const end = m.index + m[0].length;
    const cls = classify(m.groups!, CALL.test(code.slice(end, end + 64)));
    if (!cls) continue;
    if (m.index > last) out.push(code.slice(last, m.index));
    out.push(<span key={m.index} className={cls}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  out.push(code.slice(last));
  return out;
}
