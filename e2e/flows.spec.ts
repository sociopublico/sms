import { expect, test, type Locator, type Page } from "playwright/test";
import fs from "node:fs";
import path from "node:path";

const authFile = path.join(__dirname, ".auth/user.json");
const hasAuth = fs.existsSync(authFile);

const stamp = Date.now().toString(36);
const roleName = `e2e-rol-${stamp}`;
const taskName = `e2e-tarea-${stamp}`;
const personName = `e2e-persona-${stamp}`;
const personRenamed = `e2e-persona-b-${stamp}`;
const projectName = `e2e-proyecto-${stamp}`;
const projectRenamed = `e2e-proyecto-b-${stamp}`;
const workstreamName = `e2e-ws-${stamp}`;
const deliverableName = `e2e-entregable-${stamp}`;

let workstreamId = "";

function personForm(page: Page) {
  return page.locator("form").filter({ has: page.getByRole("heading", { name: "Nueva persona" }) });
}

function personRow(page: Page, name: string) {
  return page.getByRole("row").filter({ has: page.getByText(name, { exact: true }) });
}

function projectCard(page: Page, name: string) {
  return page.locator("div.rounded-2xl").filter({
    has: page.getByRole("link", { name, exact: true }),
  });
}

async function setProjectStatus(page: Page, name: string, from: string, to: string) {
  const card = projectCard(page, name);
  await card.scrollIntoViewIfNeeded();
  await card.getByRole("button", { name: from, exact: true }).click();
  await card.getByRole("button", { name: to, exact: true }).click();
  await expect(card.getByRole("button", { name: to, exact: true })).toBeVisible();
}

