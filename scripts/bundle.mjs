import { readFileSync } from 'node:fs';
// Puts modules from src/ into one plain script. Each keeps its own scope; M holds what they export.
export function bundle(names, tail) {
  const parts = names.map(f => {
    const code = readFileSync(`src/${f}`, 'utf8'), id = f.replace(/\.m?js$/, '');
    const body = code.replace(/^import \{([^}]+)\} from '\.\/(.+?)\.m?js';$/gm, (_, what, from) => `const {${what}} = M['${from}'];`).replace(/^export (?=(async )?function|const|class)/gm, '');
    return `M['${id}'] = (() => {\n${body}\nreturn { ${[...code.matchAll(/^export (?:async function|function|const|class) (\w+)/gm)].map(m => m[1]).join(', ')} };\n})();`;
  });
  return `{\nconst M = {};\n${parts.join('\n')}\n${tail}}\n`;
}
