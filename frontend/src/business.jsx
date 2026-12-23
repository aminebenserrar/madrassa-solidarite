import React, { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { Field, Form, Empty } from "./UI";

export function DonationWizard({ need, done }) {
  const [current, setCurrent] = useState(need),
    [review, setReview] = useState(null),
    [quantity, setQuantity] = useState(1);
  const requestId = useRef(crypto.randomUUID());
  const refresh = async () => {
    const n = await api(`/needs/${need.id}`);
    setCurrent(n);
    if (n.publication_state !== "PUBLIE" || n.available <= 0)
      throw new Error(
        "Ce besoin n’est plus disponible. Choisissez un autre besoin.",
      );
    return n;
  };
  if (current.publication_state !== "PUBLIE" || current.available <= 0)
    return (
      <p className="alert warning">
        Ce besoin ne peut plus recevoir de proposition.
      </p>
    );
  return (
    <section className="action-panel">
      <p>
        Étape{" "}
        {review ? "3 / 3 — Confirmer" : "2 / 3 — Préparer votre proposition"}
      </p>
      {!review ? (
        <Form
          action={async (v) => {
            await refresh();
            setReview(Number(v.quantity));
          }}
          submit="Vérifier le récapitulatif"
        >
          <Field
            label="Quantité proposée"
            name="quantity"
            type="number"
            min={1}
            max={1000000}
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
          {Number(quantity) > current.available && (
            <p className="alert warning">
              Votre proposition dépasse les {current.available} articles
              disponibles. L’administration pourra l’accepter partiellement.
            </p>
          )}
          <p>Une proposition ne réserve aucune quantité.</p>
        </Form>
      ) : (
        <>
          <h3>Récapitulatif de votre don</h3>
          <p>
            {review} article(s) : {current.material} pour{" "}
            {current.structure_name}.
          </p>
          <p>Disponible actuel : {current.available}.</p>
          {review > current.available && (
            <p className="alert warning">
              Une acceptation partielle sera nécessaire.
            </p>
          )}
          <Form
            action={async () => {
              const fresh = await refresh();
              if (fresh.available !== current.available)
                throw new Error(
                  "Le disponible a changé. Vérifiez le récapitulatif actualisé puis confirmez à nouveau.",
                );
              return api("/donations", "POST", {
                needId: need.id,
                quantity: review,
                requestId: requestId.current,
              });
            }}
            done={done}
            submit="Confirmer la proposition"
          >
            <p>
              Après confirmation, retrouvez votre proposition dans Mes dons.
            </p>
          </Form>
          <button
            className="text-button"
            onClick={() => {
              requestId.current = crypto.randomUUID();
              setReview(null);
            }}
          >
            Modifier la quantité
          </button>
        </>
      )}
    </section>
  );
}

export function NeedEditor({ data, categories, done }) {
  return (
    <Form
      action={(v) =>
        api(data ? `/needs/${data.id}` : "/needs", data ? "PUT" : "POST", {
          ...v,
          categoryId: Number(v.categoryId),
          requested: Number(v.requested),
        })
      }
      done={done}
      submit={data ? "Enregistrer les modifications" : "Publier le besoin"}
    >
      <Field
        label="Matériel demandé"
        name="material"
        defaultValue={data?.material}
        required
        maxLength={150}
      />
      <Field label="Catégorie">
        <select name="categoryId" defaultValue={data?.category_id} required>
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
        min={Math.max(1, (data?.received || 0) + (data?.reserved || 0))}
        max={1000000}
        defaultValue={data?.requested}
        required
      />
      <Field label="Précisions utiles">
        <textarea
          name="description"
          maxLength={2000}
          defaultValue={data?.description || ""}
        />
      </Field>
      {data && (
        <p>
          Après une proposition, le matériel et sa catégorie restent fixes. La
          quantité doit couvrir les articles reçus et réservés.
        </p>
      )}
    </Form>
  );
}

const validationLabels = {
  EN_ATTENTE: "En attente de validation",
  VALIDEE: "Validée",
  REFUSEE: "Refusée",
};
export function StructureSpace({ reload, version }) {
  const [s, setS] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api("/me/structure")
      .then((x) => active && setS(x))
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [version]);
  const done = (x) => {
    setS(x);
    reload();
  };
  if (error) return <p role="alert">{error}</p>;
  if (!s) return <p>Chargement de votre structure…</p>;
  return (
    <section className="panel">
      <h2>{s.name}</h2>
      <p>
        Statut : <b>{validationLabels[s.validation_status]}</b>
      </p>
      {s.rejection_reason && (
        <p className="alert warning">Motif du refus : {s.rejection_reason}</p>
      )}
      {s.validated ? (
        <p>
          {s.type === "ASSOCIATION" ? "Association" : "Établissement scolaire"}{" "}
          · {s.region} · {s.address}
        </p>
      ) : (
        <Form
          key={`${s.id}-${s.validation_status}`}
          action={(v) => api("/me/structure", "PUT", v)}
          done={done}
          submit="Enregistrer les corrections"
        >
          <Field
            label="Nom de la structure"
            name="name"
            defaultValue={s.name}
            required
            maxLength={150}
          />
          <Field label="Type de structure">
            <select name="type" defaultValue={s.type}>
              <option value="ETABLISSEMENT">Établissement scolaire</option>
              <option value="ASSOCIATION">Association</option>
            </select>
          </Field>
          <Field
            label="Région"
            name="region"
            defaultValue={s.region}
            required
            maxLength={100}
          />
          <Field
            label="Adresse de la structure"
            name="address"
            defaultValue={s.address}
            required
            maxLength={300}
          />
        </Form>
      )}
      {s.validation_status === "REFUSEE" && (
        <Form
          action={() => api("/me/structure/resubmit", "POST")}
          done={done}
          submit="Soumettre une nouvelle demande"
        >
          <p>
            Enregistrez vos corrections avant de soumettre à nouveau la demande.
          </p>
        </Form>
      )}
    </section>
  );
}

