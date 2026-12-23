import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
const env = Object.fromEntries(
  readFileSync("../.env", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const password = "RecetteInterface123!";
async function nav(page, name) {
  const open = page.getByRole("button", {
    name: "Ouvrir le menu",
    exact: true,
  });
  if (await open.isVisible()) await open.click();
  await page
    .getByRole("navigation", { includeHidden: true })
    .getByRole("button", { name, exact: true })
    .click();
}
async function login(page, email, pw = password) {
  await page
    .locator("header")
    .getByRole("button", { name: "Se connecter", exact: true })
    .click();
  await fillLogin(page, email, pw);
}
async function fillLogin(page, email, pw = password) {
  const d = page.getByRole("dialog");
  await d.getByLabel("Adresse e-mail").fill(email);
  await d.getByLabel("Mot de passe", { exact: true }).fill(pw);
  await d.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(d).toHaveCount(0);
  await expect(page.getByText("Chargement des données…")).toHaveCount(0);
}
async function api(request, path, method = "GET", data, token) {
  const res = await request.fetch("/api" + path, {
    method,
    data,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  expect(res.ok(), `${path}: ${await res.text()}`).toBeTruthy();
  return res.json();
}
async function account(request, role) {
  const suffix = randomUUID(),
    email = `ui-${suffix}@example.test`;
  const u = await api(request, "/auth/register", "POST", {
    name: `Compte ${suffix}`,
    email,
    password,
    role,
    ...(role === "BENEFICIAIRE"
      ? {
          structureName: `École ${suffix}`,
          structureType: "ETABLISSEMENT",
          region: "Souss-Massa",
          address: "Adresse à compléter",
        }
      : {}),
  });
  const auth = await api(request, "/auth/login", "POST", { email, password });
  return { ...u, token: auth.token };
}
test.beforeEach(async ({ page }) => {
  page.on("dialog", (d) => d.accept());
});

test("Rôles, reprise autorisée, accès direct et expiration de session", async ({
  page,
  request,
}) => {
  const beneficiary = await account(request, "BENEFICIAIRE");
  await page.goto("/#users");
  await expect(
    page.getByRole("heading", { name: "Accueil", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Comptes de la communauté")).toHaveCount(0);
  await nav(page, "Faire un don");
  await page
    .getByRole("region", { name: "Connexion pour donner" })
    .getByRole("button", { name: "Se connecter", exact: true })
    .click();
  await fillLogin(page, beneficiary.email);
  await expect(
    page.getByRole("heading", { name: "Tableau de bord", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { includeHidden: true }).getByRole("button", {
      name: "Faire un don",
      exact: true,
      includeHidden: true,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { includeHidden: true }).getByRole("button", {
      name: "Publier un besoin",
      exact: true,
      includeHidden: true,
    }),
  ).toBeDisabled();
  await page.goto("/#users");
  await expect(
    page.getByRole("heading", { name: "Tableau de bord", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Comptes de la communauté")).toHaveCount(0);
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await login(page, "donateur@madrassa.local", env.DEMO_PASSWORD);
  await nav(page, "Explorer les besoins");
  await page
    .getByLabel("Rechercher un besoin", { exact: true })
    .fill("Filtre privé");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await nav(page, "Explorer les besoins");
  await expect(
    page.getByLabel("Rechercher un besoin", { exact: true }),
  ).toHaveValue("");
  await login(page, "donateur@madrassa.local", env.DEMO_PASSWORD);
  await nav(page, "Mes dons");
  const token = await page.evaluate(() =>
    sessionStorage.getItem("madrassa-token"),
  );
  await api(request, "/logout", "POST", undefined, token);
  await page.getByRole("button", { name: "Actualiser", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Accueil", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { includeHidden: true }).getByRole("button", {
      name: "Mes dons",
      exact: true,
      includeHidden: true,
    }),
  ).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Accueil", exact: true }),
  ).toBeVisible();
});

test("Refus de structure, corrections, nouvelle demande et gestion de besoin", async ({
  page,
  request,
}) => {
  const u = await account(request, "BENEFICIAIRE");
  await page.goto("/");
  await login(page, env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
  for (const label of [
    "Gestion des utilisateurs",
    "Gestion des catégories",
    "Historique des actions",
    "Mon profil",
  ]) {
    await nav(page, label);
    await expect(
      page.getByRole("heading", { name: label, exact: true }).first(),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
  await nav(page, "Gestion des structures");
  const row = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: u.structure_name, exact: true }),
  });
  await row
    .getByRole("button", { name: "Refuser la demande", exact: true })
    .click();
  await row.getByLabel("Motif du refus").fill("Compléter l’adresse");
  await row
    .getByRole("button", { name: "Confirmer le refus", exact: true })
    .click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await login(page, u.email);
  await nav(page, "Ma structure");
  await expect(
    page.getByText("Motif du refus : Compléter l’adresse", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Adresse de la structure")
    .fill("12 rue de l’école, Taroudant");
  await page
    .getByRole("button", { name: "Enregistrer les corrections" })
    .click();
  await page
    .getByRole("button", { name: "Soumettre une nouvelle demande" })
    .click();
  await expect(
    page.getByText("Motif du refus : Compléter l’adresse", { exact: true }),
  ).toHaveCount(0);
  const admin = await api(request, "/auth/login", "POST", {
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
  });
  await api(
    request,
    `/admin/structures/${u.structure_id}/validate`,
    "PUT",
    undefined,
    admin.token,
  );
  await page.getByRole("button", { name: "Actualiser", exact: true }).click();
  await expect(
    page.getByRole("navigation", { includeHidden: true }).getByRole("button", {
      name: "Publier un besoin",
      exact: true,
      includeHidden: true,
    }),
  ).toBeEnabled();
  await nav(page, "Publier un besoin");
  let dialog = page.getByRole("dialog");
  const material = `Besoin éditable ${randomUUID()}`;
  await dialog.getByLabel("Matériel demandé").fill(material);
  await dialog.getByLabel("Quantité demandée").fill("20");
  await dialog
    .getByRole("button", { name: "Publier le besoin", exact: true })
    .click();
  await page.getByRole("link", { name: material, exact: true }).click();
  await dialog
    .getByRole("button", { name: "Modifier le besoin", exact: true })
    .click();
  await dialog.getByLabel("Quantité demandée").fill("30");
  await dialog
    .getByRole("button", { name: "Enregistrer les modifications" })
    .click();
  await page.getByRole("link", { name: material, exact: true }).click();
  await expect(dialog).toContainText("30Demandés");
  await dialog
    .getByRole("button", { name: "Archiver le besoin", exact: true })
    .click();
  await expect(
    page.getByTestId("need-row").filter({ hasText: material }),
  ).toContainText("Archivé");
});

test("Récapitulatif, quantité actualisée, annulation et refus motivés", async ({
  page,
  request,
}) => {
  const donor = await account(request, "DONATEUR"),
    school = await account(request, "BENEFICIAIRE");
  const admin = await api(request, "/auth/login", "POST", {
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
  });
  await api(
    request,
    `/admin/structures/${school.structure_id}/validate`,
    "PUT",
    undefined,
    admin.token,
  );
  const categories = await api(request, "/categories"),
    material = `Parcours don ${randomUUID()}`;
  const n = await api(
    request,
    "/needs",
    "POST",
    {
      categoryId: categories[0].id,
      material,
      description: "Recette",
      requested: 10,
    },
    school.token,
  );
  await page.goto("/");
  await login(page, donor.email);
  await nav(page, "Faire un don");
  await page.getByRole("link", { name: material, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Quantité proposée").fill("15");
  await expect(dialog.getByText(/Votre proposition dépasse/)).toBeVisible();
  await dialog
    .getByRole("button", { name: "Vérifier le récapitulatif" })
    .click();
  await api(
    request,
    `/needs/${n.id}`,
    "PUT",
    {
      categoryId: n.category_id,
      material,
      description: "Actualisé",
      requested: 8,
    },
    school.token,
  );
  await dialog
    .getByRole("button", { name: "Confirmer la proposition" })
    .click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Le disponible a changé",
  );
  await expect(
    dialog.getByText("Disponible actuel : 8.", { exact: true }),
  ).toBeVisible();
  await dialog
    .getByRole("button", { name: "Confirmer la proposition" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Mes dons",
      exact: true,
      includeHidden: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("row")
    .filter({ hasText: material })
    .getByRole("button", { name: "Ouvrir" })
    .click();
  await dialog
    .getByRole("button", { name: "Annuler le don", exact: true })
    .click();
  await dialog
    .getByLabel("Motif", { exact: true })
    .fill("Matériel indisponible");
  await dialog.getByRole("button", { name: "Confirmer l’annulation" }).click();
  await expect(
    dialog.getByText("Motif : Matériel indisponible", { exact: true }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Fermer", exact: true }).click();
  const d = await api(
    request,
    "/donations",
    "POST",
    { needId: n.id, quantity: 5 },
    donor.token,
  );
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await login(page, env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
  await nav(page, "Gestion des dons");
  await page
    .getByRole("row")
    .filter({ hasText: material })
    .filter({ hasText: "Proposé" })
    .getByRole("button", { name: "Ouvrir" })
    .click();
  await dialog
    .getByRole("button", { name: "Refuser la proposition", exact: true })
    .click();
  await dialog.getByLabel("Motif", { exact: true }).fill("Format inadapté");
  await dialog.getByRole("button", { name: "Confirmer le refus" }).click();
  await expect(
    dialog.getByText("Motif : Format inadapté", { exact: true }),
  ).toBeVisible();
  const updated = await api(
    request,
    `/donations/${d.id}`,
    "GET",
    undefined,
    donor.token,
  );
  expect(updated.status).toBe("REFUSE");
});
