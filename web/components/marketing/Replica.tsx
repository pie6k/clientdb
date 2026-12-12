import styles from "./Landing.module.css";

// Project evenly spaced vertical cuts around the front half of a cylinder.
// The lines close up at the edges, like the engraving on a technical plate.
const cuts = Array.from({ length: 110 }, (_, index) => {
  const angle = (index + 0.5) * Math.PI / 110;
  return `M${(150 * Math.cos(angle)).toFixed(1)} ${(56 * Math.sin(angle)).toFixed(1)}v44`;
}).join("");

export function Replica() {
  return (
    <svg className={styles.replica} viewBox="0 0 560 490" fill="none" aria-hidden="true">
      <defs>
        <pattern id="dots" width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="2.5" r="1" fill="currentColor" />
        </pattern>
        <g id="disc" stroke="currentColor">
          <path d="M-150 0v44a150 56 0 0 0 300 0V0" fill="currentColor" strokeWidth="2" />
          <path d={cuts} stroke="var(--paper)" strokeWidth="1.45" />
          <ellipse rx="150" ry="56" fill="var(--paper)" strokeWidth="2" />
          <ellipse rx="144" ry="53" fill="url(#dots)" stroke="none" />
        </g>
        <g id="packet" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.6">
          <path d="M0-10 12-5V8L0 13-12 8V-5Z" fill="var(--paper)" />
          <path d="M0 0 12-5V8L0 13Z" fill="currentColor" />
          <path d="M0 0-12-5V8L0 13Z" fill="url(#dots)" />
        </g>
        <path id="axes" d="M-250-94 250 94M-250 94 250-94" />
        <path id="cross" d="M-5 0H5M0-5V5" />
      </defs>
      <g transform="translate(280 80)">
        <g stroke="currentColor" strokeWidth=".8" opacity=".36">
          <use href="#axes" />
          <use href="#axes" y="316" />
          <path d="M-150-66V380 M150-66V380 M0-74V405" strokeDasharray="4 6" />
          <use href="#cross" x="-150" y="-56" />
          <use href="#cross" x="150" y="-56" />
          <use href="#cross" x="-150" y="372" />
          <use href="#cross" x="150" y="372" />
        </g>
        <use href="#disc" y="300" />
        <use href="#disc" y="232" />
        <g stroke="currentColor" strokeDasharray="3 5">
          <path d="M-106 0V215 M-55 0V250 M0 0V232 M55 0V212 M106 0V246" />
        </g>
        <use href="#packet" x="-106" y="157" />
        <use href="#packet" x="-55" y="199" />
        <use href="#packet" y="133" />
        <use href="#packet" y="232" />
        <use href="#packet" x="55" y="173" />
        <use href="#packet" x="106" y="216" />
        <use href="#disc" />
        <g fill="currentColor" transform="matrix(1 .38 -1 .38 0 0)">
          <path id="arrow" d="M-55-32H8V-51L51-22 8 7V-12H-55Z" />
          <use href="#arrow" transform="rotate(180)" />
        </g>
        <g className={styles.labels} fill="currentColor">
          <path d="M85-29 181-66H269M-125 374-177 394H-269" fill="none" stroke="currentColor" />
          <circle cx="85" cy="-29" r="3" />
          <circle cx="-125" cy="374" r="3" />
          <text x="269" y="-45" textAnchor="end">Local copy</text>
          <text x="-269" y="385">Postgres</text>
        </g>
      </g>
    </svg>
  );
}