async function confirmDelete(page: Page, row: Locator, label: string) {
  await row.getByRole("button", { name: `Eliminar ${label}`, exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test.describe("flujos de escritura", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(!hasAuth, "Falta e2e/.auth/user.json. Ver e2e/README.md.");
  if (hasAuth) test.use({ storageState: authFile });

  test("nombre de persona vacío no crea una fila", async ({ page }) => {
    await page.goto("/people");
    const form = personForm(page);
    await form.getByRole("button", { name: "Guardar" }).click();
    await expect(form.getByLabel("Nombre")).toHaveJSProperty("validity.valueMissing", true);
    await expect(page).toHaveURL(/\/people$/);
  });

  test("crea un rol", async ({ page }) => {
    await page.goto("/roles");
    await page.getByLabel("Nombre").fill(roleName);
    await page.getByRole("button", { name: "Agregar" }).click();
    await expect(page.getByRole("cell", { name: roleName, exact: true })).toBeVisible();
  });

  test("crea una tarea asociada al rol", async ({ page }) => {
    await page.goto("/tasks");
    const form = page.locator("form").filter({ has: page.getByLabel("Nueva tarea") });
    await form.getByLabel("Nueva tarea").fill(taskName);
    await form.getByRole("checkbox", { name: roleName, exact: true }).check();
    await form.getByRole("button", { name: "Guardar" }).click();
    const row = page.getByRole("row").filter({ hasText: taskName });
    await expect(row).toContainText(roleName);
  });

  test("crea una persona con ese rol y le cambia el nombre", async ({ page }) => {
    await page.goto("/people");
    const form = personForm(page);
    await form.getByLabel("Nombre").fill(personName);
    await form.getByRole("checkbox", { name: roleName, exact: true }).check();
    await form.getByRole("button", { name: "Guardar" }).click();

    const created = personRow(page, personName);
    await expect(created).toBeVisible();
    await expect(created).toContainText(roleName);

    await created.getByRole("button", { name: `Editar ${personName}`, exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Nombre").fill(personRenamed);
    await dialog.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    const renamed = personRow(page, personRenamed);
    await expect(renamed).toBeVisible();
    await expect(renamed).toContainText(roleName);
  });

  test("cancelar ocultar no marca la persona", async ({ page }) => {
    await page.goto("/people");
    const row = personRow(page, personRenamed);
    await row.getByRole("button", { name: "Ocultar", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(row.getByText("oculta", { exact: true })).toHaveCount(0);
  });

  test("crea un proyecto interno y le cambia el nombre", async ({ page }) => {
    await page.goto("/projects/new");
    await page.getByLabel("Nombre del proyecto").fill(projectName);
    await page.getByLabel("Tipo").selectOption("internal");
    await page.getByLabel("Fecha de firma del contrato").fill("2026-12-01");
    await expect(page.getByLabel("Estado")).toHaveValue("en_curso");
    await expect(page.getByLabel("ID de contrato")).toHaveValue(/InternoSocio_/);
    await page.getByRole("button", { name: "Crear proyecto" }).click();

    await page.waitForURL(/\/projects\/[^/]+$/);
    await expect(page.getByRole("heading", { name: projectName, exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Ver detalles" }).click();
    await page.getByRole("button", { name: "Editar", exact: true }).click();
    await page.getByLabel("Nombre del proyecto").fill(projectRenamed);
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByRole("heading", { name: projectRenamed, exact: true })).toBeVisible();
  });

  test("agrega un workstream, asigna la persona y le quita el rol", async ({ page }) => {
    await page.goto("/projects");
    await projectCard(page, projectRenamed).getByRole("link", { name: projectRenamed, exact: true }).click();
    await page.waitForURL(/\/projects\/[^/]+$/);

    await page.getByRole("button", { name: "Agregar workstream", exact: true }).click();
    await page.locator("#nuevo-workstream").getByLabel("Nombre").fill(workstreamName);
    await page.locator("#nuevo-workstream").getByRole("button", { name: "Agregar workstream" }).click();
    await page.waitForURL(/\/workstreams\/[^/]+$/);
    workstreamId = new URL(page.url()).pathname.split("/").pop() ?? "";
    await expect(page.getByRole("heading", { name: workstreamName, exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Asignar persona", exact: true }).click();
    await page.getByLabel("Persona").selectOption({ label: personRenamed });
    await page.getByLabel("Rol").selectOption({ label: roleName });
    await page.getByRole("button", { name: "Asignar", exact: true }).click();
    await expect(page.getByRole("button", { name: `Quitar rol ${roleName}` })).toBeVisible();

    await page.getByRole("button", { name: `Quitar rol ${roleName}` }).click();
    await expect(page.getByText("Todavía no hay nadie asignado a este workstream.")).toBeVisible();
  });

  test("marca y desmarca una tarea en el timeline por semana", async ({ page }) => {
    await page.goto(`/timeline?ws=${encodeURIComponent(workstreamName)}`);
    await expect(page.getByRole("button", { name: "Semana" })).toHaveAttribute("aria-pressed", "true");
    const cell = page.locator(`[data-tl-cell^="${workstreamId}::"]`).first();
    await cell.click();
    const editor = page.locator("[data-tl-editor]");
    const checkbox = editor.getByRole("checkbox", { name: taskName, exact: true });
    await checkbox.click();
    await expect(checkbox).toBeChecked();
    await checkbox.click();
    await expect(checkbox).not.toBeChecked();
    await page.keyboard.press("Escape");
    await expect(editor).toHaveCount(0);
  });

  test("en vista mes el timeline no abre el editor", async ({ page }) => {
    await page.goto(`/timeline?view=month&ws=${encodeURIComponent(workstreamName)}`);
    await expect(page.getByRole("button", { name: "Mes" })).toHaveAttribute("aria-pressed", "true");
    const cell = page.locator(`[data-tl-cell^="${workstreamId}::"]`).first();
    await cell.hover();
    await expect(page.getByText("Para editar, pasá a la vista por semana.")).toBeVisible();
    await cell.click();
    await expect(page.locator("[data-tl-editor]")).toHaveCount(0);
  });

  test("agrega un entregable de producto y lo archiva", async ({ page }) => {
    await page.goto(`/workstreams/${workstreamId}`);
    await page.getByRole("button", { name: "Agregar entregable", exact: true }).click();
    const form = page.locator("div.rounded-2xl").filter({
      has: page.getByRole("heading", { name: "Agregar entregable" }),
    });
    await form.getByLabel("Tipo").selectOption("product");
    await form.getByLabel("Descripción").fill(deliverableName);
    await form.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByRole("button", { name: deliverableName })).toBeVisible();

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: deliverableName }).click();
    await page.getByRole("button", { name: "Archivar", exact: true }).click();
    await expect(page.getByText("Todavía no hay entregables en este workstream.")).toBeVisible();
  });

  test("pasa el proyecto a pausado y después a finalizado", async ({ page }) => {
    await page.goto("/projects");
    await setProjectStatus(page, projectRenamed, "En curso", "Pausado");
    await setProjectStatus(page, projectRenamed, "Pausado", "Finalizado");
  });

  test("oculta la persona", async ({ page }) => {
    await page.goto("/people");
    const row = personRow(page, personRenamed);
    await row.getByRole("button", { name: "Ocultar", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Ocultar", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(personRow(page, personRenamed)).toHaveCount(0);
    await page.getByRole("button", { name: "Mostrar ocultas", exact: true }).click();
    await expect(personRow(page, personRenamed).getByText("oculta", { exact: true })).toBeVisible();
  });

  test("archiva la tarea y el rol", async ({ page }) => {
    await page.goto("/tasks");
    const taskRow = page.getByRole("row").filter({ hasText: taskName });
    await confirmDelete(page, taskRow, taskName);
    await expect(page.getByRole("row").filter({ hasText: taskName })).toHaveCount(0);

    await page.goto("/roles");
    const roleRow = page.getByRole("row").filter({ has: page.getByRole("cell", { name: roleName, exact: true }) });
    await confirmDelete(page, roleRow, roleName);
    await expect(page.getByRole("cell", { name: roleName, exact: true })).toHaveCount(0);
  });

  test("un nombre de persona duplicado avisa y no crea otra fila", async ({ page }) => {
    await page.goto("/people");
    const before = await personRow(page, personRenamed).count();
    const form = personForm(page);
    await form.getByLabel("Nombre").fill(personRenamed);
    await form.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Ya hay alguien con ese nombre.")).toBeVisible();
    await page.goto("/people");
    await expect(personRow(page, personRenamed)).toHaveCount(before);
  });
});
