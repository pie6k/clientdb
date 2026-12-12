/** The same cut-paper disc on the poster, the reverse of the programme and the footer. */
export function Sun({ outline = false }: { outline?: boolean }) {
  return (
    <svg viewBox="0 0 280 160" fill="none" stroke="currentColor" aria-hidden="true">
      <ellipse cx="140" cy="80" rx="142" ry="39" transform="rotate(-19 140 80)" />
      <path d="M26 48h10m-5-5v10m202 55h10m-5-5v10" />
      <path
        fill={outline ? "none" : "currentColor"}
        d="M66 55a72 72 0 0 1 135 0Z
           M66 58h137a72 72 0 0 1 3 12H63a72 72 0 0 1 3-12Z
           M65 74h143v11H65Z
           M68 90h143l-2 10H70Z
           M76 106h134l-5 9H81Z
           M91 122h116l-7 8H98Z
           M112 137h86l-11 6h-64Z
           M143 149h40q-20 6-40 0Z"
      />
    </svg>
  );
}

export function Mark({ state }: { state: "Not saved" | "Saved here" | "Saved" | "Rejected" }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M4 21V4Q4 2 6 2H16Q18 2 18 4V21L11 16.5Z" fill={state === "Not saved" ? "none" : "currentColor"} />
      {state !== "Not saved" && (
        <g stroke="var(--paper)" strokeWidth="1.6">
          <circle cx="17" cy="16" r="6.5" fill="currentColor" />
          <path d={state === "Saved here" ? "M17 12.5V16L19 17.5"
            : state === "Saved" ? "M14 16L16 18L20 14" : "M15 14L19 18M15 18L19 14"} />
        </g>
      )}
    </svg>
  );
}
