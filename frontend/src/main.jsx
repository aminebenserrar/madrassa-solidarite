import React, { useEffect, useRef, useState, useId } from "react";
import { createRoot } from "react-dom/client";
import {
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
  GraduationCap,
  RefreshCw,
} from "lucide-react";
import { api, hasToken, setToken } from "./api";
import "./style.css";

const labels = {
  PROPOSE: "Proposé",
  ACCEPTE: "Accepté",
  EN_COLLECTE: "En cours de collecte",
  DISTRIBUE: "Distribué",
  EN_ATTENTE: "En attente",
  PARTIELLEMENT_SATISFAIT: "Partiellement satisfait",
  SATISFAIT: "Satisfait",
  DONATEUR: "Donateur",
  BENEFICIAIRE: "Structure bénéficiaire",
  ADMIN: "Administration",
};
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
function Badge({ status }) {
  return <span className={`badge ${status}`}>{labels[status] || status}</span>;
}
function Field({ label, children, ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children ? (
        React.cloneElement(children, { id })
      ) : (
        <input id={id} {...props} />
      )}
    </div>
  );
}
function Empty({ children }) {
  return (
    <div className="empty">
      <Package size={32} />
      <h3>Aucun élément pour le moment</h3>
      <p>{children}</p>
    </div>
  );
}
function Form({
  action,
  done,
  children,
  submit = "Enregistrer",
  className = "",
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <form
      className={className}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const values = Object.fromEntries(new FormData(e.currentTarget));
        setBusy(true);
        setError("");
        try {
          const result = await action(values);
          await done?.(result);
        } catch (err) {
          setError(err.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy}>
        {children}
        {error && (
          <p className="alert error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" type="submit">
          {busy ? "En cours…" : submit}
          <ChevronRight size={16} />
        </button>
      </fieldset>
    </form>
  );
}
function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-labelledby="modal-title">
      <div className="modal-head">
        <h2 id="modal-title">{title}</h2>
        <button className="icon-button" aria-label="Fermer" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function App() {
  const [user, setUser] = useState(null),
    [page, setPage] = useState("needs"),
    [modal, setModal] = useState(null);
  const [needs, setNeeds] = useState([]),
    [categories, setCategories] = useState([]),
    [regionList, setRegionList] = useState([]),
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
  useEffect(() => {
    if (hasToken())
      api("/me")
        .then(setUser)
        .catch((e) => setError(e.message));
    const expired = () => {
      setUser(null);
      setPage("needs");
      setModal(null);
      setError("Votre session a expiré. Veuillez vous reconnecter.");
    };
    window.addEventListener("session-expired", expired);
    return () => window.removeEventListener("session-expired", expired);
  }, []);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(""), 6000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const query = new URLSearchParams(
      Object.entries(filters).filter(
        ([k, v]) => v && (k !== "mine" || user?.role === "BENEFICIAIRE"),
      ),
    );
    Promise.all([
      api("/needs?" + query),
      api("/categories"),
      api("/regions"),
      user ? api("/donations") : [],
      user ? api("/dashboard") : null,
      user?.role === "ADMIN" ? api("/admin/users") : [],
      user?.role === "ADMIN" ? api("/admin/access-history") : [],
    ])
      .then(([n, c, r, d, s, u, a]) => {
        if (active) {
          setNeeds(n);
          setCategories(c);
          setRegionList(r);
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
  }, [user, filters, version]);
  const navigate = (p) => {
    setPage(p);
    setSearch("");
    setError("");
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
    navigate("needs");
    setModal(null);
  };
  const titles = {
    needs: "Les besoins des écoles",
    dashboard: "Vue d’ensemble",
    donations:
      user?.role === "DONATEUR" ? "Mes contributions" : "Suivi des dons",
    users: "Structures & accès",
    profile: "Mon profil",
  };
  const filtered = needs.filter((n) =>
    (n.material + " " + n.structure_name)
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const stats = dashboard?.totals;
  return (
    <div className="shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("needs");
          }}
        >
          <span className="brand-mark">
            <BookOpen size={24} />
          </span>
          <span>
            Madrassa<span className="brand-sub">Solidarité</span>
          </span>
        </a>
        <div className="nav-caption">ESPACE SOLIDAIRE</div>
        <nav aria-label="Navigation principale">
          {[
            ["needs", BookOpen, "Explorer les besoins"],
            ...(user
              ? [
                  ["dashboard", LayoutDashboard, "Tableau de bord"],
                  [
                    "donations",
                    HeartHandshake,
                    user.role === "DONATEUR"
                      ? "Mes contributions"
                      : "Suivi des dons",
                  ],
                ]
              : []),
            ...(user?.role === "ADMIN"
              ? [["users", Users, "Structures & accès"]]
              : []),
            ...(user ? [["profile", UserRound, "Mon profil"]] : []),
          ].map(([id, Icon, label]) => (
            <button
              key={id}
              className={page === id ? "nav-item active" : "nav-item"}
              onClick={() => navigate(id)}
            >
              <Icon size={19} />
              {label}
              {page === id && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="mission">
            <GraduationCap />
            <h3>Un don, un avenir.</h3>
            <p>Ensemble, donnons à chaque élève les moyens d’apprendre.</p>
            <span>
              Pour les écoles du Maroc <HeartHandshake size={14} />
            </span>
          </div>
          <p className="prototype">PFA · Prototype de démonstration</p>
        </div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <span>La solidarité au service de l’éducation</span>
          {user ? (
            <div className="account">
              <div className="avatar">{user.name.slice(0, 1)}</div>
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
              className="secondary"
              onClick={() => setModal({ type: "login" })}
            >
              Se connecter <ArrowUpRight size={16} />
            </button>
          )}
        </header>
        <main>
          <div className="breadcrumb">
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
              Votre structure attend sa validation. Vous pourrez publier vos
              besoins dès son approbation.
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
              {page === "needs" && user?.role === "BENEFICIAIRE" && (
                <button
                  className="primary"
                  disabled={!user.validated}
                  onClick={() => setModal({ type: "need" })}
                >
                  <Plus size={18} />
                  Publier un besoin
                </button>
              )}
              {!user && (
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
          {page === "needs" && (
            <>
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
              <section className="filter-bar" aria-label="Filtres des besoins">
                <label className="search-box">
                  <Search size={18} />
                  <input
                    aria-label="Rechercher un matériel ou une école"
                    placeholder="Rechercher un matériel, une école…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Filtrer par catégorie"
                  value={filters.categoryId}
                  onChange={(e) =>
                    setFilters({ ...filters, categoryId: e.target.value })
                  }
                >
                  <option value="">Toutes les catégories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filtrer par région"
                  value={filters.region}
                  onChange={(e) =>
                    setFilters({ ...filters, region: e.target.value })
                  }
                >
                  <option value="">Toutes les régions</option>
                  {regionList.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </section>
              <div className="list-toolbar">
                <div className="tabs" aria-label="Statut des besoins">
                  {[
                    ["", "Tous"],
                    ["EN_ATTENTE", "En attente"],
                    ["PARTIELLEMENT_SATISFAIT", "Partiellement satisfaits"],
                    ["SATISFAIT", "Satisfaits"],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      className={filters.status === id ? "selected" : ""}
                      onClick={() => setFilters({ ...filters, status: id })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {user?.role === "BENEFICIAIRE" ? (
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={filters.mine}
                      onChange={(e) =>
                        setFilters({ ...filters, mine: e.target.checked })
                      }
                    />
                    Ma structure
                  </label>
                ) : (
                  <span className="muted">
                    {filtered.length} besoin{filtered.length > 1 ? "s" : ""}
                  </span>
                )}
              </div>
              <div className="needs-grid">
                {filtered.map((n) => (
                  <article className="need-card" key={n.id}>
                    <div className="card-top">
                      <span className="category-icon">
                        <BookOpen size={23} />
                      </span>
                      <Badge status={n.status} />
                    </div>
                    <p className="category-label">{n.category}</p>
                    <h3>{n.material}</h3>
                    <p className="school">{n.structure_name}</p>
                    <p className="location">
                      <MapPin size={14} />
                      {n.region}
                    </p>
                    <div className="progress-label">
                      <span>
                        <b>{fmt(n.received)}</b> / {fmt(n.requested)} reçus
                      </span>
                      <b>{Math.round((n.received / n.requested) * 100)} %</b>
                    </div>
                    <progress max={n.requested} value={n.received} />
                    <div className="card-meta">
                      <span>{fmt(n.available)} à réserver</span>
                      <span>{fmt(n.reserved)} en chemin</span>
                    </div>
                    <button
                      className="card-cta"
                      onClick={() => setModal({ type: "needDetail", data: n })}
                    >
                      {user?.role === "DONATEUR" && n.available > 0
                        ? "Contribuer à ce besoin"
                        : "Voir le besoin"}
                      <ArrowUpRight size={17} />
                    </button>
                  </article>
                ))}
              </div>
              {!loading && !filtered.length && (
                <Empty>
                  Essayez d’autres filtres ou publiez le premier besoin.
                </Empty>
              )}
            </>
          )}
          {page === "dashboard" && stats && (
            <>
              <div className="stats-grid">
                {[
                  ["Besoins en attente", stats.waiting, Clock],
                  ["Partiellement satisfaits", stats.partial, Package],
                  ["Besoins satisfaits", stats.satisfied, Check],
                  ["Articles reçus", stats.received, HeartHandshake],
                ].map(([label, value, Icon]) => (
                  <div className="stat-card" key={label}>
                    <span>
                      {label}
                      <Icon size={20} />
                    </span>
                    <strong>{fmt(value)}</strong>
                    <small>
                      {label === "Articles reçus"
                        ? `${fmt(stats.reserved)} articles réservés`
                        : "Calculé à partir des réceptions"}
                    </small>
                  </div>
                ))}
              </div>
              <div className="dashboard-grid">
                {[
                  ["category", "Par catégorie"],
                  ["region", "Par région"],
                  ["structure_name", "Par établissement ou association"],
                ].map(([key, title]) => (
                  <section className="panel" key={key}>
                    <h2>{title}</h2>
                    <p className="muted">Articles reçus / articles demandés</p>
                    {dashboard[key].length ? (
                      dashboard[key].map((row) => (
                        <div className="chart-row" key={row.label}>
                          <div>
                            <span>{row.label}</span>
                            <b>
                              {fmt(row.received)} / {fmt(row.requested)}
                            </b>
                          </div>
                          <progress value={row.received} max={row.requested} />
                          <small>
                            {row.needs} besoin(s) · {fmt(row.reserved)} réservés
                          </small>
                        </div>
                      ))
                    ) : (
                      <Empty>Aucune réception pour le moment.</Empty>
                    )}
                  </section>
                ))}
              </div>
            </>
          )}
          {page === "donations" && (
            <section className="panel">
              <div className="section-title">
                <h2>{donations.length} contribution(s)</h2>
                <span className="muted">Le parcours de chaque don</span>
              </div>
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
                    {donations.map((d) => (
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
              {!donations.length && (
                <Empty>Vos dons et leur historique apparaîtront ici.</Empty>
              )}
            </section>
          )}
          {page === "users" && (
            <>
              <section className="panel">
                <h2>Comptes de la communauté</h2>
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
                      {users.map((u) => (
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
                                : "En attente"
                              : "—"}
                          </td>
                          <td>{u.active ? "Actif" : "Désactivé"}</td>
                          <td>
                            <div className="inline-actions">
                              {u.role === "BENEFICIAIRE" && !u.validated && (
                                <button
                                  className="secondary small"
                                  onClick={() =>
                                    setModal({ type: "validate", data: u })
                                  }
                                >
                                  Valider
                                </button>
                              )}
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
              <section className="panel">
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
              <section className="panel">
                <h2>Historique des accès</h2>
                {audit.map((e) => (
                  <p key={e.id} className="audit-row">
                    <ShieldCheck size={16} />
                    {
                      {
                        VALIDATION_STRUCTURE: "Validation de structure",
                        ACTIVATION: "Activation de compte",
                        DESACTIVATION: "Désactivation de compte",
                      }[e.action]
                    }{" "}
                    · #{e.target_structure_id || e.target_user_id} · {e.author}
                    <small>{date(e.created_at)}</small>
                  </p>
                ))}
                {!audit.length && <p className="muted">Aucune modification.</p>}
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
                    navigate("needs");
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
                  navigate("dashboard");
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
          {modal.type === "need" && (
            <Form
              action={(v) =>
                api("/needs", "POST", {
                  ...v,
                  categoryId: Number(v.categoryId),
                  requested: Number(v.requested),
                })
              }
              done={() => success("Votre besoin est publié.")}
              submit="Publier le besoin"
            >
              <Field
                label="Matériel demandé"
                name="material"
                placeholder="Ex. Cahiers 96 pages"
                required
                maxLength={150}
              />
              <Field label="Catégorie">
                <select name="categoryId" required>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Quantité demandée"
                name="requested"
                type="number"
                min={1}
                max={1000000}
                required
              />
              <Field label="Précisions utiles">
                <textarea
                  name="description"
                  maxLength={2000}
                  placeholder="Format, état souhaité, usage prévu…"
                />
              </Field>
              <p className="muted">
                Localisation : {user.region} · {user.address}
              </p>
            </Form>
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
              {user?.role === "DONATEUR" ? (
                <Form
                  action={(v) =>
                    api("/donations", "POST", {
                      needId: modal.data.id,
                      quantity: Number(v.quantity),
                    })
                  }
                  done={() =>
                    success(
                      "Proposition envoyée. L’administration examinera votre contribution.",
                    )
                  }
                  submit="Proposer ce don"
                >
                  <Field
                    label="Quantité proposée"
                    name="quantity"
                    type="number"
                    min={1}
                    max={1000000}
                    required
                  />
                  <p className="muted">
                    Une proposition ne réserve pas de quantité. L’administration
                    pourra accepter tout ou partie de votre don.
                  </p>
                </Form>
              ) : (
                !user && (
                  <button
                    className="primary"
                    onClick={() => setModal({ type: "login" })}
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
          {modal.type === "validate" && (
            <Form
              action={() =>
                api(
                  `/admin/structures/${modal.data.structure_id}/validate`,
                  "PUT",
                )
              }
              done={() =>
                success("Structure validée. Elle peut désormais publier.")
              }
              submit="Valider la structure"
            >
              <p>
                <b>{modal.data.structure_name}</b>
              </p>
              <p>
                {modal.data.address} · {modal.data.region}
              </p>
              <p>Cette validation autorise la publication de ses besoins.</p>
            </Form>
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
      {admin && d.status === "PROPOSE" && (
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
              max={d.proposed}
              defaultValue={d.proposed}
              required
            />
            <p className="muted">
              La quantité doit rester dans la limite disponible du besoin. Une
              acceptation partielle est possible.
            </p>
          </Form>
        </section>
      )}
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
          {o.completed_at && <Check size={18} />}
        </div>
      ))}
      {actionError && (
        <p role="alert" className="alert error">
          {actionError}
        </p>
      )}
      {admin && ["ACCEPTE", "EN_COLLECTE"].includes(d.status) && (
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
                <option value="COLLECTE">Collecte</option>
                <option value="DISTRIBUTION">Distribution</option>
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
      {user.role === "BENEFICIAIRE" && d.status === "EN_COLLECTE" && (
        <section className="action-panel">
          <h3>Confirmer la réception</h3>
          <Form
            action={(v) =>
              api(`/donations/${d.id}/receive`, "POST", {
                quantity: Number(v.quantity),
              })
            }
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
