import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Gift,
  School,
  Heart,
  Menu,
  BookOpen,
  LayoutDashboard,
  HeartHandshake,
  Package,
  Users,
  UserRound,
  LogOut,
  ArrowUpRight,
  Plus,
  MapPin,
  Search,
  Check,
  X,
  Clock,
  Truck,
  ChevronRight,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { api, hasToken, setToken } from "./api";
import "./style.css";
import "./refonte.css";
import NeedsExplorer from "./NeedsExplorer";

import { labels, Badge, Field, Empty, Form, Modal } from "./UI";
import {
  DonationWizard,
  NeedEditor,
  StructureSpace,
  StructuresAdmin,
  RoleDashboard,
} from "./business";
const navigation = {
  PUBLIC: [
    ["home", House, "Accueil"],
    ["needs", Search, "Explorer les besoins"],
    ["schools", School, "Écoles et associations"],
    ["give", Gift, "Faire un don"],
    ["login", UserRound, "Connexion et inscription"],
  ],
  DONATEUR: [
    ["dashboard", LayoutDashboard, "Tableau de bord personnel"],
    ["needs", Search, "Explorer les besoins"],
    ["give", Gift, "Faire un don"],
    ["donations", Heart, "Mes dons"],
    ["profile", UserRound, "Mon profil"],
  ],
  BENEFICIAIRE: [
    ["dashboard", LayoutDashboard, "Tableau de bord"],
    ["structure", School, "Ma structure"],
    ["needs", BookOpen, "Mes besoins"],
    ["publish", Plus, "Publier un besoin"],
    ["donations", Truck, "Dons reçus et en cours"],
    ["profile", UserRound, "Mon profil"],
  ],
  ADMIN: [
    ["dashboard", LayoutDashboard, "Tableau de bord administratif"],
    ["users", Users, "Gestion des utilisateurs"],
    ["structures", School, "Gestion des structures"],
    ["needs", BookOpen, "Gestion des besoins"],
    ["donations", Heart, "Gestion des dons"],
    ["tracking", Truck, "Collecte et distribution"],
    ["categories", Package, "Gestion des catégories"],
    ["history", Clock, "Historique des actions"],
    ["profile", UserRound, "Mon profil"],
  ],
};
const actionLabels = {
  PROPOSE: "Proposition envoyée",
  ACCEPTE: "Proposition acceptée",
  EN_COLLECTE: "Matériel collecté",
  DISTRIBUE: "Réception confirmée",
  REFUSE: "Proposition refusée",
  ANNULE: "Don annulé",
  COLLECTE_PLANIFIEE: "Collecte planifiée",
  DISTRIBUTION_PLANIFIEE: "Distribution planifiée",
  COLLECTE_REALISEE: "Collecte réalisée",
  DISTRIBUTION_REALISEE: "Matériel remis",
  COLLECTE_REPROGRAMMEE: "Collecte reprogrammée",
  DISTRIBUTION_REPROGRAMMEE: "Distribution reprogrammée",
  PUBLICATION: "Besoin publié",
  MODIFICATION: "Besoin modifié",
  ARCHIVAGE: "Besoin archivé",
  CREATION: "Catégorie créée",
  CORRECTION: "Informations corrigées",
  NOUVELLE_DEMANDE: "Nouvelle demande de validation",
  REFUS: "Structure refusée",
  VALIDATION_STRUCTURE: "Structure validée",
  ACTIVATION: "Compte réactivé",
  DESACTIVATION: "Compte désactivé",
};
const canVisit = (p, u) =>
  navigation[u?.role || "PUBLIC"].some(([id]) => id === p);
