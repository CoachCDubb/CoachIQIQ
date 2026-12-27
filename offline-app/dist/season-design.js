export const seasonDesign=`
.si{--si-card:#eff5f9;--si-text:#112a41;--si-green:#07604f;color:var(--si-text);font:14px/1.45 system-ui;overflow-wrap:anywhere;font-variant-numeric:tabular-nums;margin-bottom:16px}
.dark .si,[data-theme=dark] .si{--si-card:#1c354f;--si-green:#91f1c7;--si-text:#f0f8ff}
.si :is(.si-head,.si-result){display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.si .si-head>div{min-width:0;flex:1 1 170px}
.si .si-head h3,.si .si-panel h3{margin:0;color:inherit;font-size:23px;line-height:1.25;letter-spacing:-.6px}
.si .si-trend{background:radial-gradient(ellipse at 5% 100%,#0c5857,transparent 60%),linear-gradient(110deg,#0a1b30,#193853);color:white;border-radius:19px;padding:20px}
.si :is(.si-panel,.si-head,.si-result)>small,.si .si-head div small,.si .si-result small{color:var(--si-green);font-weight:780;font-size:11px;letter-spacing:1.1px}
.si .si-trend small,.si .si-trend .si-result small,.si .si-trend .si-head small{color:#a3f5d7}
.si .si-bars{display:flex;gap:5px;overflow:auto;margin:14px 0;padding:3px 1px;align-items:end}
.si .si-bars button[data-pick]{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:3px;flex:1 0 56px;min-height:144px;margin:0;padding:7px 3px;color:white;background:#ffffff09;font:650 13px system-ui;border:1px solid transparent;border-radius:10px}
.si .si-bars button[data-pick][aria-pressed=true]{background:#ffffff18;border-color:#90f6d1}
.si .si-bars i{width:min(60%,32px);background:linear-gradient(#94f4cd,#27b39d);border-radius:5px 5px 1px 1px;min-height:2px}
.si .si-bars i.si-loss{background:linear-gradient(#ffce9c,#f29260)}
.si .si-axis{position:relative;display:flex;justify-content:center;align-items:end;height:94px;width:100%}
.si .si-axis.si-signed{background:linear-gradient(transparent 49%,#ffffff40 49%,#ffffff40 50%,transparent 50%)}
.si .si-signed i{position:absolute;bottom:50%}
.si .si-signed i.si-loss{bottom:auto;top:50%;border-radius:1px 1px 5px 5px}
.si .si-bars button small{font-size:11px;color:#c7d9e6;letter-spacing:0}
.si .si-result{border-top:1px solid #ffffff30;padding-top:12px}
.si .si-result b{display:block;font-size:15px}
.si .si-result button[data-inspect]{color:#082c2b;background:#90efc8;border:0;margin:0;min-height:44px;font:700 14px system-ui;border-radius:10px;width:auto;padding:10px 14px}
.si label:has([data-intel]){flex:1;display:grid;gap:4px;max-width:100%;min-width:115px;margin:0;color:inherit;font:600 13px system-ui}
.si .si-trend label{max-width:190px}
.si select[data-intel]{width:100%;margin:0;min-height:44px;padding:8px 10px;font:650 14px system-ui;background:var(--si-card);color:var(--si-text);border:1px solid var(--line);border-radius:10px;min-width:0}
.si .si-panel{background:var(--si-card);padding:17px;border-radius:14px;border-left:4px solid #1bb48e;margin:12px 0}
.si .si-panel h3{font-size:19px;margin:4px 0}
.si .si-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0}
.si .si-tiles div{padding:12px;border-radius:12px;background:var(--si-card);border:1px solid var(--line)}
.si .si-tiles b{display:block;font-size:22px;letter-spacing:-.5px}
.si .si-tiles small,.si>p,.si .si-panel p{font-size:13px;color:var(--muted);letter-spacing:0;margin:8px 0}
.si .si-scroll{overflow:auto;max-height:365px;margin:12px 0}
.si .si-scroll table{border-collapse:separate;border-spacing:0;min-width:100%;font-size:14px}
.si .si-scroll :is(th,td){border-bottom:1px solid var(--line);white-space:nowrap;padding:9px;text-align:right}
.si .si-scroll th{background:var(--si-card);position:sticky;top:0}
.si .si-scroll :first-child:is(th,td){text-align:left}
.si .si-player-bars{display:flex;gap:4px;overflow:auto;margin:10px 0}
.si .si-player-bars div{flex:1 0 48px;text-align:center;display:flex;flex-direction:column;justify-content:flex-end;gap:3px;color:var(--si-green);font-size:13px}
.si .si-player-bars i{min-height:2px;width:65%;max-width:46px;margin:auto auto 0;background:linear-gradient(#20c19b,#0c7362);border-radius:5px 5px 0 0;margin-top:0}
.si .si-player-bars small{letter-spacing:0;color:var(--muted);font-size:11px}
.si .si-zones{padding:10px 0;margin:6px 0}.si .si-zones summary{cursor:pointer;font-size:14px}
@media(max-width:680px){
 .si .si-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}
 .si .si-trend,.si .si-panel,.si .si-tiles div{padding:11px}
 .si .si-trend label{max-width:none}
 .si .si-result button[data-inspect]{width:100%}
}
`;
