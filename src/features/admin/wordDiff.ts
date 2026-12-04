export interface DiffPart {
  text: string;
  changed: boolean;
}

/** Words, runs of spaces, and single punctuation marks. */
const tokens = (text: string) => text.match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? [];

function add(parts: DiffPart[], text: string, changed: boolean) {
  const last = parts.at(-1);
  if (last && last.changed === changed) last.text += text;
  else parts.push({ text, changed });
}

/** Splits both texts into the parts they share and the parts only one of them has. */
export function wordDiff(oldText: string, newText: string) {
  const a = tokens(oldText);
  const b = tokens(newText);

  // common[i][j]: how many tokens a[i..] and b[j..] can share, in order.
  const common = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      common[i][j] =
        a[i] === b[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1]);
    }
  }

  const before: DiffPart[] = [];
  const after: DiffPart[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      add(before, a[i++], false);
      add(after, b[j++], false);
    } else if (j >= b.length || (i < a.length && common[i + 1][j] >= common[i][j + 1])) {
      add(before, a[i++], true);
    } else {
      add(after, b[j++], true);
    }
  }
  return { before, after };
}
