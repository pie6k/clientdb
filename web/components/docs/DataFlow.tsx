/** Drawn with the same blue linework as the website. Text stays HTML at narrow widths. */
export function DataFlow() {
  return (
    <figure className="data-flow" aria-label="Your app reads local objects. Your server checks access and syncs changes with Postgres.">
      <div>
        <svg viewBox="0 0 96 68" aria-hidden="true">
          <path className="surface" d="M14 17 28 9H82V52L68 60H14Z" />
          <path d="M14 17H68V60M68 17 82 9M68 24H14M20 20.5H21M25 20.5H26M30 20.5H31" />
          <path className="ink" d="M22 30H28V36H22ZM22 40H28V46H22Z" />
          <path d="M34 33H58M34 43H50M22 50H28V56H22ZM34 53H54" />
        </svg>
        <strong>Your app</strong><span>Local objects</span>
      </div>
      <svg className="exchange" viewBox="0 0 60 14" aria-hidden="true">
        <path d="M1 4H58L54 1M59 10H2L6 13" />
      </svg>
      <div>
        <svg viewBox="0 0 96 68" aria-hidden="true">
          {[32, 16, 0].map((offset) => {
            return (
              <g transform={`translate(0 ${offset})`} key={offset}>
                <path className="surface" d="M16 17 37 5H80V16L59 28H16Z" />
                <path d="M16 17H59L80 5M59 17V28M22 21V24M26 21V24M30 21V24" />
                <circle className="ink" cx="52" cy="22.5" r="1.6" />
              </g>
            );
          })}
        </svg>
        <strong>Your server</strong><span>Access rules</span>
      </div>
      <svg className="exchange" viewBox="0 0 60 14" aria-hidden="true">
        <path d="M1 4H58L54 1M59 10H2L6 13" />
      </svg>
      <div>
        <svg viewBox="0 0 96 68" aria-hidden="true">
          {[28, 14, 0].map((offset) => {
            return (
              <g transform={`translate(0 ${offset})`} key={offset}>
                <path className="surface" d="M21 15V26A27 9 0 0 0 75 26V15Z" />
                <ellipse className="surface" cx="48" cy="15" rx="27" ry="9" />
                <path d="M25 20V30M29 22V32M33 23V33M37 24V34M41 24V34" />
              </g>
            );
          })}
        </svg>
        <strong>Postgres</strong><span>Stored rows</span>
      </div>
    </figure>
  );
}
