import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";

async function readCredentials() {
  if (!process.stdin.isTTY) throw new Error("Run this command in an interactive terminal.");

  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, callback) {
      if (hidden) callback();
      else process.stderr.write(chunk, encoding, callback);
    },
  });
  const terminal = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  terminal.on("SIGINT", () => terminal.close());
  const lines = terminal[Symbol.asyncIterator]();

  async function prompt(label, hide = false) {
    hidden = hide;
    process.stderr.write(label);
    const answer = await lines.next();
    if (hide || answer.done) process.stderr.write("\n");
    if (answer.done) throw new Error("Account setup cancelled.");
    return answer.value;
  }

  try {
    const username = (process.argv[2] ?? await prompt("Username: ")).trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(username)) {
      throw new Error("Use 3–32 letters, digits, periods, underscores, or hyphens. Start with a letter or digit.");
    }

    const password = await prompt("Password (hidden): ", true);
    if (password.length < 1 || password.length > 256) {
      throw new Error("Enter a password between 1 and 256 characters.");
    }
    if (password !== await prompt("Confirm password (hidden): ", true)) {
      throw new Error("Passwords do not match. Run the command again.");
    }

    return { username, password };
  } finally {
    terminal.close();
  }
}

try {
  const { username, password } = await readCredentials();
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64, { N: 65536, r: 8, p: 2, maxmem: 80 * 1024 * 1024 });
  console.log(`insert into klaro_private.moderation_accounts (username, password_hash)
values ('${username}', '${salt.toString("hex")}:${hash.toString("hex")}');`);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Could not prepare the moderator account.");
  process.exitCode = 1;
}
