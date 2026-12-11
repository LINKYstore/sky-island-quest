import './xCatToken.css';

export function xCatToken({negative=false,mirror=false}={}){
  const state=negative?' xcat-negative':mirror?' xcat-mirror':'';
  return `<span class="xcat${state}" role="img" aria-label="${negative?'负 x':'x'}">
    <svg viewBox="0 0 36 34" aria-hidden="true">
      <g class="xcat-pose">
        <path class="xcat-body" d="M10 13 8 3l8 5q3-1 6 0l7-5-1 11c2 3 2 7 0 10-2 4-6 6-10 6-6 0-11-3-12-7-1-4 0-7 4-10Zm17 13q7 1 7-6m-26 8-3 2"/>
        <path class="xcat-eyes" d="M13 14l.6.3m9.8-.3.6-.3"/>
      </g>
      <g class="xcat-rune">
        <path class="xcat-x" d="m16 20 6 6m0-6-6 6"/>
        <path class="xcat-neg" d="M11 23h3m3-3 6 6m0-6-6 6"/>
      </g>
    </svg></span>`;
}