const regions = [
  "Tanger-Tétouan-Al Hoceïma",
  "Oriental",
  "Fès-Meknès",
  "Rabat-Salé-Kénitra",
  "Béni Mellal-Khénifra",
  "Casablanca-Settat",
  "Marrakech-Safi",
  "Drâa-Tafilalet",
  "Souss-Massa",
  "Guelmim-Oued Noun",
  "Laâyoune-Sakia El Hamra",
  "Dakhla-Oued Ed-Dahab",
];
const fmt = (value) => Number(value || 0).toLocaleString("fr-FR");
const date = (value) =>
  value
    ? new Date(
        /[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : value + "Z",
      ).toLocaleString("fr-FR")
    : "À venir";
function App() {
  const [user, setUser] = useState(null),
    [page, setPage] = useState("home"),
    [modal, setModal] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [publicStructures, setPublicStructures] = useState([]);
  const [donationFilter, setDonationFilter] = useState("");
  const [needScope, setNeedScope] = useState(null);
  const [adminSearch, setAdminSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [schoolScope, setSchoolScope] = useState(null);
  const returnAfterLogin = useRef(null);
  const [needs, setNeeds] = useState([]),
    [categories, setCategories] = useState([]),
    [donations, setDonations] = useState([]),
    [users, setUsers] = useState([]),
    [dashboard, setDashboard] = useState(null),
    [audit, setAudit] = useState([]);
  const [filters, setFilters] = useState({
      categoryId: "",
      region: "",
      status: "",
      mine: false,
    }),
    [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [version, setVersion] = useState(0);
  const reload = () => setVersion((x) => x + 1);
  const success = (message) => {
    setModal(null);
    setNotice(message);
    reload();
  };
  const resetPrivate = () => {
    setAdminSearch("");
    setDonations([]);
    setDashboard(null);
    setUsers([]);
    setAudit([]);
    setNeeds([]);
    setFilters({ categoryId: "", region: "", status: "", mine: false });
    setSearch("");
    setSchoolScope(null);
    setNeedScope(null);
    setAdminSearch("");
    setDonationFilter("");
    setModal(null);
    setNotice("");
    returnAfterLogin.current = null;
    setMenuOpen(false);
  };
  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        const u = hasToken() ? await api("/me") : null;
        if (active) {
          setUser(u);
          const requested = location.hash.slice(1);
          setPage(
            canVisit(requested, u) && !["login", "publish"].includes(requested)
              ? requested
              : u
                ? "dashboard"
                : "home",
          );
        }
      } catch (e) {
        if (active) {
          setToken(null);
          setError(e.message);
        }
      } finally {
        if (active) setAuthReady(true);
      }
    };
    restore();
    const expired = () => {
      setToken(null);
      setUser(null);
      resetPrivate();
      setPage("home");
      history.replaceState(null, "", "#home");
      setError("Votre session a expiré. Veuillez vous reconnecter.");
    };
    window.addEventListener("session-expired", expired);
    return () => {
      active = false;
      window.removeEventListener("session-expired", expired);
    };
  }, []);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(""), 6000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  useEffect(() => {
    if (!authReady) return;
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      api(
        user?.role === "BENEFICIAIRE"
          ? "/needs?mine=true"
          : user?.role === "ADMIN"
            ? "/needs?all=true"
            : "/needs",
      ),
      api("/categories"),
      api("/regions"),
      user ? api("/donations") : [],
      user ? api("/dashboard") : null,
      user?.role === "ADMIN" ? api("/admin/users") : [],
      user?.role === "ADMIN" ? api("/admin/access-history") : [],
      api("/structures"),
      user ? api("/me") : null,
    ])
      .then(([n, c, r, d, s, u, a, structures, me]) => {
        if (active) {
          setPublicStructures(structures);
          if (me)
            setUser((current) =>
              JSON.stringify(current) === JSON.stringify(me) ? current : me,
            );
          setNeeds(n);
          setCategories(c);
          setDonations(d);
          setDashboard(s);
          setUsers(u);
          setAudit(a);
        }
      })
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [user, version, authReady]);
  const navigate = (p) => {
    setMenuOpen(false);
    if (!canVisit(p, user)) {
      setError("Cette page n’est pas accessible avec votre rôle.");
      return;
    }
    if (p === "login") {
      returnAfterLogin.current = null;
      setModal({ type: "login" });
      return;
    }
    if (p === "publish") {
      if (user?.validated) setModal({ type: "need" });
      return;
    }
    history.replaceState(null, "", `#${p}`);
    setFilters({ categoryId: "", region: "", status: "", mine: false });
    setNeedScope(null);
    setAdminSearch("");
    setDonationFilter("");
    setSchoolScope(null);
    setPage(p);
    setSearch("");
  };
  const openDonation = async (id) => {
    try {
      setModal({ type: "donation", data: await api("/donations/" + id) });
    } catch (e) {
      setError(e.message);
    }
  };
  const refreshDonation = async () => {
    const data = await api("/donations/" + modal.data.id);
    setModal({ type: "donation", data });
    reload();
  };
  const logout = async () => {
    try {
      await api("/logout", "POST");
    } catch {}
    setToken(null);
    setUser(null);
    resetPrivate();
    setPage("home");
    history.replaceState(null, "", "#home");
  };
  const titles = Object.fromEntries(
    navigation[user?.role || "PUBLIC"].map(([id, icon, label]) => [id, label]),
  );
  if (!user || user.role === "DONATEUR") titles.needs = "Besoins des écoles";
  const schools = publicStructures;
  const openNeed = async (n) => {
    try {
      const data = await api("/needs/" + n.id);
      setModal({ type: "needDetail", data });
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    const changed = () => {
      if (authReady) {
        const p = location.hash.slice(1);
        if (canVisit(p, user)) navigate(p);
        else {
          setPage(user ? "dashboard" : "home");
          setModal(null);
        }
      }
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, [user, authReady]);
  if (!authReady)
    return (
      <p className="loading" role="status">
        Restauration de la session…
      </p>
    );
  const visibleDonations = donations.filter(
    (d) =>
      (!donationFilter || d.status === donationFilter) &&
      (!needScope || d.need_id === needScope.id) &&
      (page !== "tracking" || ["ACCEPTE", "EN_COLLECTE"].includes(d.status)),
  );

  return (
    <div className="shell">
      <aside className={`sidebar ${menuOpen ? "menu-open" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate(user ? "dashboard" : "home");
          }}
        >
          <BookOpen size={43} strokeWidth={1.4} />
          <span>MadrassaSolidarité</span>
        </a>
        <button
          className="mobile-menu-toggle"
          aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={menuOpen}
          aria-controls="main-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
        <nav
          id="main-navigation"
          aria-label="Navigation principale"
          onKeyDown={(e) => {
            if (e.key === "Escape") setMenuOpen(false);
          }}
        >
          {navigation[user?.role || "PUBLIC"].map(([id, Icon, label]) => (
            <button
              key={id}
              className={page === id ? "nav-item active" : "nav-item"}
              aria-current={page === id ? "page" : undefined}
              disabled={id === "publish" && !user?.validated}
              onClick={() => navigate(id)}
            >
              <Icon size={19} />
              {label}
              {page === id && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
      </aside>
      <div className="main-area">
        <header className="topbar">
          {user ? (
            <div className="account">
              <button
                className="avatar"
                aria-label="Mon compte"
                onClick={() => navigate("profile")}
              >
                {user.name.slice(0, 1)}
              </button>
              <div>
                <b>{user.name}</b>
                <small>{labels[user.role]}</small>
              </div>
              <button
                className="icon-button"
                title="Se déconnecter"
                aria-label="Se déconnecter"
                onClick={logout}
              >
                <LogOut size={18} />
              </button>
            </div>
          ) : (
            <button
              className="login-link"
              onClick={() => {
                returnAfterLogin.current = null;
                setModal({ type: "login" });
              }}
            >
              Se connecter
            </button>
          )}
        </header>
        <main
          className={["needs", "give"].includes(page) ? "explorer-main" : ""}
        >
          <div className="breadcrumb" hidden={["needs", "give"].includes(page)}>
            MadrassaSolidarité <ChevronRight size={13} /> {titles[page]}
          </div>
          {notice && (
            <div className="alert success" role="status">
              <Check size={18} />
              {notice}
            </div>
          )}
          {error && (
            <div className="alert error" role="alert">
              {error}
              <button className="text-button" onClick={reload}>
                Réessayer
              </button>
            </div>
          )}
          {user?.role === "BENEFICIAIRE" && !user.validated && (
            <div className="alert warning">
              <Clock size={20} />
              {user.validation_status === "REFUSEE"
                ? `Demande refusée : ${user.rejection_reason}. Corrigez les informations dans Ma structure.`
                : "Votre structure attend sa validation. Vous pourrez publier vos besoins dès son approbation."}
            </div>
          )}
          <div className="page-heading">
            <div>
              <p className="eyebrow">
                {page === "needs" ? "CHAQUE GESTE COMPTE" : "VOTRE ESPACE"}
              </p>
              <h1>{titles[page]}</h1>
              <p>
                {page === "needs"
                  ? "Du matériel utile, là où il fait la différence."
                  : page === "donations"
                    ? "Une traçabilité à chaque étape, jusqu’à la réception."
                    : page === "dashboard"
                      ? "Mesurez l’impact concret de notre solidarité."
                      : "Des informations à jour, une communauté de confiance."}
              </p>
            </div>
            <div className="heading-actions">
              <button
                className="icon-button"
                aria-label="Actualiser"
                onClick={reload}
              >
                <RefreshCw size={18} />
              </button>

              {!user && page === "home" && (
                <button
                  className="primary"
                  onClick={() => setModal({ type: "register" })}
                >
                  Rejoindre le mouvement <ArrowUpRight size={18} />
                </button>
              )}
            </div>
          </div>
          {loading && (
            <p className="loading" role="status">
              Chargement des données…
            </p>
          )}
          {page === "home" && (
            <>
              {" "}
              <section className="hero">
                <div>
                  <span className="hero-tag">
                    <span />
                    LA SOLIDARITÉ EN ACTION
                  </span>
                  <h2>
                    Leur prochaine réussite
                    <br />
                    commence avec vous.
                  </h2>
                  <p>
                    Cahiers, livres ou ordinateurs : trouvez un besoin
                    <br className="desktop-break" /> et accompagnez une école,
                    un don à la fois.
                  </p>
                  <div className="hero-foot">
                    <ShieldCheck size={17} />
                    Structures vérifiées <span>·</span> Dons suivis jusqu’à
                    réception
                  </div>
                </div>
                <div className="hero-art" aria-hidden="true">
                  <div className="art-circle" />
                  <div className="book book-one">
                    <span>M</span>
                    <i />
                  </div>
                  <div className="book book-two">
                    <BookOpen size={58} />
                  </div>
                  <div className="art-badge">
                    <HeartHandshake size={24} />
                    <span>
                      Ensemble,
                      <br />
                      <b>on va plus loin.</b>
                    </span>
                  </div>
                  <span className="spark spark-one">✦</span>
                  <span className="spark spark-two">✧</span>
                </div>
              </section>
              <div className="home-actions">
                <button className="primary" onClick={() => navigate("needs")}>
                  Explorer les besoins <Search size={18} />
                </button>
                <button className="secondary" onClick={() => navigate("give")}>
                  Faire un don <Gift size={18} />
                </button>
              </div>
            </>
          )}
          {(page === "needs" ||
            (page === "give" && user?.role === "DONATEUR")) && (
            <>
              {page === "give" && (
                <p className="give-intro">
                  Sélectionnez le besoin auquel vous souhaitez contribuer, puis
                  indiquez la quantité de matériel proposée.
                </p>
              )}
              <NeedsExplorer
                key={page}
                needs={
                  page === "give"
                    ? needs.filter(
                        (n) =>
                          n.publication_state === "PUBLIE" && n.available > 0,
                      )
                    : needs
                }
                categories={categories}
                filters={filters}
                setFilters={setFilters}
                search={search}
                setSearch={setSearch}
                openNeed={openNeed}
                loading={loading}
                error={error}
                school={schoolScope}
                clearSchool={() => setSchoolScope(null)}
                user={user}
              />
            </>
          )}
          {page === "give" && !user && (
            <section className="panel" aria-label="Connexion pour donner">
              <p>Pour faire un don, connectez-vous avec un compte donateur.</p>
              <button
                className="primary"
                onClick={() => {
                  returnAfterLogin.current = { page: "give" };
                  setModal({ type: "login" });
                }}
              >
                Se connecter
              </button>{" "}
              <button
                className="secondary"
                onClick={() => {
                  returnAfterLogin.current = { page: "give" };
                  setModal({ type: "register" });
                }}
              >
                Créer un compte
              </button>
            </section>
          )}
          {page === "structure" && user?.role === "BENEFICIAIRE" && (
            <StructureSpace reload={reload} version={version} />
          )}
          {page === "structures" && user?.role === "ADMIN" && (
            <StructuresAdmin version={version} reload={reload} />
          )}
          {page === "schools" && (
            <section
              className="schools-list"
              aria-label="Établissements ayant des besoins"
            >
              {schools.map((s) => (
                <article className="school-card" key={s.id}>
                  <School aria-hidden="true" />
                  <div>
                    <h2>{s.name}</h2>
                    <p>
                      {s.region} ·{" "}
                      {needs.filter((n) => n.structure_id === s.id).length}{" "}
                      besoin(s)
                    </p>
                  </div>
                  <button
                    className="secondary"
                    onClick={() => {
                      navigate("needs");
                      setFilters({
                        categoryId: "",
                        region: "",
                        status: "",
                        mine: false,
                      });
                      setSchoolScope(s);
                    }}
                  >
                    Consulter les besoins <ChevronRight size={17} />
                  </button>
                </article>
              ))}
              {!loading && !schools.length && (
                <Empty>Aucun établissement n’a encore publié de besoin.</Empty>
              )}
            </section>
          )}
          {page === "dashboard" && user && dashboard && (
            <RoleDashboard data={dashboard} user={user} navigate={navigate} />
          )}
          {["donations", "tracking"].includes(page) && (
            <section className="panel">
              <div className="section-title">
                <h2>{visibleDonations.length} contribution(s)</h2>
                <span className="muted">Le parcours de chaque don</span>
              </div>
              <Field label="Filtrer les dons par statut">
                <select
                  value={donationFilter}
                  onChange={(e) => setDonationFilter(e.target.value)}
                >
                  <option value="">Tous les statuts</option>
                  {[
                    "PROPOSE",
                    "ACCEPTE",
                    "EN_COLLECTE",
                    "DISTRIBUE",
                    "REFUSE",
                    "ANNULE",
                  ].map((k) => (
                    <option key={k} value={k}>
                      {labels[k]}
                    </option>
                  ))}
                </select>
              </Field>
              {needScope && (
                <p>
                  Dons pour {needScope.material}{" "}
                  <button
                    className="text-button"
                    onClick={() => setNeedScope(null)}
                  >
                    Tous les besoins
                  </button>
                </p>
              )}
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Don / matériel</th>
                      <th>Structure</th>
                      <th>Proposé</th>
                      <th>Accepté</th>
                      <th>Reçu</th>
                      <th>Statut</th>
                      <th>Suivi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleDonations.map((d) => (
                      <tr key={d.id}>
                        <td>
                          <b>{d.material}</b>
                          <small>
                            #{d.id} · {d.donor_name}
                          </small>
                        </td>
                        <td>{d.structure_name}</td>
                        <td>{fmt(d.proposed)}</td>
                        <td>{d.accepted ?? "—"}</td>
                        <td>{fmt(d.received)}</td>
                        <td>
                          <Badge status={d.status} />
                        </td>
                        <td>
                          <button
                            className="secondary small"
                            onClick={() => openDonation(d.id)}
                          >
                            Ouvrir <ChevronRight size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!visibleDonations.length && (
                <Empty>Vos dons et leur historique apparaîtront ici.</Empty>
              )}
            </section>
          )}
          {user?.role === "ADMIN" &&
            ["users", "categories", "history"].includes(page) && (
              <>
                <section className="panel" hidden={page !== "users"}>
                  <h2>Comptes de la communauté</h2>
                  <Field
                    label="Rechercher un utilisateur"
                    value={adminSearch}
                    onChange={(e) => setAdminSearch(e.target.value)}
                  />
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Utilisateur</th>
                          <th>Rôle</th>
                          <th>Structure</th>
                          <th>Validation</th>
                          <th>Accès</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users
                          .filter((u) =>
                            `${u.name} ${u.email} ${u.structure_name || ""} ${labels[u.role]}`
                              .toLocaleLowerCase("fr")
                              .includes(adminSearch.toLocaleLowerCase("fr")),
                          )
                          .map((u) => (
                            <tr key={u.id}>
                              <td>
                                <b>{u.name}</b>
                                <small>{u.email}</small>
                              </td>
                              <td>{labels[u.role]}</td>
                              <td>
                                {u.structure_name || "—"}
                                <small>{u.region}</small>
                              </td>
                              <td>
                                {u.role === "BENEFICIAIRE"
                                  ? u.validated
                                    ? "Validée"
                                    : u.validation_status === "REFUSEE"
                                      ? "Refusée"
                                      : "En attente"
                                  : "—"}
                              </td>
                              <td>{u.active ? "Actif" : "Désactivé"}</td>
                              <td>
                                <div className="inline-actions">
                                  {u.role !== "ADMIN" && (
                                    <button
                                      className="text-button"
                                      onClick={() =>
                                        setModal({ type: "access", data: u })
                                      }
                                    >
                                      {u.active ? "Désactiver" : "Réactiver"}
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </section>
                <section className="panel" hidden={page !== "categories"}>
                  <h2>Catégories de matériel</h2>
                  <p>{categories.map((c) => c.label).join(" · ")}</p>
                  <Form
                    action={(v) => api("/admin/categories", "POST", v)}
                    done={() => success("Catégorie ajoutée.")}
                    submit="Ajouter une catégorie"
                  >
                    <Field
                      label="Libellé de catégorie"
                      name="label"
                      required
                      maxLength={100}
                    />
                  </Form>
                </section>
                <section className="panel" hidden={page !== "history"}>
                  <h2>Historique des actions</h2>
                  <Field
                    label="Rechercher dans l’historique"
                    value={adminSearch}
                    onChange={(e) => setAdminSearch(e.target.value)}
                  />
                  {audit
                    .filter((e) =>
                      `${actionLabels[e.action] || e.action} ${e.author} ${e.reason || ""} ${e.entity_id}`
                        .toLocaleLowerCase("fr")
                        .includes(adminSearch.toLocaleLowerCase("fr")),
                    )
                    .map((e) => (
                      <p key={e.id} className="audit-row">
                        <ShieldCheck size={16} />
                        {actionLabels[e.action] || e.action} · #{e.entity_id} ·{" "}
                        {e.author}
                        {e.reason && <span>{e.reason}</span>}
                        <small>{date(e.created_at)}</small>
                      </p>
                    ))}
                  {!audit.length && (
                    <p className="muted">Aucune modification.</p>
                  )}
                </section>
              </>
            )}
          {page === "profile" && user && (
            <div className="dashboard-grid">
              <section className="panel">
                <h2>Informations personnelles</h2>
                <p className="muted">
                  {user.email} · {labels[user.role]}
                </p>
                <Form
                  action={(v) => api("/me", "PUT", v)}
                  done={(u) => {
                    setUser(u);
                    success("Profil mis à jour.");
                  }}
                >
                  <Field
                    label="Nom complet"
                    name="name"
                    defaultValue={user.name}
                    required
                    maxLength={150}
                  />
                  <Field
                    label="Téléphone"
                    name="phone"
                    type="tel"
                    defaultValue={user.phone}
                    maxLength={30}
                  />
                </Form>
                {user.structure_name && (
                  <div className="structure-summary">
                    <h3>{user.structure_name}</h3>
                    <p>
                      {user.address} · {user.region}
                    </p>
                    <Badge
                      status={
                        user.validated
                          ? "Structure validée"
                          : user.validation_status === "REFUSEE"
                            ? "Structure refusée"
                            : "Validation en attente"
                      }
                    />
                  </div>
                )}
              </section>
              <section className="panel">
                <h2>Sécurité du compte</h2>
                <p className="muted">
                  Le changement de mot de passe déconnecte toutes vos sessions.
                </p>
                <Form
                  action={(v) => api("/me/password", "PUT", v)}
                  done={() => {
                    setToken(null);
                    setUser(null);
                    resetPrivate();
                    setPage("home");
                    history.replaceState(null, "", "#home");
                    success("Mot de passe modifié. Reconnectez-vous.");
                  }}
                  submit="Modifier le mot de passe"
                >
                  <Field
                    label="Mot de passe actuel"
                    name="currentPassword"
                    type="password"
                    required
                    autoComplete="current-password"
                  />
                  <Field
                    label="Nouveau mot de passe (12 caractères minimum)"
                    name="newPassword"
                    type="password"
                    minLength={12}
                    maxLength={64}
                    required
                    autoComplete="new-password"
                  />
                </Form>
              </section>
            </div>
          )}
          <footer>
            <span>MadrassaSolidarité</span>
            <span>Chaque don ouvre un avenir.</span>
            <span>Projet de fin d’année · 2026</span>
          </footer>
        </main>
      </div>
      {modal && (
        <Modal
          title={
            {
              login: "Heureux de vous retrouver",
              register: "Rejoindre MadrassaSolidarité",
              need: "Publier un besoin",
              editNeed: "Modifier le besoin",
              needDetail: modal.data?.material,
              donation: `Don #${modal.data?.id} · ${modal.data?.material}`,
              validate: "Valider cette structure",
              access: "Modifier l’accès",
            }[modal.type]
          }
          close={() => setModal(null)}
        >
          {modal.type === "login" && (
            <>
              <p className="muted">Connectez-vous à votre espace solidaire.</p>
              <Form
                action={(v) => api("/auth/login", "POST", v)}
                done={(r) => {
                  setToken(r.token);
                  setUser(r.user);
                  setModal(null);
                  const destination = returnAfterLogin.current;
                  returnAfterLogin.current = null;
                  const next = canVisit(destination?.page, r.user)
                    ? destination.page
                    : "dashboard";
                  setPage(next);
                  history.replaceState(null, "", `#${next}`);
                  if (destination?.need && r.user.role === "DONATEUR")
                    setModal({ type: "needDetail", data: destination.need });
                }}
                submit="Se connecter"
              >
                <Field
                  label="Adresse e-mail"
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                />
                <Field
                  label="Mot de passe"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                />
              </Form>
              <p>
                Pas encore de compte ?{" "}
                <button
                  className="text-button"
                  onClick={() => setModal({ type: "register" })}
                >
                  S’inscrire
                </button>
              </p>
            </>
          )}
          {modal.type === "register" && (
            <Registration
              done={() => {
                setModal({ type: "login" });
                setNotice("Compte créé. Vous pouvez vous connecter.");
              }}
            />
          )}
          {["need", "editNeed"].includes(modal.type) &&
            user?.role !== "DONATEUR" &&
            user && (
              <NeedEditor
                data={modal.data}
                categories={categories}
                done={() => {
                  setPage("needs");
                  success(
                    modal.type === "need"
                      ? "Votre besoin est publié."
                      : "Besoin modifié.",
                  );
                }}
              />
            )}
          {modal.type === "needDetail" && (
            <>
              <Badge status={modal.data.status} />
              <h3>{modal.data.structure_name}</h3>
              <p className="location">
                <MapPin size={16} />
                {modal.data.region} · {modal.data.address}
              </p>
              <p className="description">
                {modal.data.description || "Aucune précision supplémentaire."}
              </p>
              <div className="detail-numbers">
                <span>
                  <b>{fmt(modal.data.requested)}</b>Demandés
                </span>
                <span>
                  <b>{fmt(modal.data.received)}</b>Reçus
                </span>
                <span>
                  <b>{fmt(modal.data.reserved)}</b>Réservés
                </span>
                <span>
                  <b>{fmt(modal.data.available)}</b>Disponibles
                </span>
              </div>
              {user &&
                (user.role === "ADMIN" ||
                  (user.role === "BENEFICIAIRE" &&
                    user.structure_id === modal.data.structure_id)) && (
                  <section className="action-panel">
                    <p>
                      Publication :{" "}
                      {modal.data.publication_state === "ARCHIVE"
                        ? "Archivé"
                        : "Publié"}
                    </p>
                    <button
                      className="secondary"
                      onClick={() => {
                        setNeedScope(modal.data);
                        setModal(null);
                        setPage("donations");
                      }}
                    >
                      Consulter les dons associés
                    </button>
                    {modal.data.publication_state === "PUBLIE" && (
                      <>
                        <button
                          className="secondary"
                          onClick={() =>
                            setModal({ type: "editNeed", data: modal.data })
                          }
                        >
                          Modifier le besoin
                        </button>
                        <Form
                          action={() => {
                            if (
                              !window.confirm(
                                "Archiver définitivement ce besoin ?",
                              )
                            )
                              throw new Error("Archivage annulé.");
                            return api(
                              `/needs/${modal.data.id}/archive`,
                              "POST",
                            );
                          }}
                          done={() => success("Besoin archivé.")}
                          submit="Archiver le besoin"
                        >
                          <p>
                            Les dons actifs doivent être résolus avant
                            l’archivage.
                          </p>
                        </Form>
                      </>
                    )}
                  </section>
                )}
              {user?.role === "DONATEUR" ? (
                <DonationWizard
                  need={modal.data}
                  done={() => {
                    setPage("donations");
                    history.replaceState(null, "", "#donations");
                    success(
                      "Proposition envoyée. L’administration examinera votre contribution.",
                    );
                  }}
                />
              ) : (
                !user && (
                  <button
                    className="primary"
                    onClick={() => {
                      returnAfterLogin.current = { page, need: modal.data };
                      setModal({ type: "login" });
                    }}
                  >
                    Se connecter pour contribuer <HeartHandshake size={18} />
                  </button>
                )
              )}
            </>
          )}
          {modal.type === "donation" && (
            <DonationDetail
              data={modal.data}
              user={user}
              refresh={refreshDonation}
            />
          )}
          {modal.type === "access" && (
            <Form
              action={() =>
                api(`/admin/users/${modal.data.id}/access`, "PUT", {
                  active: !modal.data.active,
                })
              }
              done={() => success("Accès mis à jour.")}
              submit={
                modal.data.active
                  ? "Désactiver le compte"
                  : "Réactiver le compte"
              }
            >
              <p>
                {modal.data.name} · {modal.data.email}
              </p>
              <p>
                {modal.data.active
                  ? "Les sessions seront révoquées et la connexion sera bloquée."
                  : "Cette personne pourra à nouveau se connecter."}
              </p>
            </Form>
          )}
        </Modal>
      )}
    </div>
  );
}

