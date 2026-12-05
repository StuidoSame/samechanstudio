import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

function endpoint(process) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Firefox BiDi startup timed out")), 20_000);
    process.once("error", reject);
    process.once("exit", code => reject(new Error(`Firefox exited before BiDi startup (${code})`)));
    process.stderr.on("data", data => {
      const address = String(data).match(/WebDriver BiDi listening on (ws:\/\/127\.0\.0\.1:\d+)/i)?.[1];
      if (address) {
        clearTimeout(timer);
        resolve(address + "/session");
      }
    });
  });
}

export async function launchInstalledFirefox(profile) {
  const candidates = [
    process.env.FIREFOX_BINARY,
    process.platform === "win32" ? resolve(process.env.ProgramFiles || "C:/Program Files", "Mozilla Firefox/firefox.exe")
      : process.platform === "darwin" ? "/Applications/Firefox.app/Contents/MacOS/firefox" : "/usr/bin/firefox",
  ];
  const executable = candidates.find(path => path && existsSync(path));
  assert.ok(executable, "Set FIREFOX_BINARY to an installed Firefox; this fixture never downloads a browser");
  await writeFile(resolve(profile, "user.js"), [
    'user_pref("browser.startup.page",0);', 'user_pref("app.update.enabled",false);',
    'user_pref("toolkit.telemetry.enabled",false);', 'user_pref("network.captive-portal-service.enabled",false);',
    'user_pref("browser.shell.checkDefaultBrowser",false);',
  ].join("\n"));
  const child = spawn(executable, ["--headless", "--no-remote", "--profile", profile, "--remote-debugging-port", "0"], { windowsHide: true });
  const exited = once(child, "exit");
  let socket;
  try {
    socket = new WebSocket(await endpoint(child));
    await once(socket, "open");
    let nextId = 0;
    const pending = new Map();
    const logs = new Map();
    socket.addEventListener("message", ({ data }) => {
      const message = JSON.parse(data);
      if (message.method === "log.entryAdded" && message.params.type === "javascript") {
        logs.get(message.params.source.context)?.(new Error(message.params.text));
      }
      const request = pending.get(message.id);
      if (!request) return;
      clearTimeout(request.timer);
      pending.delete(message.id);
      if (message.type === "success") request.resolve(message.result);
      else request.reject(new Error(`${request.method}: ${message.error} ${message.message}`));
    });
    socket.addEventListener("close", () => {
      for (const request of pending.values()) {
        clearTimeout(request.timer);
        request.reject(new Error(`${request.method}: Firefox BiDi connection closed`));
      }
      pending.clear();
    });
    function command(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++nextId;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`${method} timed out`));
        }, 30_000);
        pending.set(id, { resolve, reject, timer, method });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
    const { capabilities } = await command("session.new", { capabilities: {} });
    await command("session.subscribe", { events: ["log.entryAdded"] });

    const makeContext = userContext => ({
      async newPage() {
        const { context } = await command("browsingContext.create", { type: "tab", ...(userContext && { userContext }) });
        async function evaluate(fn, arg) {
          const expression = `(async () => JSON.stringify((await (${fn})(${JSON.stringify(arg)})) ?? null))()`;
          const out = await command("script.evaluate", { expression, target: { context }, awaitPromise: true });
          if (out.type !== "success") throw new Error(out.exceptionDetails?.text);
          return JSON.parse(out.result.value);
        }
        return {
          context,
          evaluate,
          goto: url => command("browsingContext.navigate", { context, url, wait: "complete" }),
          async waitForFunction(fn, arg, { polling = 20, timeout = 20_000 } = {}) {
            const ends = Date.now() + timeout;
            while (Date.now() < ends) {
              const result = await evaluate(fn, arg);
              if (result) return result;
              await delay(polling);
            }
            throw new Error("Firefox fixture condition timed out");
          },
          on(event, handler) { if (event === "pageerror") logs.set(context, handler); },
          async close() {
            logs.delete(context);
            await command("browsingContext.close", { context });
          },
        };
      },
      async close() { if (userContext) await command("browser.removeUserContext", { userContext }); },
    });

    return {
      version: () => capabilities.browserVersion,
      command,
      async newContext() {
        const { userContext } = await command("browser.createUserContext");
        return makeContext(userContext);
      },
      persistentContext: () => makeContext(),
      async close() {
        try { await Promise.race([command("browser.close"), exited]); }
        catch { /* Firefox can close the socket before returning its final response. */ }
        finally {
          socket.close();
          if (child.exitCode === null) {
            await Promise.race([exited, delay(3000, null, { ref: false })]);
            if (child.exitCode === null && child.signalCode === null) child.kill();
          }
          await exited;
        }
      },
    };
  } catch (error) {
    socket?.close();
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await exited.catch(() => undefined);
    throw error;
  }
}
