// Shared by both report hosts, with no external fonts, images or scripts.
export const analyticsStyle=`
#modal:has(.gd-analysis){width:min(920px,calc(100vw - 20px));padding:20px}
.gd-analysis{--gd-fill:#eff4f8;--gd-ink:#10263e;--gd-accent:#086551;color:var(--gd-ink);font:14px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;min-width:0}
.dark .gd-analysis,[data-theme=dark] .gd-analysis{--gd-fill:#203d57;--gd-ink:#f1f9ff;--gd-accent:#92f4c8}
.gd-analysis :is(p,small){color:var(--muted);font-size:13px;line-height:1.45;letter-spacing:0}
.gd-analysis p{margin:10px 0}
.gd-analysis h3{color:inherit;margin:14px 0 6px;font-size:19px;letter-spacing:-.4px}
.gd-analysis span{color:inherit}
.gd-analysis :is(.gd-top,.gd-names,.gd-hero>div){display:flex;align-items:center;justify-content:space-between;gap:10px}
.gd-analysis .gd-top>b,.gd-analysis .gd-call small{color:var(--gd-accent);font-weight:800;font-size:11px;letter-spacing:1.6px}
.gd-analysis label{display:flex;align-items:center;gap:10px;font-size:13px;margin:0;color:inherit;font-weight:600}
.gd-analysis label select{min-width:0;max-width:70%;margin:0;flex:1;width:auto;min-height:44px;border-radius:10px;font:600 14px system-ui;padding:6px 10px;border:1px solid var(--line);background:var(--gd-fill);color:inherit}
.gd-analysis .gd-options{display:flex;gap:4px;margin:10px 0;background:var(--gd-fill);border-radius:14px;padding:4px}
.gd-analysis button[data-gd]{min-height:44px;margin:0;background:transparent;border:0;border-radius:11px;font:700 14px system-ui;flex:1;min-width:0;color:var(--gd-ink);padding:6px;overflow-wrap:anywhere;width:auto}
.gd-analysis button[data-gd]:hover{box-shadow:inset 0 0 0 2px #16a37b}
.gd-analysis button[data-gd][aria-pressed=true]{background:#102940;color:#90f4ca}
.gd-analysis .gd-hero{background:radial-gradient(ellipse at 0 100%,#115350,transparent 65%),linear-gradient(120deg,#0c1d32,#153653);color:white;border-radius:18px;padding:14px 22px;box-shadow:0 6px 15px #0b203419}
.gd-analysis .gd-hero small{color:#abedda;font-size:12px;font-weight:700;letter-spacing:1.3px}
.gd-analysis .gd-hero strong{font-size:32px;line-height:1;letter-spacing:-1px}
.gd-analysis .gd-hero svg{display:block;width:100%}
.gd-analysis .gd-hero span{font-size:15px;font-weight:700}
.gd-analysis .gd-hero b{font-size:21px;margin-left:5px;color:#91f1ce}
.gd-analysis .gd-hero span+span b{color:#ffc486}
.gd-analysis .gd-call,.gd-analysis .gd-gap{background:var(--gd-fill);color:inherit;margin:14px 0;padding:13px 18px;border-radius:12px;border-left:4px solid #16a37b}
.gd-analysis .gd-gap{border-color:#f79549}
.gd-analysis .gd-call h3{margin:2px 0 5px}
.gd-analysis .gd-metric{display:grid;grid-template-columns:48px 1fr 130px 1fr 48px;align-items:center;gap:8px;margin:9px 0;text-align:center}
.gd-analysis .gd-metric i{display:block;background:var(--gd-fill);height:9px;border-radius:6px}
.gd-analysis .gd-metric em{display:block;height:100%;background:#0e9877;border-radius:6px;margin-left:auto}
.gd-analysis .gd-metric span+i em{background:#ec9958;margin:0}
.gd-analysis details{border:1px solid var(--line);padding:0 12px;margin:9px 0;border-radius:12px;color:inherit}
.gd-analysis details[open]{padding-bottom:12px}
.gd-analysis summary{cursor:pointer;padding:12px 0;font-size:14px;color:inherit;font-weight:700}
.gd-analysis .gd-trip{display:grid;grid-template-columns:72px 1fr 1.5fr 42px;align-items:center;gap:4px;padding:8px 0;border-top:1px solid var(--line)}
.gd-analysis .gd-cards,.gd-analysis .gd-map{display:grid;gap:8px;grid-template-columns:repeat(6,minmax(0,1fr));margin:10px 0}
.gd-analysis .gd-cards div{background:var(--gd-fill);text-align:center;padding:12px 2px;border-radius:12px}
.gd-analysis .gd-cards b{font-size:21px;display:block}
.gd-analysis .gd-map{grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:14px}
.gd-analysis .gd-map svg{border-radius:15px;width:100%;display:block}
.gd-analysis .gd-map button[data-gd]{width:100%;display:block;background:var(--gd-fill);text-align:left;margin:0 0 6px;padding:9px 12px}
.gd-analysis .gd-map button[aria-pressed=true]{background:#102940}
.gd-analysis .gd-map small{display:block;color:inherit;font-weight:400}
.gd-analysis .gd-table{overflow:auto;margin:10px 0;max-height:50vh;border:1px solid var(--line);border-radius:12px}
.gd-analysis .gd-table table{border-collapse:separate;border-spacing:0;width:100%;font-size:14px;margin:0}
.gd-analysis .gd-table :is(td,th){padding:8px 9px;text-align:right;white-space:nowrap;border-bottom:1px solid var(--line);color:inherit}
.gd-analysis .gd-table th{background:var(--gd-fill);position:sticky;top:0;font-size:12px}
.gd-analysis .gd-table :is(td,th):first-child{position:sticky;left:0;background:var(--gd-fill);text-align:left}
.gd-analysis .gd-table th:first-child{z-index:1}
.gd-analysis .gd-table button[data-gd]{white-space:normal;text-align:left;color:var(--gd-accent);max-width:165px}
.gd-analysis .gd-table button[aria-pressed=true]{color:#91f1ce}
 .gd-analysis .gd-hero svg{cursor:crosshair}
.gd-analysis .gd-scrub input[type=range]{accent-color:#91f1ce;height:44px;min-height:0;padding:0;margin:0;min-width:0;flex:1;background:none;border:0}
.gd-analysis .gd-hero .gd-scrub button{font:24px system-ui;min-height:44px;min-width:44px;width:44px;margin:0;padding:0;border-radius:12px;background:#ffffff14;border:1px solid #ffffff22;color:white}
.gd-analysis .gd-scrub button:disabled{opacity:.5}
.gd-analysis .gd-hero .gd-play .gd-trip{width:100%;border:0;padding-bottom:0}
.gd-analysis .gd-play .gd-trip :is(small,span,b){font:600 13px system-ui;letter-spacing:0;margin:0}
.gd-analysis .gd-hero .gd-play .gd-trip strong{font-size:14px;letter-spacing:0}
@media(max-width:680px){
 #modal:has(.gd-analysis){padding:12px}
 .gd-analysis .gd-map{grid-template-columns:minmax(0,1fr)}
 .gd-analysis .gd-cards{grid-template-columns:repeat(3,minmax(0,1fr))}
 .gd-analysis .gd-metric{grid-template-columns:35px 1fr 98px 1fr 35px;font-size:12px;gap:4px}
 .gd-analysis .gd-hero{padding:14px}
 .gd-analysis .gd-hero span{font-size:12px}
 .gd-analysis .gd-hero b{display:block;margin:0}
 .gd-analysis button[data-gd]{font-size:12px;padding:4px 2px}
 .gd-analysis .gd-trip{grid-template-columns:54px 1fr 1fr 32px;font-size:12px}
}
`;