function Registration({ done }) {
  const [role, setRole] = useState("DONATEUR");
  return (
    <Form
      action={(v) => api("/auth/register", "POST", v)}
      done={done}
      submit="Créer mon compte"
    >
      <Field label="Je souhaite">
        <select
          name="role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="DONATEUR">Donner du matériel</option>
          <option value="BENEFICIAIRE">
            Représenter une structure bénéficiaire
          </option>
        </select>
      </Field>
      <Field label="Nom complet" name="name" required maxLength={150} />
      <Field
        label="Adresse e-mail"
        name="email"
        type="email"
        required
        maxLength={254}
        autoComplete="username"
      />
      <Field
        label="Mot de passe (12 caractères minimum)"
        name="password"
        type="password"
        minLength={12}
        maxLength={64}
        required
        autoComplete="new-password"
      />
      {role === "BENEFICIAIRE" && (
        <>
          <Field
            label="Nom de la structure"
            name="structureName"
            required
            maxLength={150}
          />
          <Field label="Type de structure">
            <select name="structureType">
              <option value="ETABLISSEMENT">Établissement scolaire</option>
              <option value="ASSOCIATION">Association</option>
            </select>
          </Field>
          <Field label="Région">
            <select name="region">
              {regions.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          <Field
            label="Adresse de la structure"
            name="address"
            required
            maxLength={300}
          />
          <p className="alert warning">
            L’administration devra valider votre structure avant votre première
            publication.
          </p>
        </>
      )}
    </Form>
  );
}

function DonationDetail({ data: d, user, refresh }) {
  const [actionError, setActionError] = useState(""),
    [busy, setBusy] = useState(false);
  const finish = async (id) => {
    if (busy) return;
    setBusy(true);
    setActionError("");
    try {
      await api(`/donations/${d.id}/operations/${id}/complete`, "POST");
      await refresh();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const admin = user.role === "ADMIN";
  const collection = d.operations.find((o) => o.type === "COLLECTE");
  const distribution = d.operations.find((o) => o.type === "DISTRIBUTION");
  const nextOperation =
    d.status === "ACCEPTE" && !collection
      ? "COLLECTE"
      : d.status === "EN_COLLECTE" && !distribution
        ? "DISTRIBUTION"
        : null;
  const [reschedule, setReschedule] = useState(null);
  const [closing, setClosing] = useState(null);
  const closed = ["REFUSE", "ANNULE"].includes(d.status);

  return (
    <>
      <div className="donation-heading">
        <Badge status={d.status} />
        <p>
          {d.donor_name} → {d.structure_name}
        </p>
      </div>
      <div className="detail-numbers">
        <span>
          <b>{d.proposed}</b>Proposés
        </span>
        <span>
          <b>{d.accepted ?? "—"}</b>Acceptés
        </span>
        <span>
          <b>{d.received}</b>Reçus
        </span>
      </div>
      {admin && d.status === "PROPOSE" && d.need.available > 0 && (
        <section className="action-panel">
          <h3>Accepter la proposition</h3>
          <Form
            action={(v) =>
              api(`/donations/${d.id}/accept`, "POST", {
                quantity: Number(v.quantity),
              })
            }
            done={refresh}
            submit="Accepter et réserver"
          >
            <Field
              label="Quantité acceptée"
              name="quantity"
              type="number"
              min={1}
              max={Math.min(d.proposed, d.need.available)}
              defaultValue={Math.min(d.proposed, d.need.available)}
              required
            />
            <p className="muted">
              Disponible actuel : {d.need.available}. Une acceptation partielle
              est possible.
            </p>
          </Form>
        </section>
      )}
      {admin && d.status === "PROPOSE" && d.need.available <= 0 && (
        <p className="alert warning">
          Ce besoin n’a plus de quantité disponible pour une acceptation.
        </p>
      )}
      {admin && d.status === "PROPOSE" && (
        <button className="secondary" onClick={() => setClosing("reject")}>
          Refuser la proposition
        </button>
      )}
      {((user.role === "DONATEUR" && d.status === "PROPOSE") ||
        (admin && ["PROPOSE", "ACCEPTE"].includes(d.status))) && (
        <button className="secondary" onClick={() => setClosing("cancel")}>
          Annuler le don
        </button>
      )}
      {closing && !closed && (
        <Form
          action={(v) => {
            if (
              !window.confirm(
                closing === "reject"
                  ? "Refuser définitivement cette proposition ?"
                  : "Annuler définitivement ce don et libérer sa réservation éventuelle ?",
              )
            )
              throw new Error("Action annulée.");
            return api(`/donations/${d.id}/${closing}`, "POST", v);
          }}
          done={async () => {
            setClosing(null);
            await refresh();
          }}
          submit={
            closing === "reject"
              ? "Confirmer le refus"
              : "Confirmer l’annulation"
          }
        >
          <Field label="Motif" name="reason" required maxLength={1000} />
        </Form>
      )}
      <h3>Étapes du don</h3>
      <ol className="timeline">
        {[
          ["Proposition envoyée", true],
          ["Proposition acceptée", d.accepted != null],
          ["Collecte planifiée", !!collection],
          ["Matériel collecté", !!collection?.completed_at],
          ["Distribution planifiée", !!distribution],
          ["Matériel remis", !!distribution?.completed_at],
          ["Réception confirmée", d.status === "DISTRIBUE"],
        ].map(([label, complete]) => (
          <li key={label}>
            <span className="timeline-dot" />
            <div>
              {complete ? "✓ " : ""}
              {label}
              {!complete && (closed ? " — sans suite" : " — à venir")}
            </div>
          </li>
        ))}
      </ol>
      <h3>Collecte & distribution</h3>
      {!d.operations.length && (
        <p className="muted">Aucune opération planifiée.</p>
      )}
      {d.operations.map((o) => (
        <div className="operation" key={o.id}>
          <Truck size={20} />
          <div>
            <b>
              {o.type === "COLLECTE" ? "Collecte" : "Distribution"} ·{" "}
              {o.location}
            </b>
            <small>
              Prévue : {date(o.scheduled_at)} · Par {o.author}
            </small>
            {o.completed_at && <small>Réalisée : {date(o.completed_at)}</small>}
          </div>
          {admin &&
            !o.completed_at &&
            ((o.type === "COLLECTE" && d.status === "ACCEPTE") ||
              (o.type === "DISTRIBUTION" && d.status === "EN_COLLECTE")) && (
              <button
                className="secondary small"
                disabled={busy}
                onClick={() => finish(o.id)}
              >
                Marquer réalisée
              </button>
            )}
          {admin && !o.completed_at && !closed && (
            <button className="text-button" onClick={() => setReschedule(o)}>
              Reprogrammer
            </button>
          )}
          {o.completed_at && <Check size={18} />}
        </div>
      ))}
      {actionError && (
        <p role="alert" className="alert error">
          {actionError}
        </p>
      )}
      {admin && reschedule && !closed && (
        <Form
          key={reschedule.id}
          action={(v) =>
            api(`/donations/${d.id}/operations/${reschedule.id}`, "PUT", {
              ...v,
              type: reschedule.type,
              scheduledAt: new Date(v.scheduledAt).toISOString(),
            })
          }
          done={async () => {
            setReschedule(null);
            await refresh();
          }}
          submit="Enregistrer la reprogrammation"
        >
          <Field
            label="Nouveau lieu"
            name="location"
            defaultValue={reschedule.location}
            required
            maxLength={300}
          />
          <Field
            label="Nouvelle date prévue"
            name="scheduledAt"
            type="datetime-local"
            required
          />
        </Form>
      )}
      {admin && nextOperation && (
        <details className="action-panel">
          <summary>Planifier une opération</summary>
          <Form
            action={(v) =>
              api(`/donations/${d.id}/operations`, "POST", {
                ...v,
                scheduledAt: new Date(v.scheduledAt).toISOString(),
              })
            }
            done={refresh}
            submit="Enregistrer la planification"
          >
            <Field label="Opération">
              <select
                name="type"
                defaultValue={
                  d.status === "ACCEPTE" ? "COLLECTE" : "DISTRIBUTION"
                }
              >
                <option value={nextOperation}>
                  {nextOperation === "COLLECTE" ? "Collecte" : "Distribution"}
                </option>
              </select>
            </Field>
            <Field
              label="Lieu de rendez-vous"
              name="location"
              required
              maxLength={300}
            />
            <Field
              label="Date prévue (heure locale)"
              name="scheduledAt"
              type="datetime-local"
              required
            />
          </Form>
        </details>
      )}
      {user.role === "BENEFICIAIRE" &&
        d.status === "EN_COLLECTE" &&
        distribution?.completed_at && (
          <section className="action-panel">
            <h3>Confirmer la réception</h3>
            <Form
              action={(v) => {
                if (
                  !window.confirm(
                    `Confirmer définitivement la réception de ${v.quantity} article(s) ?`,
                  )
                )
                  throw new Error("Confirmation annulée.");
                return api(`/donations/${d.id}/receive`, "POST", {
                  quantity: Number(v.quantity),
                });
              }}
              done={refresh}
              submit="Confirmer définitivement"
            >
              <Field
                label="Quantité réellement reçue"
                name="quantity"
                type="number"
                min={1}
                max={d.accepted}
                required
                defaultValue={d.accepted}
              />
              <p className="muted">
                Cette confirmation unique clôture le don et libère les quantités
                non reçues. La remise doit avoir été enregistrée par
                l’administration.
              </p>
            </Form>
          </section>
        )}
      {d.receipt.map((r) => (
        <div className="alert success" key={r.id}>
          <Check size={20} />
          Réception de {r.quantity} article(s), confirmée par {r.author}, le{" "}
          {date(r.created_at)}.
        </div>
      ))}
      <h3>Historique du don</h3>
      <ol className="timeline">
        {d.events.map((e) => (
          <li key={e.id}>
            <span className="timeline-dot" />
            <div>
              <b>{labels[e.new_status]}</b>
              {e.reason && <p>Motif : {e.reason}</p>}
              <p>
                {e.author} · {date(e.created_at)}
              </p>
              <small>
                {e.old_status
                  ? `${labels[e.old_status]} → ${labels[e.new_status]}`
                  : "Création de la proposition"}
              </small>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
