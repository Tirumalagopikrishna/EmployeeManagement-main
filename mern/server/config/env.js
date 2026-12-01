import * as fs from "node:fs";

const envFileUrl = new URL("../config.env", import.meta.url);

/**
 * Load key=value pairs from mern/server/config.env for local development.
 * Existing process.env values (such as Render or CI variables) take precedence.
 */
export function loadLocalEnv() {
  if (!fs.existsSync(envFileUrl)) {
    return;
  }

  const raw = fs.readFileSync(envFileUrl, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadLocalEnv();
