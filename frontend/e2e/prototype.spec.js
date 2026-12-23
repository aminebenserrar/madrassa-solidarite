import { test, expect } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";

const env = Object.fromEntries(
  readFileSync(resolve("../.env"), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
test.beforeEach(async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());
});

const screenshots = resolve("../.local/screenshots");
mkdirSync(screenshots, { recursive: true });

async function nav(page, name) {
  const menu = page.getByRole("button", {
    name: "Ouvrir le menu",
    exact: true,
  });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole("navigation", { name: "Navigation principale" })
    .getByRole("button", { name, exact: true })
    .click();
}
async function login(page, email, password) {
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Adresse e-mail").fill(email);
  await dialog.getByLabel("Mot de passe", { exact: true }).fill(password);
  await dialog
    .getByRole("button", { name: "Se connecter", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /^Tableau de bord/ }),
  ).toBeVisible();
  await expect(page.getByText("Chargement des données…")).toHaveCount(0);
}
async function logout(page) {
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(
    page.getByRole("button", { name: "Se connecter", exact: true }),
  ).toBeVisible();
}

test("Accueil, filtres, inscription donateur et profil", async ({
  page,
}, info) => {
  const jsErrors = [];
  page.on("pageerror", (e) => jsErrors.push(e.message));
  await page.goto("/");
  await nav(page, "Explorer les besoins");
  await expect(
    page.getByRole("link", { name: "Cahiers 96 pages", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Chargement des données…")).toHaveCount(0);
  await page.screenshot({
    path: resolve(screenshots, `accueil-${info.project.name}.png`),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByRole("button", { name: "Filtres", exact: true }).click();
  await page
    .getByLabel("Région", { exact: true })
    .selectOption({ label: "Souss-Massa" });
  await page.getByRole("button", { name: "Appliquer", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Cahiers 96 pages", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Ordinateurs portables", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Filtres 1", exact: true }).click();
  await page
    .getByRole("button", { name: "Réinitialiser", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await nav(page, "Accueil");
  await page.getByRole("button", { name: "Rejoindre le mouvement" }).click();
  const dialog = page.getByRole("dialog");
  const email = `ui-donor-${randomUUID()}@example.test`,
    password = "Interface!9-" + randomUUID();
  await dialog
    .getByLabel("Nom complet", { exact: true })
    .fill("Donateur interface");
  await dialog.getByLabel("Adresse e-mail").fill(email);
  await dialog
    .getByLabel("Mot de passe (12 caractères minimum)", { exact: true })
    .fill(password);
  await dialog.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(
    dialog.getByRole("heading", { name: "Heureux de vous retrouver" }),
  ).toBeVisible();
  await dialog.getByLabel("Adresse e-mail").fill(email);
  await dialog.getByLabel("Mot de passe", { exact: true }).fill(password);
  await dialog
    .getByRole("button", { name: "Se connecter", exact: true })
    .click();
  await nav(page, "Mon profil");
  await page
    .getByLabel("Nom complet", { exact: true })
    .fill("Donateur profil modifié");
  await page.getByLabel("Téléphone").fill("+212600000000");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(
    page.getByText("Profil mis à jour.", { exact: true }),
  ).toBeVisible();
  expect(jsErrors).toEqual([]);
});

test("Parcours complet école validée, dons de 40 puis 60", async ({
  page,
}, info) => {
  const suffix = randomUUID().slice(0, 8),
    school = `École interface ${suffix}`,
    material = `Cahiers recette UI ${suffix}`;
  const email = `ui-school-${suffix}@example.test`,
    password = "EcoleInterface!9-" + randomUUID();
  const jsErrors = [];
  page.on("pageerror", (e) => jsErrors.push(e.message));
  await page.goto("/");
  await nav(page, "Accueil");
  await page.getByRole("button", { name: "Rejoindre le mouvement" }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Je souhaite").selectOption("BENEFICIAIRE");
  await dialog
    .getByLabel("Nom complet", { exact: true })
    .fill("Responsable de recette");
  await dialog.getByLabel("Adresse e-mail").fill(email);
  await dialog
    .getByLabel("Mot de passe (12 caractères minimum)", { exact: true })
    .fill(password);
  await dialog.getByLabel("Nom de la structure", { exact: true }).fill(school);
  await dialog
    .getByLabel("Adresse de la structure", { exact: true })
    .fill("Adresse de démonstration");
  await dialog.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(
    dialog.getByRole("heading", { name: "Heureux de vous retrouver" }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Fermer", exact: true }).click();
  await login(page, email, password);
  await nav(page, "Mes besoins");
  const toggle = page.getByRole("button", {
    name: "Ouvrir le menu",
    exact: true,
  });
  if (await toggle.isVisible()) await toggle.click();
  await expect(
    page.getByRole("button", { name: "Publier un besoin", exact: true }),
  ).toBeDisabled();
  const closeMenu = page.getByRole("button", {
    name: "Fermer le menu",
    exact: true,
  });
  if (await closeMenu.isVisible()) await closeMenu.click();
  await logout(page);
  await login(page, env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
  await nav(page, "Gestion des structures");
  await page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: school, exact: true }) })
    .getByRole("button", { name: "Valider la structure", exact: true })
    .click();
  await expect(
    page.getByRole("article").filter({ hasText: school }),
  ).toHaveCount(0);
  await logout(page);
  await login(page, email, password);
  await nav(page, "Mes besoins");
  await nav(page, "Publier un besoin");
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Matériel demandé").fill(material);
  await dialog.getByLabel("Quantité demandée").fill("100");
  await dialog
    .getByLabel("Précisions utiles")
    .fill("Recette complète sur navigateur.");
  await dialog
    .getByRole("button", { name: "Publier le besoin", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: material, exact: true }),
  ).toBeVisible();
  await logout(page);
  for (const quantity of [40, 60]) {
    await login(page, "donateur@madrassa.local", env.DEMO_PASSWORD);
    await nav(page, "Explorer les besoins");
    await page.getByRole("link", { name: material, exact: true }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Quantité proposée").fill(String(quantity));
    await dialog
      .getByRole("button", { name: "Vérifier le récapitulatif" })
      .click();
    await dialog
      .getByRole("button", { name: "Confirmer la proposition" })
      .click();
    await expect(
      page.getByText(
        "Proposition envoyée. L’administration examinera votre contribution.",
        { exact: true },
      ),
    ).toBeVisible();
    await logout(page);
    await login(page, env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
    await nav(page, "Gestion des dons");
    await page
      .getByRole("row")
      .filter({ hasText: material })
      .filter({ hasText: "Proposé" })
      .getByRole("button", { name: "Ouvrir" })
      .click();
    dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Accepter et réserver" }).click();
    await expect(
      dialog.getByText("Accepté", { exact: true }).first(),
    ).toBeVisible();
    for (const type of ["COLLECTE", "DISTRIBUTION"]) {
      const details = dialog.locator("details");
      if (!(await details.evaluate((el) => el.open)))
        await details.locator("summary").click();
      await dialog.getByLabel("Opération", { exact: true }).selectOption(type);
      await dialog
        .getByLabel("Lieu de rendez-vous")
        .fill("École de démonstration");
      await dialog
        .getByLabel("Date prévue (heure locale)")
        .fill("2026-12-06T10:00");
      await dialog
        .getByRole("button", { name: "Enregistrer la planification" })
        .click();
      await dialog
        .getByRole("button", { name: "Marquer réalisée", exact: true })
        .click();
      await expect(
        dialog.getByRole("button", { name: "Marquer réalisée", exact: true }),
      ).toHaveCount(0);
    }
    await expect(
      dialog.getByText("Invalid Date", { exact: false }),
    ).toHaveCount(0);
    await dialog.getByRole("button", { name: "Fermer", exact: true }).click();
    await logout(page);
    await login(page, email, password);
    await nav(page, "Dons reçus et en cours");
    await page
      .getByRole("row")
      .filter({ hasText: material })
      .filter({ hasText: "En cours de collecte" })
      .getByRole("button", { name: "Ouvrir" })
      .click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Quantité réellement reçue").fill(String(quantity));
    await dialog
      .getByRole("button", { name: "Confirmer définitivement" })
      .click();
    await expect(
      dialog.getByText(`Réception de ${quantity} article(s)`, { exact: false }),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Fermer", exact: true }).click();
    await nav(page, "Mes besoins");
    const card = page.getByTestId("need-row").filter({
      has: page.getByRole("link", { name: material, exact: true }),
    });
    await expect(
      card.getByText(
        quantity === 40 ? "Partiellement satisfait" : "Satisfait",
        { exact: true },
      ),
    ).toBeVisible();
    await page.screenshot({
      path: resolve(
        screenshots,
        `reception-${quantity}-${info.project.name}.png`,
      ),
      fullPage: true,
    });
    await logout(page);
  }
  expect(jsErrors).toEqual([]);
});
