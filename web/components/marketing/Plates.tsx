import styles from "./Guide.module.css";

// The hero's SVG supplies the shared dot pattern, disc and packet symbols.
/** Three projections of the same table: full, partial, and kept on the server. */
export function LoadModes() {
  return (
    <svg className={styles.plate} viewBox="0 0 500 395" aria-hidden="true" fill="none" stroke="currentColor">
      <defs>
        <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 0V4" strokeWidth="3" />
        </pattern>
        <pattern id="cells" width="24" height="24" patternUnits="userSpaceOnUse">
          <rect x="2" y="2" width="20" height="20" fill="currentColor" stroke="none" />
        </pattern>
        <g id="sheet">
          <path d="M-144 0v14L0 72l144-58V0" fill="url(#hatch)" />
          <path d="M-144 0 0-58 144 0 0 58Z" fill="var(--paper)" strokeWidth="1.5" />
          <rect x="-72" y="-72" width="144" height="144" fill="url(#dots)" transform="matrix(1 .4 -1 .4 0 0)" />
        </g>
      </defs>
      <g transform="translate(172 68)">
        <path d="M-144-28V290M144-28V290M0-65V325" opacity=".5" strokeDasharray="4 5" />
        <use href="#sheet" y="250" />
        <use href="#sheet" y="125" />
        <g transform="matrix(1 .4 -1 .4 0 125)" fill="url(#cells)" stroke="none">
          <rect x="-72" y="-48" width="144" height="24" />
          <rect x="-72" y="24" width="144" height="24" />
        </g>
        <use href="#sheet" />
        <rect x="-72" y="-72" width="144" height="144" fill="url(#cells)" transform="matrix(1 .4 -1 .4 0 0)" />
        {["On launch", "On demand", "Server only"].map((label, index) => (
          <g key={label} transform={`translate(0 ${index * 125})`}>
            <path d="M144 0l50-20h122" />
            <circle cx="144" r="3" fill="currentColor" />
            <text x="316" y="-30" textAnchor="end" stroke="none" fill="currentColor">{label}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}

/** Time runs down the page. A local write precedes any request to the server. */
export function WriteTimeline() {
  return (
    <svg className={styles.plate} viewBox="0 0 480 310" aria-hidden="true" fill="none" stroke="currentColor">
      <path d="M64 50V295M416 50V295" strokeDasharray="4 5" />
      <rect x="24" y="60" width="432" height="80" fill="url(#dots)" fillOpacity=".48" stroke="none" />
      <path d="M64 72V160L416 199V228L64 267" strokeWidth="2" />
      <path d="M405 191l11 8-12 5M74 259l-10 8 12 5" strokeWidth="2" />
      <g fill="currentColor" stroke="none" textAnchor="middle">
        <circle cx="64" cy="72" r="6" />
        <circle cx="64" cy="160" r="5" />
        <circle cx="416" cy="228" r="5" />
        <text x="64" y="30">Device</text>
        <text x="416" y="30">Server</text>
        <text x="240" y="107" stroke="var(--paper)" strokeWidth="9" paintOrder="stroke">Edit offline</text>
        <text x="240" y="161">Send on reconnect</text>
        <text x="240" y="219">Check permissions</text>
        <text x="240" y="280">Confirm or roll back</text>
      </g>
    </svg>
  );
}

/** Existing write paths feed the same Postgres tables as the sync route. */
export function WriteSources() {
  return (
    <svg className={styles.sources} viewBox="0 0 700 226" aria-hidden="true" fill="none" stroke="currentColor">
      <defs>
        <g id="bus">
          <path d="M130 113H260M130 43H176C210 43 198 92 232 92H260M130 183H176C210 183 198 134 232 134H260" />
          <circle cx="130" cy="43" r="3" fill="currentColor" />
          <circle cx="130" cy="113" r="3" fill="currentColor" />
          <circle cx="130" cy="183" r="3" fill="currentColor" />
          <use href="#packet" transform="translate(190 113) scale(.7)" />
        </g>
      </defs>
      <use href="#bus" />
      <use href="#bus" transform="translate(700) scale(-1 1)" />
      <path d="M259 18V202 M441 18V202 M350 5V212" strokeDasharray="3 5" opacity=".4" />
      <g transform="translate(350 66) scale(.6)">
        <use href="#disc" y="110" />
        <use href="#disc" y="55" />
        <use href="#disc" />
      </g>
      <g fill="currentColor" stroke="none">
        <text x="350" y="218" textAnchor="middle">Postgres</text>
        {["Prisma", "Raw SQL", "Webhooks"].map((label, index) => (
          <text key={label} x="118" y={49 + index * 70} textAnchor="end">{label}</text>
        ))}
        {["Browser", "iPhone", "Mac"].map((label, index) => (
          <text key={label} x="582" y={49 + index * 70}>{label}</text>
        ))}
      </g>
    </svg>
  );
}
