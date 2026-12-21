import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_DIRS = ['src', 'server'];
const SECRET_PATTERNS = [
  { name: 'AWS Access Key', rx: /AKIA[0-9A-Z]{16}/ },
  { name: 'Private Key Block', rx: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'GitHub Token', rx: /gh[pousr]_[A-Za-z0-9_]{36,}/ },
  { name: 'Generic Hardcoded API Secret', rx: /(api_secret|jwt_secret|session_secret)\s*[:=]\s*['"][^'"]{16,}['"]/i },
];

const FORBIDDEN_PATTERNS = [
  { name: 'eval() call', rx: /\beval\s*\(/ },
  { name: 'Math.random() in appointment slots', rx: /Math\.random\(\)\s*>\s*0\.3/ },
];

let issues = 0;

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (/\.(ts|js|mjs|html|scss|css|env)$/i.test(entry.name)) {
      const content = fs.readFileSync(full, 'utf8');
      const rel = path.relative(ROOT, full);
      for (const p of SECRET_PATTERNS) {
        if (p.rx.test(content)) {
          console.error(`[SECRET] ${p.name} detected in ${rel}`);
          issues++;
        }
      }
      for (const p of FORBIDDEN_PATTERNS) {
        if (p.rx.test(content)) {
          console.error(`[LINT] ${p.name} detected in ${rel}`);
          issues++;
        }
      }
    }
  }
}

for (const d of SCAN_DIRS) {
  walk(path.join(ROOT, d));
}

if (issues > 0) {
  console.error(`Static lint & secret scan failed with ${issues} issue(s).`);
  process.exit(1);
}
console.log('Static lint & secret scan passed (0 issues).');
