const BUTTON_ID = "toggl-csv-export-btn";
const API = "https://track.toggl.com";

function boot() {
  if (!document.body) {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
    return;
  }
  ensureButton();
  setInterval(ensureButton, 2000);
}

function ensureButton() {
  if (!document.body || document.getElementById(BUTTON_ID)) return;
  createFloatingButton();
}

function createFloatingButton() {
  const button = document.createElement("button");
  button.id = BUTTON_ID;
  button.type = "button";
  button.textContent = "Export CSV";
  Object.assign(button.style, {
    position: "fixed",
    bottom: "20px",
    right: "20px",
    zIndex: "2147483646",
    padding: "10px 15px",
    backgroundColor: "#e57cd8",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "14px",
    boxShadow: "0px 0px 5px rgba(0,0,0,0.3)",
  });

  button.onclick = () => showMonthButtons();
  document.body.appendChild(button);
}

function showMonthButtons() {
  const container = document.createElement("div");
  Object.assign(container.style, {
    position: "fixed",
    bottom: "70px",
    right: "20px",
    zIndex: "2147483646",
    backgroundColor: "white",
    border: "1px solid #ccc",
    borderRadius: "6px",
    padding: "10px",
    boxShadow: "0px 0px 5px rgba(0,0,0,0.3)",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  });

  const btnCurrent = document.createElement("button");
  btnCurrent.type = "button";
  btnCurrent.textContent = "📅 Este mes";
  Object.assign(btnCurrent.style, monthButtonStyle("#4CAF50"));
  btnCurrent.onclick = async () => {
    container.remove();
    await exportCSV("current");
  };

  const btnLast = document.createElement("button");
  btnLast.type = "button";
  btnLast.textContent = "📅 Mes pasado";
  Object.assign(btnLast.style, monthButtonStyle("#2196F3"));
  btnLast.onclick = async () => {
    container.remove();
    await exportCSV("last");
  };

  container.appendChild(btnCurrent);
  container.appendChild(btnLast);
  document.querySelectorAll(".toggl-export-modal").forEach((el) => el.remove());
  container.classList.add("toggl-export-modal");
  document.body.appendChild(container);
}

function monthButtonStyle(backgroundColor) {
  return {
    padding: "6px 10px",
    backgroundColor,
    color: "white",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
  };
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function localYMD(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseYMD(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(ymd, days) {
  const date = parseYMD(ymd);
  date.setDate(date.getDate() + days);
  return localYMD(date);
}

function monthRange(period) {
  const now = new Date();
  const month = period === "current" ? now.getMonth() : now.getMonth() === 0 ? 11 : now.getMonth() - 1;
  const year = period === "current" ? now.getFullYear() : now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);
  return {
    year,
    month,
    startYMD: localYMD(start),
    endYMD: localYMD(end),
    lastDay: end.getDate(),
  };
}

function isSocioWorkspace(name) {
  return String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .includes("sociopublico");
}

function asArray(data, label) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.items)) return data.items;
  if (data && Array.isArray(data.data)) return data.data;
  throw new Error(`Toggl no devolvió ${label}. Recargá track.toggl.com e ingresá de nuevo.`);
}

