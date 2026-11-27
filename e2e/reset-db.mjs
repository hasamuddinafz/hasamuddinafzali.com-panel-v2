// Starts the development database and creates an empty one for the end to end tests.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const compose = fileURLToPath(new URL("../../docker-compose.dev.yml", import.meta.url));
const run = (...args) => execFileSync("docker", ["compose", "-f", compose, ...args], { stdio: "inherit" });
const sql = (statement) =>
  run("exec", "-T", "db", "psql", "-q", "-U", "afzali", "-d", "postgres", "-c", statement);

run("up", "-d", "--wait");
sql("DROP DATABASE IF EXISTS afzali_e2e WITH (FORCE)");
sql("CREATE DATABASE afzali_e2e");
