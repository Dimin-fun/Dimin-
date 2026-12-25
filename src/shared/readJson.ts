export function readJson(bytes: Uint8Array) {
  const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  const value: unknown = JSON.parse(text);
  // JSON.parse keeps only the last value of a repeated property. Check every
  // object in the already syntax-checked stream, including escaped field names.
  const scopes: Set<string>[] = [];
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}]/g)) {
    if (token === "{") {
      if (scopes.length >= 2) throw new Error("Unexpected nested metadata object");
      scopes.push(new Set());
    } else if (token === "}") scopes.pop();
    else if (token.endsWith(":")) {
      const key = JSON.parse(token.slice(0, -1));
      const scope = scopes.at(-1);
      if (!scope || scope.has(key)) throw new Error("Repeated metadata key");
      scope.add(key);
    }
  }

  return value;
}
