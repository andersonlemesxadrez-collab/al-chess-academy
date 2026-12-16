const files = import.meta.glob('../assets/pieces/*/*.svg', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const map: Record<string, string> = {};
for (const [k, v] of Object.entries(files)) {
  const m = k.match(/pieces\/([^/]+)\/([^/]+)\.svg$/)!;
  map[`${m[1]}/${m[2]}`] = v;
}
/** p no formato FEN: 'K' branca, 'k' preta */
export const pieceUrl = (set: string, p: string) => map[`${set}/${p === p.toUpperCase() ? 'w' : 'b'}${p.toUpperCase()}`] ?? map[`cburnett/${p === p.toUpperCase() ? 'w' : 'b'}${p.toUpperCase()}`];
