// Only public/ is deployed to Cloudflare Pages. Deploying the repo root served
// every tracked file (SQL dumps with member data, .gs sources, configs), so this
// guards both the deploy target and what is allowed inside public/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const PUBLIC_ROOT = path.join(REPO_ROOT, "public");
const ALLOWED = /\.(html|css|js|png|jpe?g|svg|ico|webp|gif)$|^_headers$/;

// Walks the folder as wrangler uploads it (untracked files too). Finder's .DS_Store is skipped;
// symlinks are listed as-is so the allow-list below rejects them.
function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.name !== ".DS_Store")
    .flatMap((entry) =>
      entry.isDirectory() ? listFiles(path.join(dir, entry.name)) : [{ file: path.join(dir, entry.name), link: entry.isSymbolicLink() }]
    );
}

test("public/ holds only site files (no SQL, .gs, docs or configs)", () => {
  const blocked = listFiles(PUBLIC_ROOT)
    .filter(({ file, link }) => link || !ALLOWED.test(path.basename(file)))
    .map(({ file }) => path.relative(PUBLIC_ROOT, file));
  assert.deepEqual(blocked, [], `Not site files, keep them out of public/: ${blocked.join(", ")}`);
});

test("public/ has the entry pages the middleware and links rely on", () => {
  const files = listFiles(PUBLIC_ROOT).map(({ file }) => path.relative(PUBLIC_ROOT, file));
  for (const page of ["index.html", "admin.html", "razorpay-checkout.js", "v2/index.html", "v2/give-flow.html", "_headers"]) {
    assert.ok(files.includes(page), `public/${page} is missing`);
  }
});

test("wrangler.jsonc output dir is public/ and Functions stay in the repo root", () => {
  const wrangler = readFileSync(path.join(REPO_ROOT, "wrangler.jsonc"), "utf8");
  assert.match(wrangler, /"pages_build_output_dir": "public"/);
  // wrangler pages deploy compiles ./functions from the working directory (repo root), not from public/.
  assert.ok(existsSync(path.join(REPO_ROOT, "functions", "_middleware.js")), "functions/ must stay at the repo root");
  assert.ok(!existsSync(path.join(PUBLIC_ROOT, "functions")), "functions/ inside public/ would be served as files");
});
