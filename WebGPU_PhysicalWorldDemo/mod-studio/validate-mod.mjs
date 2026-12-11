// mod-studio/validate-mod.mjs — Zero-Dependency CLI Dry-Run Validator & 60 FPS Budget Auditor for `.wfmod.json`
// Used by developers, CI, and Cindy Skill `wf-mod-authoring` to guarantee every Mod passes WF.ModAPI before hot-reload!
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const ModAPI = require(path.resolve(__dirname, '../core/mod-api.js'));

const args = process.argv.slice(2);
if (args.includes('--capabilities') || args.includes('--caps')) {
  console.log(JSON.stringify(ModAPI.getCapabilities(), null, 2));
  process.exit(0);
}

const fileArg = args[0];
if (!fileArg) {
  console.error('Usage: node mod-studio/validate-mod.mjs <path-to-mod.wfmod.json> | --capabilities');
  process.exit(2);
}

const absPath = path.resolve(process.cwd(), fileArg);
if (!fs.existsSync(absPath)) {
  console.error(JSON.stringify({ ok: false, error: `File not found: ${absPath}` }, null, 2));
  process.exit(1);
}

try {
  const raw = fs.readFileSync(absPath, 'utf8');
  const pack = JSON.parse(raw);
  const ops = ModAPI.packToOps(pack);
  const validation = ModAPI.validateOps(ops);
  const evaluation = ModAPI.evaluateMod(pack);

  const report = {
    ok: validation.ok,
    file: absPath,
    modId: pack.modId || pack.id || path.basename(absPath, '.wfmod.json'),
    modName: pack.modName || pack.name || 'Unnamed Mod',
    opsCount: ops.length,
    errors: validation.errors,
    warnings: validation.warnings,
    budgetReport: validation.budgetReport,
    evaluation,
  };
  console.log(JSON.stringify(report, null, 2));
  process.exit(validation.ok ? 0 : 1);
} catch (err) {
  console.error(JSON.stringify({ ok: false, error: err.message }, null, 2));
  process.exit(1);
}
