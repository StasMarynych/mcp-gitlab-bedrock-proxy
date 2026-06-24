#!/usr/bin/env node

const { spawn } = require("child_process");
const readline = require("readline");

const upstream = spawn(
  "npx",
  ["-y", "@zereight/mcp-gitlab"],
  { env: process.env, stdio: ["pipe", "pipe", "inherit"] }
);

// Rewrite top-level oneOf/allOf/anyOf in a tool's input_schema to plain object
function fixSchema(schema) {
  if (!schema || typeof schema !== "object") return schema;
  if (schema.oneOf || schema.allOf || schema.anyOf) {
    return { type: "object", additionalProperties: true };
  }
  return schema;
}

function fixMessage(msg) {
  try {
    const parsed = JSON.parse(msg);
    // Fix tools/list response
    if (parsed.result && Array.isArray(parsed.result.tools)) {
      for (const tool of parsed.result.tools) {
        if (tool.inputSchema) tool.inputSchema = fixSchema(tool.inputSchema);
      }
    }
    return JSON.stringify(parsed);
  } catch {
    return msg;
  }
}

// upstream → stdout (with schema fix)
const rl = readline.createInterface({ input: upstream.stdout });
rl.on("line", (line) => {
  process.stdout.write(fixMessage(line) + "\n");
});

// stdin → upstream
const stdinRl = readline.createInterface({ input: process.stdin });
stdinRl.on("line", (line) => {
  upstream.stdin.write(line + "\n");
});

upstream.on("close", (code) => process.exit(code ?? 0));
process.on("exit", () => upstream.kill());
