"use client";

export default function CatalogSpecButton({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      className="catalog-card"
      onClick={() => {
        (window as Window & { __autoPhotoPendingSpec?: string }).__autoPhotoPendingSpec = id;
        window.dispatchEvent(new CustomEvent("select-photo-spec", { detail: id }));
        document.getElementById("studio")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
      aria-label={`选择${label}`}
    >
      {children}
    </button>
  );
}