export function StructuresAdmin({ version, reload }) {
  const [rows, setRows] = useState([]),
    [error, setError] = useState(""),
    [filter, setFilter] = useState("EN_ATTENTE"),
    [selected, setSelected] = useState(null);
  useEffect(() => {
    let active = true;
    api("/admin/structures")
      .then((r) => {
        if (active) {
          setRows(r);
          setError("");
        }
      })
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [version]);
  const visible = rows.filter((s) => !filter || s.validation_status === filter);
  return (
    <section className="panel">
      <h2>Demandes de validation</h2>
      {error && <p role="alert">{error}</p>}
      <Field label="Statut de validation">
        <select
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setSelected(null);
          }}
        >
          <option value="">Tous les statuts</option>
          {Object.entries(validationLabels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Field>
      {visible.map((s) => (
        <article className="action-panel" key={s.id}>
          <h3>{s.name}</h3>
          <p>
            {s.type} · {s.region} · {s.address}
          </p>
          <p>
            {validationLabels[s.validation_status]}{" "}
            {s.rejection_reason && `— ${s.rejection_reason}`}
          </p>
          {s.validation_status === "EN_ATTENTE" && (
            <>
              <Form
                action={() => {
                  if (!window.confirm(`Valider la structure ${s.name} ?`))
                    throw new Error("Validation annulée.");
                  return api(`/admin/structures/${s.id}/validate`, "PUT");
                }}
                done={reload}
                submit="Valider la structure"
              >
                <p>Cette validation autorise la publication de besoins.</p>
              </Form>
              <button
                className="text-button"
                onClick={() => setSelected(selected === s.id ? null : s.id)}
              >
                Refuser la demande
              </button>
              {selected === s.id && (
                <Form
                  action={(v) =>
                    api(`/admin/structures/${s.id}/reject`, "PUT", v)
                  }
                  done={() => {
                    setSelected(null);
                    reload();
                  }}
                  submit="Confirmer le refus"
                >
                  <Field
                    label="Motif du refus"
                    name="reason"
                    required
                    maxLength={1000}
                  />
                </Form>
              )}
            </>
          )}
        </article>
      ))}
      {!visible.length && !error && (
        <Empty>Aucune structure dans ce statut.</Empty>
      )}
    </section>
  );
}

export function RoleDashboard({ data, user, navigate }) {
  const donor = user.role === "DONATEUR",
    admin = user.role === "ADMIN",
    t = data.totals;
  const metrics = donor
    ? [
        ["proposals", "Propositions"],
        ["accepted", "Dons acceptés"],
        ["rejected", "Dons refusés"],
        ["cancelled", "Dons annulés"],
        ["ongoing", "Dons en cours"],
        ["completed", "Dons terminés"],
        ["received", "Articles réellement reçus"],
      ]
    : [
        ["needs", "Besoins publiés"],
        ["waiting", "Besoins en attente"],
        ["partial", "Partiellement satisfaits"],
        ["satisfied", "Besoins satisfaits"],
        ["incoming", "Dons entrants"],
        ["received", "Articles reçus"],
        ["reserved", "Articles réservés"],
      ];
  return (
    <>
      <p>
        {donor
          ? "Votre activité personnelle et les articles reçus grâce à vos dons."
          : admin
            ? "Activité de l’ensemble des structures."
            : "Activité de votre structure uniquement."}
      </p>
      <div className="stats-grid">
        {metrics.map(([k, label]) => (
          <div className="stat-card" key={k}>
            <span>{label}</span>
            <strong>{Number(t[k] || 0).toLocaleString("fr-FR")}</strong>
          </div>
        ))}
      </div>
      {admin && data.attention && (
        <section className="panel">
          <h2>Actions à traiter</h2>
          {[
            ["structures", "Structures en attente", "structures"],
            ["proposals", "Propositions à examiner", "donations"],
            ["collections", "Collectes à organiser", "tracking"],
            ["distributions", "Distributions à effectuer", "tracking"],
            ["receipts", "Réceptions en attente", "tracking"],
          ].map(([k, label, page]) => (
            <p key={k}>
              <button className="text-button" onClick={() => navigate(page)}>
                {label}
              </button>{" "}
              : <b>{data.attention[k]}</b>
            </p>
          ))}
        </section>
      )}
      {!donor && (
        <div className="dashboard-grid">
          {[
            ["category", "Par catégorie"],
            ["region", "Par région"],
            ["structure_name", "Par établissement ou association"],
          ].map(([k, label]) => (
            <section className="panel" key={k}>
              <h2>{label}</h2>
              {data[k]?.length ? (
                data[k].map((row) => (
                  <div className="chart-row" key={row.label}>
                    <div>
                      <span>{row.label}</span>
                      <b>
                        {row.received} / {row.requested} reçus
                      </b>
                    </div>
                    <progress value={row.received} max={row.requested} />
                    <small>
                      {row.needs} besoin(s) · {row.reserved} réservés
                    </small>
                  </div>
                ))
              ) : (
                <Empty>Aucun besoin pour le moment.</Empty>
              )}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
