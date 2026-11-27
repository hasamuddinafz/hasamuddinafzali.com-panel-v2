// Creates the API types. When the .NET SDK is available, the OpenAPI document is
// first rebuilt from the backend, so the types can never drift.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const admin = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const project = path.resolve(admin, "../backend/src/Afzali.WebApi");
const document = path.join(admin, "openapi.json");

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: admin,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const hasDotnet = spawnSync("dotnet", ["--version"], { stdio: "ignore" }).status === 0;

if (hasDotnet && existsSync(project) && !process.argv.includes("--skip-openapi")) {
  run("dotnet", ["run", "--project", project, "--no-launch-profile", "--", "openapi", document]);
}

run(path.join(admin, "node_modules/.bin/openapi-typescript"), [document, "-o", "src/api/schema.d.ts"]);
run(path.join(admin, "node_modules/.bin/prettier"), [
  "--write",
  "--log-level",
  "warn",
  "src/api/schema.d.ts",
]);