async function togglGet(path) {
  const response = await fetch(`${API}${path}`, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (response.status === 401 || response.status === 403) {
    throw new Error("La sesión de Toggl no está activa. Recargá la página, entrá de nuevo y probá otra vez.");
  }
  if (!response.ok) {
    const error = new Error(`Toggl respondió ${response.status}. Recargá track.toggl.com y probá otra vez.`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

async function fetchEntries(startYMD, endYMD) {
  const data = await togglGet(
    `/api/v9/me/time_entries?meta=true&start_date=${encodeURIComponent(startYMD)}&end_date=${encodeURIComponent(endYMD)}`,
  );
  const items = asArray(data, "las horas");
  if (items.length < 1000) return items;

  const days = Math.round((parseYMD(endYMD) - parseYMD(startYMD)) / 86400000);
  if (days <= 1) {
    items.truncated = true;
    return items;
  }

  const mid = addDays(startYMD, Math.floor(days / 2));
  const left = await fetchEntries(startYMD, mid);
  const right = await fetchEntries(mid, endYMD);
  const byId = new Map();
  for (const entry of [...left, ...right]) byId.set(entry.id, entry);
  const merged = [...byId.values()];
  if (left.truncated || right.truncated) merged.truncated = true;
  return merged;
}

async function allNames(workspaceId, kind) {
  const map = new Map();
  for (let page = 1; page <= 10; page += 1) {
    const path =
      kind === "projects"
        ? `/api/v9/workspaces/${workspaceId}/projects?active=both&per_page=200&page=${page}`
        : `/api/v9/workspaces/${workspaceId}/clients?per_page=200&page=${page}`;
    let list;
    try {
      list = asArray(await togglGet(path), kind);
    } catch (error) {
      if (page === 1 && kind === "projects" && error.status === 400) {
        list = asArray(await togglGet(`/api/v9/workspaces/${workspaceId}/projects`), kind);
      } else if (error.status === 400 || error.status === 404) {
        break;
      } else {
        throw error;
      }
    }
    for (const item of list) {
      if (item && item.id != null) map.set(Number(item.id), item.name || "");
    }
    if (list.length < 200) break;
  }
  return map;
}

function formatDuration(duration) {
  const total = Math.round(duration);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${hours}:${pad(minutes)}:${pad(seconds)}`;
}

function csvCell(value) {
  const text = value == null ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

function downloadCsv(filename, rows) {
  const headers = ["Description", "Duration", "Project", "Client", "Tags", "Start date"];
  const lines = [
    headers.join(","),
    ...rows.map((row) => headers.map((header) => csvCell(row[header])).join(",")),
  ];
  const blob = new Blob([`\uFEFF${lines.join("\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function exportCSV(period) {
  const button = document.getElementById(BUTTON_ID);
  const previousLabel = button ? button.textContent : "";
  if (button) {
    button.disabled = true;
    button.textContent = "Bajando…";
  }

  try {
    const workspaces = asArray(await togglGet("/api/v9/me/workspaces"), "los workspaces");
    const socioIds = new Set(
      workspaces.filter((workspace) => isSocioWorkspace(workspace.name)).map((workspace) => Number(workspace.id)),
    );
    if (!socioIds.size) {
      const names = workspaces.map((workspace) => workspace.name).filter(Boolean).join(", ") || "ninguno";
      alert(`No encontré un workspace Sociopúblico. Vi: ${names}.`);
      return;
    }

    const range = monthRange(period);
    const entries = await fetchEntries(addDays(range.startYMD, -1), addDays(range.endYMD, 1));
    const inMonth = entries.filter((entry) => {
      if (!socioIds.has(Number(entry.workspace_id))) return false;
      if (entry.server_deleted_at || entry.deleted_at) return false;
      if (typeof entry.duration !== "number" || entry.duration <= 0) return false;
      if (!entry.start) return false;
      const start = new Date(entry.start);
      return start.getFullYear() === range.year && start.getMonth() === range.month;
    });

    if (!inMonth.length) {
      alert("No hay horas de Sociopúblico en ese mes. Si el timer sigue corriendo, paraló y volvé a exportar.");
      return;
    }

    const needsNames = inMonth.some((entry) => entry.project_id && !entry.project_name);
    const projects = new Map();
    const clients = new Map();
    if (needsNames) {
      try {
        for (const workspaceId of socioIds) {
          for (const [id, name] of await allNames(workspaceId, "projects")) projects.set(id, name);
          for (const [id, name] of await allNames(workspaceId, "clients")) clients.set(id, name);
        }
      } catch (error) {
        console.error(error);
      }
    }

    let withoutProject = 0;
    const rows = inMonth.map((entry) => {
      const project = entry.project_name || (entry.project_id ? projects.get(Number(entry.project_id)) : "") || "";
      const client = entry.client_name || (entry.client_id ? clients.get(Number(entry.client_id)) : "") || "";
      if (!String(project).trim()) withoutProject += 1;
      const tags = Array.isArray(entry.tags) ? entry.tags.join(",") : "";
      return {
        Description: entry.description || "",
        Duration: formatDuration(entry.duration),
        Project: project,
        Client: client,
        Tags: tags,
        "Start date": localYMD(new Date(entry.start)),
      };
    });

    const filename = `TogglTrack_Report_Detailed_report__from_${pad(range.month + 1)}_01_${range.year}_to_${pad(range.month + 1)}_${pad(range.lastDay)}_${range.year}_.csv`;
    downloadCsv(filename, rows);

    const notes = [];
    if (withoutProject) {
      notes.push(
        `${withoutProject} ${withoutProject === 1 ? "hora quedó" : "horas quedaron"} sin proyecto. El SMS no las carga: asignales proyecto en Toggl y bajá el archivo de nuevo.`,
      );
    }
    if (entries.truncated) {
      notes.push("Un día tenía demasiadas entradas y puede haber quedado incompleto. Avisale a Enrique.");
    }
    if (notes.length) alert(notes.join("\n\n"));
  } catch (error) {
    console.error(error);
    alert(error instanceof Error ? error.message : "Error al exportar datos.");
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = previousLabel || "Export CSV";
    }
  }
}

boot();
