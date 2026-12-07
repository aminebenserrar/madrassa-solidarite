import React, { useEffect, useRef, useState, useId } from "react";
import {
  Search,
  SlidersHorizontal,
  ChevronRight,
  BookOpen,
  Notebook,
  Backpack,
  Monitor,
  Package,
  X,
} from "lucide-react";

const statuses = {
  EN_ATTENTE: "En attente",
  PARTIELLEMENT_SATISFAIT: "Partiellement satisfait",
  SATISFAIT: "Satisfait",
};
const empty = { categoryId: "", region: "", status: "" };
export function MaterialIcon({ material }) {
  const Icon = /cahier/i.test(material)
    ? Notebook
    : /cartable/i.test(material)
      ? Backpack
      : /ordinateur|informatique/i.test(material)
        ? Monitor
        : /livre/i.test(material)
          ? BookOpen
          : Package;
  return <Icon aria-hidden="true" size={28} strokeWidth={1.5} />;
}
export default function NeedsExplorer({
  needs,
  categories,
  filters,
  setFilters,
  search,
  setSearch,
  openNeed,
  loading,
  error,
  school,
  clearSchool,
  user,
}) {
  const [open, setOpen] = useState(false),
    [draft, setDraft] = useState(empty);
  const anchor = useRef(),
    toggle = useRef(),
    first = useRef();
  const id = useId();
  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const outside = (e) => {
      if (!anchor.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const count = ["categoryId", "region", "status"].filter(
    (k) => filters[k],
  ).length;
  const regionOptions = [...new Set(needs.map((n) => n.region))].sort((a, b) =>
    a.localeCompare(b, "fr"),
  );
  const rows = needs.filter(
    (n) =>
      (!filters.categoryId ||
        String(n.category_id) === String(filters.categoryId)) &&
      (!filters.region || n.region === filters.region) &&
      (!filters.status || n.status === filters.status) &&
      (!filters.mine ||
        user?.role !== "BENEFICIAIRE" ||
        n.structure_id === user.structure_id) &&
      (!school || n.structure_id === school.id) &&
      `${n.material} ${n.structure_name} ${n.region}`
        .toLocaleLowerCase("fr")
        .includes(search.trim().toLocaleLowerCase("fr")),
  );
  return (
    <section className="explorer" aria-label="Liste des besoins">
      {school && (
        <div className="school-scope">
          Besoins de {school.name}
          <button className="text-button" onClick={clearSchool}>
            Toutes les écoles <X size={15} />
          </button>
        </div>
      )}
      <div className="explorer-toolbar">
        <label className="need-search">
          <Search size={25} aria-hidden="true" />
          <input
            aria-label="Rechercher un besoin"
            placeholder="Rechercher un besoin…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="filter-anchor" ref={anchor}>
          <button
            ref={toggle}
            className="filter-toggle"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => {
              if (!open)
                setDraft({
                  categoryId: filters.categoryId,
                  region: filters.region,
                  status: filters.status,
                });
              setOpen(!open);
            }}
          >
            <SlidersHorizontal size={24} />
            Filtres{count > 0 && <span className="filter-count">{count}</span>}
          </button>
          {open && (
            <form
              id={id}
              className="filter-popover"
              aria-label="Filtres des besoins"
              onSubmit={(e) => {
                e.preventDefault();
                setFilters({ ...filters, ...draft });
                setOpen(false);
                toggle.current?.focus();
              }}
            >
              <label htmlFor={`${id}-category`}>Catégorie</label>
              <select
                ref={first}
                id={`${id}-category`}
                value={draft.categoryId}
                onChange={(e) =>
                  setDraft({ ...draft, categoryId: e.target.value })
                }
              >
                <option value="">Toutes les catégories</option>
                {categories.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <label htmlFor={`${id}-region`}>Région</label>
              <select
                id={`${id}-region`}
                value={draft.region}
                onChange={(e) => setDraft({ ...draft, region: e.target.value })}
              >
                <option value="">Toutes les régions</option>
                {regionOptions.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
              <label htmlFor={`${id}-status`}>Statut</label>
              <select
                id={`${id}-status`}
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value })}
              >
                <option value="">Tous les statuts</option>
                {Object.entries(statuses).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              <div className="filter-actions">
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setDraft(empty);
                    setFilters({ ...filters, ...empty });
                  }}
                >
                  Réinitialiser
                </button>
                <button className="primary" type="submit">
                  Appliquer
                </button>
              </div>
            </form>
          )}
        </div>
        <span className="results-count" aria-live="polite">
          {loading
            ? "Chargement…"
            : error
              ? "Résultats indisponibles"
              : `${rows.length} besoin${rows.length > 1 ? "s" : ""}`}
        </span>
      </div>
      {user?.role === "BENEFICIAIRE" && (
        <label className="mine-filter">
          <input
            type="checkbox"
            checked={filters.mine}
            onChange={(e) => setFilters({ ...filters, mine: e.target.checked })}
          />
          Ma structure
        </label>
      )}
      <div className="needs-table-shell" data-testid="needs-table">
        <table className="needs-table">
          <thead>
            <tr>
              <th scope="col">Matériel</th>
              <th scope="col">Statut</th>
              <th scope="col">Réception</th>
              <th scope="col">
                <span className="sr-only">Détail</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {!loading &&
              !error &&
              rows.map((n) => (
                <tr key={n.id} data-testid="need-row">
                  <td>
                    <div className="material-cell">
                      <span className="material-icon">
                        <MaterialIcon material={n.material} />
                      </span>
                      <div>
                        <a
                          href={`#besoin-${n.id}`}
                          className="material-link"
                          onClick={(e) => {
                            e.preventDefault();
                            openNeed(n);
                          }}
                        >
                          {n.material}
                        </a>
                        <p>
                          {n.structure_name} · {n.region}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`need-status ${n.status}`}>
                      <span aria-hidden="true" />
                      {statuses[n.status]}
                    </span>
                  </td>
                  <td>
                    <div className="receipt-cell">
                      <span>
                        {n.received.toLocaleString("fr-FR")} /{" "}
                        {n.requested.toLocaleString("fr-FR")} reçus
                      </span>
                      <progress
                        aria-label={`Réception de ${n.material}`}
                        max={n.requested}
                        value={n.received}
                      />
                    </div>
                  </td>
                  <td>
                    <ChevronRight
                      className="row-chevron"
                      size={23}
                      aria-hidden="true"
                    />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        {loading && (
          <p className="list-state" role="status">
            Chargement des besoins…
          </p>
        )}
        {!loading && error && (
          <p className="list-state">
            Impossible de charger les besoins. Utilisez « Réessayer » ci-dessus.
          </p>
        )}
        {!loading && !error && !rows.length && (
          <div className="list-state">
            <Search aria-hidden="true" />
            <h2>Aucun besoin ne correspond à votre recherche</h2>
            <p>Modifiez votre recherche ou réinitialisez les filtres.</p>
          </div>
        )}
      </div>
    </section>
  );
}
