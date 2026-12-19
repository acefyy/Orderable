import { spawn } from "node:child_process";

const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";

function startProcess(name, script) {
  const child = spawn(npmCmd, ["run", script], {
    stdio: "inherit",
    shell: isWin,
  });

  child.on("exit", (code, signal) => {
    if (signal) {
      console.log(`[${name}] exited with signal ${signal}`);
    } else if (code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  return child;
}

const web = startProcess("web", "dev");
const worker = startProcess("worker", "worker");

function shutdown() {
  web.kill("SIGTERM");
  worker.kill("SIGTERM");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
