import React, { useState, useRef, useId, useEffect } from "react";
import { Package, ChevronRight, X } from "lucide-react";
export const labels = {
  REFUSE: "Refusé",
  ANNULE: "Annulé",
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
export function Badge({ status }) {
  return <span className={`badge ${status}`}>{labels[status] || status}</span>;
}
export function Field({ label, children, ...props }) {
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
export function Empty({ children }) {
  return (
    <div className="empty">
      <Package size={32} />
      <h3>Aucun élément pour le moment</h3>
      <p>{children}</p>
    </div>
  );
}
export function Form({
  action,
  done,
  children,
  submit = "Enregistrer",
  className = "",
}) {
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <form
      className={className}
      onSubmit={async (e) => {
        e.preventDefault();
        if (submitting.current) return;
        submitting.current = true;
        const values = Object.fromEntries(new FormData(e.currentTarget));
        setBusy(true);
        setError("");
        try {
          const result = await action(values);
          await done?.(result);
        } catch (err) {
          setError(err.message);
        } finally {
          submitting.current = false;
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
export function Modal({ title, close, children }) {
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
