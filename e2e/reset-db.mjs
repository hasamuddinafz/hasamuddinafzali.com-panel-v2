// Starts the development database and creates an empty one for the end to end tests.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const panel = fileURLToPath(new URL("..", import.meta.url));
// The API repository, next to this one unless API_DIR says otherwise.
const compose = path.resolve(panel, process.env.API_DIR ?? "../api", "docker-compose.dev.yml");
const run = (...args) => execFileSync("docker", ["compose", "-f", compose, ...args], { stdio: "inherit" });
const sql = (statement) =>
  run("exec", "-T", "db", "psql", "-q", "-U", "afzali", "-d", "postgres", "-c", statement);

run("up", "-d", "--wait");
sql("DROP DATABASE IF EXISTS afzali_e2e WITH (FORCE)");
sql("CREATE DATABASE afzali_e2e");
