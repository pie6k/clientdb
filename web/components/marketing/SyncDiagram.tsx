/** Exploded view. The browser and the permission layer share the same projection. */
export function SyncDiagram() {
  return (
    <svg viewBox="0 0 514 472" role="img" aria-label="Changes travel both ways between a browser and Postgres through permission rules on your server.">
      <defs>
        <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 4L4 0" stroke="currentColor" strokeWidth="1.25" />
        </pattern>
        <pattern id="mesh" width="10" height="10" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="5" r="1.65" fill="var(--surface)" />
        </pattern>
        <rect id="sheet" width="212" height="148" rx="13" />
        <g id="disk" stroke="var(--deep)" strokeWidth="1.5">
          <path d="M-94 0v18a94 40 0 0 0 188 0V0" fill="var(--surface)" />
          <path d="M-94 0v18a94 40 0 0 0 188 0V0" fill="url(#hatch)" />
          <ellipse rx="94" ry="40" fill="var(--pale)" />
          <ellipse rx="86" ry="36" stroke="var(--etch)" fill="var(--surface)" strokeWidth="1" />
        </g>
        <g id="plus" fill="none" stroke="var(--etch)">
          <path d="M-4 0H4M0-4V4" />
        </g>
      </defs>
      <g stroke="var(--line)" strokeWidth="0.8" fill="none">
        <path d="M24 117L275 3M7 97l279 127m-156-47L391 58M177 0l214 98" />
        <path d="M24 246L275 132M7 226l279 127m-156-47L391 187M177 129l214 98" />
        <path d="M48 116v238M377 101v246M241 25v420M183 181v253" strokeDasharray="3 5" />
        <path d="M24 454L410 278M16 279l385 175" />
        <ellipse cx="213" cy="369" rx="133" ry="59" strokeDasharray="3 5" />
      </g>
      <use href="#plus" x="48" y="116" />
      <use href="#plus" x="377" y="101" />
      <use href="#plus" x="48" y="245" />
      <use href="#plus" x="377" y="230" />
      <use href="#plus" x="78" y="417" />
      <use href="#plus" x="348" y="430" />

      <g transform="translate(213 339)">
        <ellipse cy="68" rx="98" ry="42" fill="var(--pale)" />
        <use href="#disk" y="42" />
        <use href="#disk" y="21" />
        <use href="#disk" />
        <ellipse rx="75" ry="31" stroke="var(--line)" fill="none" />
        <ellipse rx="54" ry="23" stroke="currentColor" strokeDasharray="2 4" fill="none" />
      </g>

      <Signals bottom={353} />
      <g transform="matrix(.92 -.42 .92 .42 47 245)" stroke="var(--deep)" strokeWidth="1.65">
        <use href="#sheet" x="-9" y="9" fill="var(--deep)" />
        <use href="#sheet" x="-4.5" y="4.5" fill="var(--etch)" />
        <use href="#sheet" fill="currentColor" />
        <use href="#sheet" fill="url(#mesh)" stroke="none" opacity=".58" />
        <g transform="translate(106 74)" stroke="var(--surface)" strokeWidth="3.5" strokeLinejoin="round" fill="currentColor">
          <circle r="44" strokeWidth="1.25" />
          <path d="M0-28Q10-20 24-19V-2Q24 18 0 30Q-24 18-24-2V-19Q-10-20 0-28Z" />
          <path d="M-11 0l8 8L12-8" strokeLinecap="round" />
        </g>
      </g>
      <Signals bottom={236} />
      <g transform="matrix(.92 -.42 .92 .42 47 116)" stroke="var(--deep)" strokeWidth="1.75">
        <use href="#sheet" x="-8" y="8" fill="var(--pale)" />
        <use href="#sheet" x="-8" y="8" fill="url(#hatch)" />
        <use href="#sheet" fill="var(--surface)" />
        <path d="M0 23h212M54 23v125" stroke="var(--etch)" />
        <g fill="currentColor" stroke="none">
          {[14, 24, 34].map((x) => <circle key={x} cx={x} cy="12" r="3" />)}
          <rect x="76" y="9" width="87" height="6" rx="3" fill="var(--pale)" />
          <rect x="9" y="37" width="36" height="16" rx="4" />
          <path d="M16 45h22" stroke="var(--surface)" strokeWidth="3" />
          <path d="M16 66h22M16 82h19M16 98h23" stroke="var(--line)" strokeWidth="4" strokeLinecap="round" />
          {[86, 68, 79, 51].map((width, index) => (
            <g key={width} transform={`translate(70 ${45 + index * 26})`}>
              <rect x="0" y="-6" width="12" height="12" rx="3" stroke="currentColor" fill={index === 1 ? "currentColor" : "none"} />
              {index === 1 && <path d="M2-1l3 4 5-6" stroke="var(--surface)" fill="none" />}
              <rect x="22" y="-3" height="6" rx="3" width={width} fill={index === 1 ? "var(--line)" : "var(--etch)"} />
              <circle cx="121" r="5" fill={index === 2 ? "currentColor" : "var(--pale)"} />
            </g>
          ))}
        </g>
      </g>
      <g stroke="var(--etch)" fill="none">
        <path d="M316 61l40-18h38M316 190l40-18h38M307 381l37-17h50" />
        {[43, 172, 364].map((y) => <circle key={y} cx="394" cy={y} r="2.5" fill="var(--surface)" />)}
      </g>
      <text x="405" y="48">Browser</text>
      <text x="405" y="177">Permissions</text>
      <text x="405" y="369">Postgres</text>
    </svg>
  );
}

function Signals({ bottom }: { bottom: number }) {
  const tracks = "M169 0v-126M185 7v-126M201 10v-126M225-126V0M241-133V-7M257-140v126";
  return (
    <g transform={`translate(0 ${bottom})`} fill="none" stroke="currentColor" strokeLinecap="round">
      <path d={tracks} strokeDasharray="1 5" />
      <path d={tracks} strokeDasharray="10 38" strokeWidth="4.5" data-flow="" />
    </g>
  );
}
