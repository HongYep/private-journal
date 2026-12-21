function containsFiles(event) {
  const transfer = event.dataTransfer;
  return Boolean(transfer && (Array.from(transfer.types).includes("Files") || transfer.files.length));
}

function bindDropZone(zone, handleFiles) {
  zone.classList.add("file-drop-zone");
  zone.addEventListener("dragover", (event) => {
    if (!containsFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    zone.classList.add("is-dragging");
  });
  zone.addEventListener("dragleave", (event) => {
    if (!zone.contains(event.relatedTarget)) zone.classList.remove("is-dragging");
  });
  zone.addEventListener("drop", (event) => {
    zone.classList.remove("is-dragging");
    if (!containsFiles(event)) return;
    event.preventDefault();
    const files = event.dataTransfer.files;
    if (files.length) handleFiles(files);
  });
}

function useFilePicker(input, files) {
  if (input.disabled) return;
  input.files = files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function addHint(target, id, text) {
  const hint = document.createElement("span");
  hint.id = id;
  hint.className = "file-drop-hint";
  hint.textContent = text;
  target.append(hint);
}

export function enableFileDrop() {
  const photoInput = document.getElementById("entry-photos");
  const editor = document.getElementById("editor");
  const album = document.querySelector(".photo-slot[data-photo]");
  const importButton = document.getElementById("import");
  const backupInput = document.getElementById("backup-file");
  if (!photoInput || !editor || !album || !importButton || !backupInput) return;

  const photoZone = document.createElement("div");
  photoZone.className = "editor-photo-drop";
  photoInput.before(photoZone);
  photoZone.append(photoInput);
  addHint(photoZone, "photo-drop-hint", "可将照片拖到这里");
  photoInput.setAttribute("aria-describedby", "photo-drop-hint");
  bindDropZone(photoZone, (files) => useFilePicker(photoInput, files));

  addHint(album, "album-drop-hint", "也可直接拖入照片");
  album.setAttribute("aria-label", "添加照片");
  album.setAttribute("aria-describedby", "album-drop-hint");
  bindDropZone(album, (files) => {
    if (!editor.open) album.click();
    if (editor.open) useFilePicker(photoInput, files);
  });

  const backupStatus = document.createElement("p");
  backupStatus.className = "backup-drop-status";
  backupStatus.setAttribute("role", "status");
  importButton.closest(".backup-actions").after(backupStatus);
  addHint(importButton, "backup-drop-hint", "或拖入 JSON 备份");
  importButton.setAttribute("aria-label", "导入备份");
  importButton.setAttribute("aria-describedby", "backup-drop-hint");
  importButton.addEventListener("click", () => { backupStatus.textContent = ""; });
  bindDropZone(importButton, (files) => {
    if (importButton.disabled) return;
    backupStatus.textContent = files.length > 1 ? "每次请拖入一个备份文件。" : "";
    if (files.length === 1) useFilePicker(backupInput, files);
  });

  // Dropping a file elsewhere should never navigate away from an open draft.
  document.addEventListener("dragover", (event) => {
    if (!event.defaultPrevented && containsFiles(event)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "none";
    }
  });
  document.addEventListener("drop", (event) => {
    if (containsFiles(event)) event.preventDefault();
  });
}
