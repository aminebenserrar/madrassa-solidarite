import { test, expect } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const env = Object.fromEntries(
  readFileSync(resolve("../.env"), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const captures = resolve("../.local/screenshots/refonte");
mkdirSync(captures, { recursive: true });
async function nav(page, name) {
  const toggle = page.getByRole("button", {
    name: "Ouvrir le menu",
    exact: true,
  });
  if (await toggle.isVisible()) await toggle.click();
  await page
    .getByRole("navigation", { name: "Navigation principale" })
    .getByRole("button", { name, exact: true })
    .click();
}
async function ready(page) {
  await page.goto("/");
  await nav(page, "Explorer les besoins");
  await expect(page.getByTestId("need-row").first()).toBeVisible();
}
const filterButton = (page) => page.getByRole("button", { name: /^Filtres/ });

test("Filtres réels, combinaison, réinitialisation et panneau superposé", async ({
  page,
  request,
}, info) => {
  const needs = await (await request.get("/api/needs")).json();
  const example =
    needs.find((n) => n.material === "Cahiers 96 pages") || needs[0];
  await ready(page);
  await expect(
    page.getByRole("form", { name: "Filtres des besoins" }),
  ).toHaveCount(0);
  const top = (await page.getByTestId("needs-table").boundingBox()).y;
  await page.screenshot({
    path: resolve(captures, `${info.project.name}-ferme.png`),
    fullPage: false,
  });
  await filterButton(page).click();
  await expect(page.getByLabel("Catégorie", { exact: true })).toBeFocused();
  expect((await page.getByTestId("needs-table").boundingBox()).y).toBe(top);
  const panel = await page
    .getByRole("form", { name: "Filtres des besoins" })
    .boundingBox();
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(page.viewportSize().width);
  await page.screenshot({
    path: resolve(captures, `${info.project.name}-ouvert.png`),
    fullPage: false,
  });
  await page.keyboard.press("Escape");
  await expect(filterButton(page)).toBeFocused();
  await filterButton(page).click();
  await page
    .getByRole("heading", { name: "Besoins des écoles", exact: true })
    .click();
  await expect(
    page.getByRole("form", { name: "Filtres des besoins" }),
  ).toHaveCount(0);
  // Check each filter against the database-backed API response.
  for (const [label, value, key] of [
    ["Catégorie", String(example.category_id), "category_id"],
    ["Région", example.region, "region"],
    ["Statut", example.status, "status"],
  ]) {
    await filterButton(page).click();
    await page
      .getByRole("button", { name: "Réinitialiser", exact: true })
      .click();
    await page.getByLabel(label, { exact: true }).selectOption(value);
    await expect(page.getByTestId("need-row")).toHaveCount(needs.length);
    await page.getByRole("button", { name: "Appliquer", exact: true }).click();
    const expected = needs.filter((n) => String(n[key]) === value).length;
    await expect(page.getByTestId("need-row")).toHaveCount(expected);
    await expect(filterButton(page)).toHaveText("Filtres1");
    await expect(page.locator(".results-count")).toHaveText(
      `${expected} besoin${expected > 1 ? "s" : ""}`,
    );
    expect((await page.getByTestId("needs-table").boundingBox()).y).toBe(top);
  }
  await filterButton(page).click();
  await page
    .getByLabel("Catégorie", { exact: true })
    .selectOption(String(example.category_id));
  await page.getByLabel("Région", { exact: true }).selectOption(example.region);
  await page.getByLabel("Statut", { exact: true }).selectOption(example.status);
  await page.getByRole("button", { name: "Appliquer", exact: true }).click();
  await expect(filterButton(page)).toHaveText("Filtres3");
  await expect(page.getByTestId("need-row")).toHaveCount(
    needs.filter(
      (n) =>
        n.category_id === example.category_id &&
        n.region === example.region &&
        n.status === example.status,
    ).length,
  );
  await page
    .getByRole("textbox", { name: "Rechercher un besoin", exact: true })
    .fill(example.material);
  await filterButton(page).click();
  await page
    .getByRole("button", { name: "Réinitialiser", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Rechercher un besoin", exact: true }),
  ).toHaveValue(example.material);
  await expect(filterButton(page)).toHaveText("Filtres");
  await expect(page.getByTestId("need-row")).toHaveCount(
    needs.filter((n) =>
      `${n.material} ${n.structure_name} ${n.region}`
        .toLowerCase()
        .includes(example.material.toLowerCase()),
    ).length,
  );
  await page.keyboard.press("Escape");
  await page
    .getByRole("textbox", { name: "Rechercher un besoin", exact: true })
    .fill("Aucun résultat xyz-987654321");
  await expect(
    page.getByRole("heading", {
      name: "Aucun besoin ne correspond à votre recherche",
    }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});

test("Navigation publique, invitation à donner et reprise après connexion", async ({
  page,
  request,
}) => {
  const needs = await (await request.get("/api/needs")).json();
  const example =
    needs.find((n) => n.material === "Cahiers 96 pages") || needs[0];
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Accueil", exact: true }),
  ).toBeVisible();
  const menu = page.getByRole("button", {
    name: "Ouvrir le menu",
    exact: true,
  });
  if (await menu.isVisible()) await menu.click();
  await expect(page.getByRole("navigation").getByRole("button")).toHaveText([
    "Accueil",
    "Explorer les besoins",
    "Écoles et associations",
    "Faire un don",
    "Connexion et inscription",
  ]);
  // Close a mobile menu that was opened only for the menu assertion.
  const close = page.getByRole("button", {
    name: "Fermer le menu",
    exact: true,
  });
  if (await close.isVisible()) await close.click();
  await nav(page, "Faire un don");
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByLabel("Quantité proposée")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: example.material, exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("region", { name: "Connexion pour donner" })
    .getByRole("button", { name: "Se connecter", exact: true })
    .click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Adresse e-mail").fill("donateur@madrassa.local");
  await dialog
    .getByLabel("Mot de passe", { exact: true })
    .fill(env.DEMO_PASSWORD);
  await dialog
    .getByRole("button", { name: "Se connecter", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Faire un don", exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("need-row")).toHaveCount(
    needs.filter((n) => n.available > 0 && n.publication_state === "PUBLIE")
      .length,
  );
  await nav(page, "Mes dons");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Mes dons", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await nav(page, "Écoles et associations");
  await page
    .getByRole("article")
    .filter({
      has: page.getByRole("heading", {
        name: example.structure_name,
        exact: true,
      }),
    })
    .getByRole("button", { name: "Consulter les besoins" })
    .click();
  await expect(page.getByTestId("need-row")).toHaveCount(
    needs.filter((n) => n.structure_id === example.structure_id).length,
  );
});

test("Erreur de chargement et récupération", async ({ page }) => {
  await page.route("**/api/needs", (route) => route.abort());
  await page.goto("/");
  await nav(page, "Explorer les besoins");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByText(
      "Impossible de charger les besoins. Utilisez « Réessayer » ci-dessus.",
    ),
  ).toBeVisible();
  await page.unroute("**/api/needs");
  await page.getByRole("button", { name: "Réessayer", exact: true }).click();
  await expect(page.getByTestId("need-row").first()).toBeVisible();
});
