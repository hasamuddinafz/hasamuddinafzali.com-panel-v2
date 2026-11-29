// Checks the writing and colour rules of the project:
// no em dash, en dash or double hyphen in visible text, and no orange or purple.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const DASHES = /[\u2013\u2014]/;

/** Hue ranges that are not allowed, in degrees. */
const FORBIDDEN = [
  { name: "orange", from: 15, to: 45 },
  { name: "purple", from: 260, to: 320 },
];
/** Colours with less chroma than this look grey or off white, so their hue does not count. */
const MIN_CHROMA = 0.15;
const COLOUR_WORDS =
  /\b(?:bg|text|border|fill|stroke|ring|outline|from|via|to|accent|decoration)-(?:orange|purple|violet|fuchsia|indigo)\b|(?:color|background|fill|stroke)\s*[:=]\s*["']?(?:orange|darkorange|purple|violet|orchid|indigo|rebeccapurple)\b/i;

export function hueAndChroma(r, g, b) {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z);
  const chroma = max - Math.min(x, y, z);
  if (chroma === 0) return { hue: 0, chroma };
  const sector =
    max === x ? ((y - z) / chroma + 6) % 6 : max === y ? (z - x) / chroma + 2 : (x - y) / chroma + 4;
  return { hue: sector * 60, chroma };
}

function hslToRgb(h, s, l) {
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [f(0), f(8), f(4)];
}

export function findColourProblems(text) {
  const problems = [];
  const report = (value, [r, g, b]) => {
    const { hue, chroma } = hueAndChroma(r, g, b);
    if (chroma < MIN_CHROMA) return;
    const bad = FORBIDDEN.find((range) => hue >= range.from && hue <= range.to);
    if (bad) problems.push(`${value} is ${bad.name} (hue ${Math.round(hue)})`);
  };

  for (const [value, hex] of text.matchAll(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g)) {
    const full = hex.length < 6 ? [...hex].map((c) => c + c).join("") : hex;
    report(
      value,
      [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)),
    );
  }
  for (const [value, r, g, b] of text.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)[^)]*\)/g)) {
    report(value, [Number(r), Number(g), Number(b)]);
  }
  for (const [value, h, s, l] of text.matchAll(
    /hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%[^)]*\)/g,
  )) {
    report(value, hslToRgb(Number(h), Number(s) / 100, Number(l) / 100));
  }
  const word = COLOUR_WORDS.exec(text);
  if (word) problems.push(`"${word[0]}" names a colour that is not allowed`);

  return problems;
}

/** CSS variable names are code, so they are removed before looking for double hyphens. */
export function findTextProblems(text) {
  const visible = text.replace(/var\(\s*--[\w-]+/g, "").replace(/^\s*--[a-z][\w-]*\s*$/g, "");
  const problems = [];
  if (DASHES.test(visible)) problems.push("contains an em dash or en dash");
  // A command line flag or a front matter marker on its own is code.
  const isCode = /^--[a-z][\w-]*(=.*)?$/i.test(visible) || visible === "---";
  if (visible.includes("--") && !isCode) problems.push("contains a double hyphen");
  return problems;
}

function files(folder, extensions, skip = /node_modules|[\\/](bin|obj|Migrations|dist)[\\/]/) {
  const result = [];
  const walk = (current) => {
    for (const name of readdirSync(current)) {
      const full = path.join(current, name);
      if (skip.test(full + path.sep)) continue;
      if (statSync(full).isDirectory()) walk(full);
      else if (extensions.some((x) => name.endsWith(x))) result.push(full);
    }
  };
  walk(folder);
  return result;
}

function typescriptTexts(ts, file, source) {
  const texts = [];
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const visit = (node) => {
    if (
      ts.isStringLiteralLike(node) ||
      ts.isJsxText(node) ||
      node.kind === ts.SyntaxKind.TemplateHead ||
      node.kind === ts.SyntaxKind.TemplateMiddle ||
      node.kind === ts.SyntaxKind.TemplateTail
    ) {
      texts.push({ text: node.text, line: tree.getLineAndCharacterOfPosition(node.getStart()).line + 1 });
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return texts;
}

async function main() {
  const require = createRequire(pathToFileURL(path.join(root, "package.json")));
  const ts = require("typescript");
  const failures = [];
  const add = (file, line, problem) => failures.push(`${path.relative(root, file)}:${line} ${problem}`);

  const admin = root;
  const adminFiles = [
    ...files(path.join(admin, "src"), [".ts", ".tsx", ".css"]),
    ...files(path.join(admin, "public"), [".js", ".svg", ".txt"]),
    path.join(admin, "index.html"),
    path.join(admin, "nginx.conf"),
  ].filter((file) => !/schema\.d\.ts$|routeTree\.gen\.ts$|\.test\.tsx?$/.test(file) && safeExists(file));

  for (const file of adminFiles) {
    const source = readFileSync(file, "utf8");

    source.split("\n").forEach((line, index) => {
      findColourProblems(line).forEach((problem) => add(file, index + 1, problem));
      if (DASHES.test(line)) add(file, index + 1, "contains an em dash or en dash");
    });

    if (/\.tsx?$/.test(file)) {
      for (const { text, line } of typescriptTexts(ts, file, source)) {
        findTextProblems(text).forEach((problem) => add(file, line, problem));
      }
    }

    if (file.endsWith(".html")) {
      const visible = source.replace(/<!--[\s\S]*?-->/g, "").replace(/<!doctype[^>]*>/i, "");
      findTextProblems(visible).forEach((problem) => add(file, 1, problem));
    }
  }

  if (failures.length > 0) {
    console.error(failures.join("\n"));
    console.error(`\n${failures.length} content problem(s) found.`);
    process.exit(1);
  }

  console.log(`Content check passed: ${adminFiles.length} files follow the rules.`);
}

function safeExists(file) {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
