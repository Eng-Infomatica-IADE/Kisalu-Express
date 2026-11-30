/**
 * Divide um ficheiro .sql em instruções, respeitando "DELIMITER $$" (triggers),
 * que é um comando do cliente mysql e não SQL.
 * Regra dos ficheiros: um comentário nunca fica na mesma linha a seguir a um ";".
 */
export function dividirSql(sql: string): string[] {
  const out: string[] = [];
  let delim = ';';
  let buf: string[] = [];
  for (const line of sql.split(/\r?\n/)) {
    const t = line.trim();
    if (!buf.length && (t === '' || t.startsWith('--'))) continue;
    const m = t.match(/^DELIMITER\s+(\S+)$/i);
    if (m) { delim = m[1]; continue; }
    buf.push(line);
    if (t.endsWith(delim)) {
      const stmt = buf.join('\n').trim();
      out.push(stmt.slice(0, stmt.length - delim.length).trim());
      buf = [];
    }
  }
  if (buf.join('').trim()) out.push(buf.join('\n').trim());
  return out;
}
