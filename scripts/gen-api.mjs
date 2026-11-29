// Creates the API types. When the API repository is next to this one, its OpenAPI document
// is read first, so the types can never drift. Set API_DIR if it is somewhere else.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const api = path.resolve(root, process.env.API_DIR ?? "../api");
const document = path.join(root, "openapi.json");
const project = path.join(api, "src/Afzali.WebApi");

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const hasDotnet = spawnSync("dotnet", ["--version"], { stdio: "ignore" }).status === 0;

if (hasDotnet && existsSync(project)) {
  run("dotnet", ["run", "--project", project, "--no-launch-profile", "--", "openapi", document]);
} else if (existsSync(path.join(api, "openapi.json"))) {
  copyFileSync(path.join(api, "openapi.json"), document);
} else {
  console.log("The API repository was not found, so the saved openapi.json is used.");
}

run(path.join(root, "node_modules/.bin/openapi-typescript"), [document, "-o", "src/api/schema.d.ts"]);
run(path.join(root, "node_modules/.bin/prettier"), ["--write", "--log-level", "warn", "src/api/schema.d.ts"]);
