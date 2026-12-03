import { decryptJson, deriveKeys, encryptJson } from "./crypto.mjs";

const form = document.getElementById("unlock-form");
const username = document.getElementById("unlock-user");
const password = document.getElementById("unlock-password");
const button = document.getElementById("unlock");
const status = document.getElementById("gate-status");

function mount(payload, keys, salt) {
  const storage = {
    name: `private-journal-${salt}`,
    sealRecord: (entry) => encryptJson(keys.records, `record/${entry.id}`, entry),
    openRecord: (record) => decryptJson(keys.records, `record/${record.id}`, record),
    sealBackup: async (backup) => ({
      version: 2,
      salt,
      ...await encryptJson(keys.backup, "backup", backup),
    }),
    openBackup: (backup) => {
      if (backup.salt !== salt) throw new Error("Backup belongs to a different journal");
      return decryptJson(keys.backup, "backup", backup);
    },
  };
  window.journalStorage = storage;
  const sheet = document.createElement("style");
  sheet.textContent = payload.style;
  const doc = new DOMParser().parseFromString(payload.body, "text/html");
  document.title = payload.title;
  document.head.append(sheet);
  document.body.classList.remove("locked");
  document.body.replaceChildren(...doc.body.childNodes);
  history.scrollRestoration = "manual";
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  scrollTo(0, 0);
  document.getElementById("lock-journal").addEventListener("click", () => location.reload());
  addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });

  const script = document.createElement("script");
  const url = URL.createObjectURL(new Blob([payload.script], { type: "text/javascript" }));
  script.type = "module";
  script.src = url;
  script.addEventListener("load", () => URL.revokeObjectURL(url), { once: true });
  script.addEventListener("error", () => {
    URL.revokeObjectURL(url);
    document.querySelector("main").prepend("纪念册载入失败，请重新解锁。");
  }, { once: true });
  document.head.append(script);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  button.disabled = true;
  status.textContent = "正在解锁…";
  try {
    const response = await fetch("./sealed.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Missing archive");
    const sealed = await response.json();
    if (sealed.version !== 1) throw new Error("Unsupported archive");
    const keys = await deriveKeys(username.value, password.value, sealed.salt);
    let payload;
    try {
      payload = await decryptJson(keys.site, "site", sealed);
    } catch {
      status.textContent = "账号或口令不正确。";
      return;
    }
    username.value = "";
    password.value = "";
    mount(payload, keys, sealed.salt);
  } catch {
    status.textContent = "加密纪念册暂时无法读取，请稍后重试。";
  } finally {
    password.value = "";
    button.disabled = false;
  }
});

if (globalThis.crypto?.subtle) {
  button.disabled = false;
} else {
  status.textContent = "请通过 HTTPS 或本机地址打开纪念册。";
}
