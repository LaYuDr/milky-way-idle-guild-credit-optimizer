(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildCreditStyles = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const PANEL_STYLES = `
        #mwi-credit-optimizer{--mwi-entry-min-width:300px;--mwi-entry-gap:10px;position:relative;z-index:0;box-sizing:border-box;flex:1;min-width:0;min-height:0;height:100%;overflow-y:auto;overflow-x:hidden;margin:0;padding:12px;background:transparent;color:#f4f5ff;font:14px system-ui,sans-serif;container-type:inline-size}
        #mwi-credit-optimizer[hidden]{display:none} [data-mwi-credit-tab="true"]{user-select:none;pointer-events:auto!important;cursor:pointer!important}
        #mwi-credit-optimizer *{box-sizing:border-box} #mwi-credit-optimizer h3{margin:0 0 5px;font-size:17px}#mwi-credit-optimizer .mwi-plugin-version{margin:0 0 10px;padding:5px 7px;border:1px solid #474969;border-radius:4px;background:#292a46;color:#c9cbeb;font-size:11px;line-height:1.4}.mwi-plugin-version.mwi-update-available{border-color:#d8a33c;background:#463a21;color:#ffe09a;font-weight:700}
        @container (max-width:320px){#mwi-credit-optimizer .mwi-view-tabs-shell :is(.mwi-view-tab,.mwi-settings-trigger){font-size:11px}}
        #mwi-credit-optimizer [data-role="trials-view"] :focus-visible{outline:2px solid #77e1cb;outline-offset:2px}
        #mwi-credit-optimizer .mwi-view-tabs-shell{position:sticky;z-index:20;top:-12px;display:flex;align-items:stretch;gap:0;margin:0 -12px 12px;padding:8px 12px 0;border-bottom:1px solid #383b53;background:#202139}#mwi-credit-optimizer .mwi-view-tabs{display:flex;flex:0 1 auto;min-width:0;overflow-x:auto;scrollbar-width:thin}#mwi-credit-optimizer .mwi-view-tab-item{position:relative;display:block;flex:0 0 auto;touch-action:pan-y;cursor:grab}#mwi-credit-optimizer .mwi-view-tab-item[hidden]{display:none!important}#mwi-credit-optimizer .mwi-view-tab-item:active{cursor:grabbing}#mwi-credit-optimizer :is(.mwi-view-tab,.mwi-settings-trigger){min-height:40px!important;border-radius:0!important;background:transparent!important;color:#c9cbeb!important;padding:6px 10px!important;touch-action:pan-y}#mwi-credit-optimizer .mwi-view-tab-active{border-bottom:2px solid #77e1cb!important;background:transparent!important;color:#a3f0df!important}#mwi-credit-optimizer .mwi-icon-button{position:relative;width:32px;min-width:32px;min-height:32px;padding:0!important;border:1px solid #555875!important;background:#343650!important;color:#fff!important}#mwi-credit-optimizer .mwi-icon-button:before{position:absolute;top:50%;left:50%;width:7px;height:7px;border-top:2px solid currentColor;border-left:2px solid currentColor;content:""}#mwi-credit-optimizer .mwi-icon-up:before{transform:translate(-50%,-35%) rotate(45deg)}#mwi-credit-optimizer .mwi-icon-down:before{transform:translate(-50%,-65%) rotate(225deg)}

        #mwi-credit-optimizer .mwi-settings-panel{min-width:0;margin:-2px 0 10px;border:1px solid #4b5777;border-radius:8px;background:linear-gradient(145deg,#232a43,#25263f);box-shadow:0 8px 20px #0c0d173d;color:#f4f5ff}#mwi-credit-optimizer .mwi-settings-panel[hidden]{display:none!important}#mwi-credit-optimizer .mwi-settings-content{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:9px 10px}#mwi-credit-optimizer .mwi-settings-block{min-width:0;padding:8px 0}#mwi-credit-optimizer .mwi-settings-block+.mwi-settings-block{border-top:1px solid #424866}#mwi-credit-optimizer .mwi-settings-block-heading{display:grid;gap:2px;margin:0 0 7px}#mwi-credit-optimizer .mwi-settings-block-heading h4{margin:0;color:#f2f4ff;font-size:12px}#mwi-credit-optimizer .mwi-settings-block-heading p{margin:0;color:#aeb1cf;font-size:10px;line-height:1.4;overflow-wrap:anywhere}#mwi-credit-optimizer .mwi-settings-domains{display:grid;grid-template-columns:minmax(0,1fr);gap:7px}#mwi-credit-optimizer .mwi-settings-domain{min-width:0;margin:0;padding:6px;border:1px solid #3f4665;border-radius:5px;background:#23253d}#mwi-credit-optimizer .mwi-settings-domain legend{padding:0 4px;color:#77f3d0;font-size:10px;font-weight:700}#mwi-credit-optimizer .mwi-settings-domain[data-domain="combat"] legend{color:#8cb9ff}#mwi-credit-optimizer .mwi-settings-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:4px}#mwi-credit-optimizer label.mwi-settings-option{display:flex;align-items:center;gap:6px;min-width:0;min-height:30px;padding:4px 6px;border:1px solid transparent;border-radius:4px;background:#2b2d49;color:#e8eafa;font-size:10px;line-height:1.25;cursor:pointer}#mwi-credit-optimizer label.mwi-settings-option:hover{border-color:#59607e;background:#313451}#mwi-credit-optimizer .mwi-settings-option span{min-width:0;overflow-wrap:anywhere}#mwi-credit-optimizer .mwi-settings-shrine-icon{display:flex;flex:0 0 30px;width:30px;height:30px}#mwi-credit-optimizer .mwi-settings-shrine-icon .mwi-building-icon{width:100%;height:100%;margin:0}#mwi-credit-optimizer .mwi-settings-shrine-copy{display:grid;gap:3px;flex:1;min-width:0;text-align:left}#mwi-credit-optimizer .mwi-settings-shrine-name{font-size:11px;line-height:1.35}#mwi-credit-optimizer .mwi-settings-shrine-effects{color:#bfc9df;font-size:10px;line-height:1.4}#mwi-credit-optimizer label.mwi-settings-option:focus-within{outline:2px solid #77f3d0;outline-offset:1px}#mwi-credit-optimizer .mwi-settings-option input[type="checkbox"]{flex:0 0 15px;width:15px;min-width:15px;height:15px;min-height:15px;margin:0;padding:0;accent-color:#43c4ad}#mwi-credit-optimizer .mwi-settings-placeholder{margin:0;padding:7px;border:1px dashed #545a79;border-radius:4px;color:#c6c9df;font-size:10px;line-height:1.35}#mwi-credit-optimizer label.mwi-settings-switch{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0;padding:6px;border-radius:5px;background:#23253d;cursor:pointer}#mwi-credit-optimizer label.mwi-settings-switch+.mwi-settings-switch{margin-top:6px}#mwi-credit-optimizer .mwi-settings-switch-copy{display:grid;gap:2px;min-width:0}#mwi-credit-optimizer .mwi-settings-switch-copy strong{color:#f2f4ff;font-size:11px;overflow-wrap:anywhere}#mwi-credit-optimizer .mwi-settings-switch-copy small{color:#aeb1cf;font-size:9px;line-height:1.35;overflow-wrap:anywhere}#mwi-credit-optimizer input.mwi-settings-switch-input{position:relative;flex:0 0 36px;width:36px;min-width:36px;height:20px;min-height:20px;margin:0;padding:2px;border:1px solid #626784;border-radius:999px;background:#383a54;appearance:none;cursor:pointer;transition:border-color .16s ease,background-color .16s ease}#mwi-credit-optimizer input.mwi-settings-switch-input:before{display:block;width:14px;height:14px;border-radius:50%;background:#c7cae0;box-shadow:0 1px 3px #090a12aa;content:"";transition:transform .16s ease,background-color .16s ease}#mwi-credit-optimizer input.mwi-settings-switch-input:checked{border-color:#77f3d0;background:#2c665d}#mwi-credit-optimizer input.mwi-settings-switch-input:checked:before{transform:translateX(16px);background:#edfffa}#mwi-credit-optimizer .mwi-settings-status{min-height:0;margin:0;padding:0 10px 8px;color:#a9e9dc;font-size:10px;line-height:1.35}#mwi-credit-optimizer .mwi-settings-status:empty{display:none}#mwi-credit-optimizer .mwi-settings-status[data-error="true"]{color:#ff9ca3}
        #mwi-credit-optimizer[data-settings-open="true"] .mwi-settings-panel{margin:0;border:0;border-radius:0;box-shadow:none;background:transparent}
        #mwi-credit-optimizer .mwi-settings-trigger[aria-current="page"]{border-bottom:2px solid #77e1cb!important;color:#a3f0df!important}
        #mwi-credit-optimizer .mwi-settings-name{margin:0 0 8px;min-width:0}#mwi-credit-optimizer .mwi-settings-name>label{display:block;margin-bottom:5px;font-size:11px;font-weight:700}#mwi-credit-optimizer .mwi-settings-name-controls{display:flex;flex-wrap:wrap;gap:6px;align-items:center}#mwi-credit-optimizer .mwi-settings-name-controls input{flex:1 1 160px;width:100%;min-width:0;max-width:100%;box-sizing:border-box}#mwi-credit-optimizer .mwi-settings-name-controls button{flex:0 0 auto}#mwi-credit-optimizer .mwi-settings-name p{margin:5px 0 0;color:#aeb1cf;font-size:10px;line-height:1.4;overflow-wrap:anywhere}
        @container (min-width:600px){#mwi-credit-optimizer .mwi-settings-domains{grid-template-columns:repeat(2,minmax(0,1fr))}}@container (max-width:400px){#mwi-credit-optimizer .mwi-settings-content{padding:7px}#mwi-credit-optimizer label.mwi-settings-switch{align-items:flex-start}}
        @media (prefers-reduced-motion:reduce){#mwi-credit-optimizer input.mwi-settings-switch-input,#mwi-credit-optimizer input.mwi-settings-switch-input:before{transition:none}}
        #mwi-credit-optimizer .mwi-controls{display:flex;gap:8px;align-items:end;flex-wrap:wrap}#mwi-credit-optimizer label{display:grid;gap:4px;color:#d8d8e8}#mwi-credit-optimizer .mwi-number-field{display:grid;gap:4px;min-width:0}#mwi-credit-optimizer .mwi-number-field>label{display:block}#mwi-credit-optimizer .mwi-price-reference{display:flex;flex:0 0 auto;align-items:center;gap:0;height:40px;min-height:40px;border:1px solid #5b5d7b;border-radius:6px;overflow:hidden;background:#292a46}#mwi-credit-optimizer .mwi-price-reference-label{padding:0 7px;color:#c9cbeb;font-size:11px;white-space:nowrap}#mwi-credit-optimizer .mwi-price-reference button{height:38px;min-height:38px;border-radius:0;background:#353653;color:#c9cbeb;padding:0 9px;white-space:nowrap}#mwi-credit-optimizer .mwi-price-reference button+button{border-left:1px solid #5b5d7b}#mwi-credit-optimizer .mwi-price-reference button[data-active="true"]{background:#43c4ad;color:#10201f}#mwi-credit-optimizer .mwi-controls>[data-role="refresh"]{min-height:40px}
        #mwi-credit-optimizer .mwi-number-stepper{display:flex;align-items:stretch;height:40px;min-height:40px;overflow:hidden;border:1px solid #7778b4;border-radius:6px;background:#f4f5ff;box-shadow:inset 0 1px 2px #3e416433}#mwi-credit-optimizer .mwi-number-stepper:focus-within{border-color:#65e3ca;outline:2px solid #65e3ca;outline-offset:2px;box-shadow:0 0 0 4px #77f3d026,inset 0 1px 2px #3e416433}#mwi-credit-optimizer .mwi-number-stepper input{height:38px;min-height:38px;margin:0;border:0;border-radius:0;background:#f4f5ff;color:#1f2030;font-variant-numeric:tabular-nums}#mwi-credit-optimizer .mwi-number-stepper input:focus-visible{outline:0;box-shadow:none}#mwi-credit-optimizer .mwi-target-credit-stepper input{width:112px}#mwi-credit-optimizer .mwi-price-limit-stepper input{flex:0 0 68px;width:68px;min-width:68px;padding:4px 7px}#mwi-credit-optimizer .mwi-number-stepper input[type="number"]{-moz-appearance:textfield;appearance:textfield}#mwi-credit-optimizer .mwi-number-stepper input[type="number"]::-webkit-inner-spin-button,#mwi-credit-optimizer .mwi-number-stepper input[type="number"]::-webkit-outer-spin-button{margin:0;-webkit-appearance:none}#mwi-credit-optimizer .mwi-stepper-buttons{display:grid;flex:0 0 34px;width:34px;min-width:34px;grid-template-rows:repeat(2,minmax(0,1fr));border-left:1px solid #7778b4;background:#373a58}#mwi-credit-optimizer button.mwi-stepper-button{display:grid;place-items:center;width:100%;min-width:0;height:19px;min-height:19px!important;margin:0;padding:0!important;border:0!important;border-radius:0!important;background:#3b3e5e!important;color:#f4f5ff!important;line-height:1;touch-action:none;user-select:none}#mwi-credit-optimizer button.mwi-stepper-button+button{border-top:1px solid #62658a!important}#mwi-credit-optimizer button.mwi-stepper-button:hover{background:#4a4e71!important;color:#fff!important}#mwi-credit-optimizer button.mwi-stepper-button:active,#mwi-credit-optimizer button.mwi-stepper-button[data-pressed="true"]{background:#245149!important;color:#bff8eb!important}#mwi-credit-optimizer button.mwi-stepper-button:focus-visible{z-index:5;outline:2px solid #77f3d0!important;outline-offset:-2px;box-shadow:none!important}#mwi-credit-optimizer .mwi-stepper-button svg{display:block;width:16px;height:10px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
        #mwi-credit-optimizer .mwi-price-limit-control{align-self:end;min-width:0}#mwi-credit-optimizer .mwi-price-limit{display:flex;align-items:center;height:40px;min-height:40px;max-width:100%;border:1px solid #5b5d7b;border-radius:6px;background:#292a46;color:#d8d8e8;font-size:11px;line-height:1.2;white-space:nowrap}#mwi-credit-optimizer .mwi-price-limit>span:not(.mwi-number-stepper){padding-inline:7px}#mwi-credit-optimizer .mwi-price-limit>span:last-child{padding-inline-start:5px}#mwi-credit-optimizer .mwi-price-limit .mwi-number-stepper{height:38px;min-height:38px;border-width:0 1px;border-radius:0;box-shadow:none}#mwi-credit-optimizer .mwi-price-limit .mwi-number-stepper:focus-within{outline:0;box-shadow:none}#mwi-credit-optimizer .mwi-price-limit input{height:38px;min-height:38px;margin:0;border:0;border-radius:0;font-variant-numeric:tabular-nums}#mwi-credit-optimizer .mwi-price-limit input::placeholder{color:#686b83;opacity:1}#mwi-credit-optimizer .mwi-price-limit:focus-within{border-color:#65e3ca;outline:2px solid #65e3ca;outline-offset:2px;box-shadow:0 0 0 4px #77f3d026}#mwi-credit-optimizer .mwi-price-limit-error{display:block;width:100%;max-width:260px;margin-top:4px;padding:4px 6px;border:1px solid #8f4f5b;border-radius:4px;background:#3d2730;color:#ffbdc3;font-size:10px;line-height:1.35;white-space:normal}#mwi-credit-optimizer .mwi-price-limit-error[hidden]{display:none!important}
        @container (max-width:400px){#mwi-credit-optimizer .mwi-price-reference-label{padding-inline:4px}#mwi-credit-optimizer .mwi-price-reference button{padding-inline:5px}}
        #mwi-credit-optimizer input,#mwi-credit-optimizer select{width:112px;min-height:32px;border:1px solid #7778b4;border-radius:4px;padding:4px 8px;background:#f1f2ff;color:#1f2030;font:inherit}
        #mwi-credit-optimizer button{min-height:32px;border:0;border-radius:4px;padding:5px 12px;background:#43c4ad;color:#10201f;font-weight:700;cursor:pointer}
        #mwi-credit-optimizer button:disabled{opacity:.55;cursor:wait} #mwi-credit-optimizer .mwi-status{margin:10px 0;color:#c9cbeb}
        #mwi-credit-optimizer .mwi-credit-grid,#mwi-credit-optimizer .mwi-token-value-list,#mwi-credit-optimizer .mwi-upgrade-plan-list,#mwi-credit-optimizer .mwi-material-list{grid-template-columns:repeat(auto-fit,minmax(min(100%,var(--mwi-entry-min-width)),1fr))}
        #mwi-credit-optimizer .mwi-credit-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:var(--mwi-entry-gap)}
        #mwi-credit-optimizer .mwi-credit-section{min-width:0;border:1px solid #474969;border-top:3px solid var(--mwi-credit-color);border-radius:6px;background:#292a46;overflow:hidden;container-type:inline-size}#mwi-credit-optimizer .mwi-credit-body[hidden],#mwi-credit-optimizer .mwi-token-value-body[hidden]{display:none!important}
        #mwi-credit-optimizer .mwi-credit-heading{display:flex;align-items:center;gap:7px;width:100%;min-height:0!important;border:0;border-radius:0;background:transparent!important;color:#fff!important;padding:8px 9px 6px!important;font:inherit;text-align:left;font-size:13px;font-weight:700;cursor:pointer}.mwi-credit-heading:hover{background:#303151!important}.mwi-credit-heading .mwi-collapse-icon{margin-left:auto;color:#c9cbeb;font-size:15px;line-height:1}
        #mwi-credit-optimizer .mwi-credit-body{max-width:100%;overflow-x:auto;overscroll-behavior-inline:contain;scrollbar-width:thin;scrollbar-color:#5b5d7b #202238}#mwi-credit-optimizer .mwi-credit-heading .mwi-item-icon{width:22px;height:22px;flex:0 0 22px}.mwi-credit-section table{width:100%;min-width:360px;table-layout:fixed;border-collapse:collapse;font-size:11px}#mwi-credit-optimizer .mwi-credit-item-column{width:32%}#mwi-credit-optimizer .mwi-credit-exchange-column{width:27%}#mwi-credit-optimizer .mwi-credit-unit-cost-column{width:24%}#mwi-credit-optimizer .mwi-credit-target-cost-column{width:17%}
        #mwi-credit-optimizer th,#mwi-credit-optimizer td{padding:5px 6px;border-top:1px solid #474969;text-align:right;white-space:nowrap}
        #mwi-credit-optimizer th:first-child,#mwi-credit-optimizer td:first-child{text-align:left} #mwi-credit-optimizer th{color:#bfc2de;font-weight:600}
        #mwi-credit-optimizer .mwi-item{display:flex;align-items:center;gap:5px;min-width:0}.mwi-item-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#mwi-credit-optimizer .mwi-credit-section .mwi-item-name{overflow:visible;text-overflow:clip;white-space:normal;overflow-wrap:anywhere;line-height:1.2}
        #mwi-credit-optimizer .mwi-item-icon{display:inline-block;width:24px;height:24px;flex:0 0 24px;vertical-align:middle}.mwi-item-icon-fallback{border-radius:4px;background:#45476b}#mwi-credit-optimizer .mwi-market-item-link{display:inline-grid;place-items:center;flex:0 0 24px;width:24px;min-width:24px;height:24px;min-height:24px!important;padding:0!important;border:1px solid transparent!important;border-radius:5px!important;background:transparent!important;color:inherit!important;line-height:1;cursor:pointer}#mwi-credit-optimizer .mwi-market-item-link:hover,#mwi-credit-optimizer .mwi-market-item-link:focus-visible{border-color:#77f3d0!important;background:#2d6159!important;outline:none;box-shadow:0 0 0 2px #77f3d033}#mwi-credit-optimizer .mwi-market-item-link .mwi-item-icon{display:block}
        #mwi-credit-optimizer .mwi-cost{color:#77f3d0;font-weight:700} #mwi-credit-optimizer .mwi-empty{padding:8px;color:#ffd17c;font-size:12px}#mwi-credit-optimizer .mwi-token-value-section{margin:10px 0;border:1px solid #3a7b70;border-top:3px solid #43c4ad;border-radius:6px;background:#203b3a;overflow:hidden}#mwi-credit-optimizer .mwi-token-value-heading{border-bottom:1px solid #3a7b70}#mwi-credit-optimizer .mwi-token-value-heading .mwi-item-icon{width:22px;height:22px;flex:0 0 22px}#mwi-credit-optimizer .mwi-token-value-list{display:grid;column-gap:var(--mwi-entry-gap);row-gap:0;margin-inline:-1px}#mwi-credit-optimizer .mwi-token-value-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:8px;min-width:0;padding:8px;border-top:1px solid #315d58}#mwi-credit-optimizer .mwi-token-value-row .mwi-item-icon{width:21px;height:21px;flex:0 0 21px}#mwi-credit-optimizer .mwi-token-value-exchange{color:#d7f6ef;font-size:11px;white-space:nowrap}#mwi-credit-optimizer .mwi-token-value-row .mwi-cost{font-size:12px;white-space:nowrap}#mwi-credit-optimizer .mwi-token-value-unpriced{color:#ffd17c;font-size:11px;white-space:nowrap}
        #mwi-credit-optimizer .mwi-upgrade-preset{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;margin:0 0 12px;padding:10px 11px;border:1px solid #3b8478;border-radius:9px;background:linear-gradient(135deg,#1f403d,#202f48);box-shadow:0 4px 14px #101d1c55}#mwi-credit-optimizer .mwi-upgrade-preset-copy{display:grid;gap:3px;min-width:0}#mwi-credit-optimizer .mwi-upgrade-preset-copy strong{color:#dffaf4;font-size:12px}#mwi-credit-optimizer .mwi-upgrade-preset-copy small{color:#abd5cd;font-size:10px;line-height:1.35}#mwi-credit-optimizer .mwi-upgrade-preset-buttons{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:7px}#mwi-credit-optimizer .mwi-upgrade-preset-buttons button{min-height:29px!important;padding:5px 8px!important;font-size:11px;white-space:nowrap;background:#43c4ad!important;color:#10201f!important}#mwi-credit-optimizer .mwi-upgrade-preset-buttons button[data-domain="combat"]{background:#6ea9ff!important;color:#15233f!important}#mwi-credit-optimizer .mwi-upgrade-preset-buttons button:disabled{background:#4d5968!important;color:#bec4ce!important;cursor:not-allowed}
        @container (max-width:520px){#mwi-credit-optimizer .mwi-upgrade-preset{grid-template-columns:minmax(0,1fr);align-items:stretch}#mwi-credit-optimizer .mwi-upgrade-preset-buttons{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));justify-content:stretch}#mwi-credit-optimizer .mwi-upgrade-preset-buttons button{width:100%;min-width:0}}
        #mwi-credit-optimizer .mwi-upgrade-plan-list{display:grid;gap:var(--mwi-entry-gap)}#mwi-credit-optimizer .mwi-upgrade-plan{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 36px;gap:9px;align-items:end;padding:11px;border:1px solid #45486d;border-radius:8px;background:linear-gradient(135deg,#2c2e4d,#252640);box-shadow:0 4px 13px #13142555}#mwi-credit-optimizer .mwi-upgrade-plan label{min-width:0;text-align:left;justify-items:stretch;font-size:12px}#mwi-credit-optimizer .mwi-upgrade-plan label:first-child{grid-column:1/-1;grid-row:1}#mwi-credit-optimizer .mwi-upgrade-plan label:nth-child(2){grid-column:1;grid-row:2}#mwi-credit-optimizer .mwi-upgrade-plan label:nth-child(3){grid-column:2;grid-row:2}#mwi-credit-optimizer .mwi-upgrade-plan select{width:100%!important;max-width:none;min-width:0}#mwi-credit-optimizer .mwi-remove-plan{grid-column:3;grid-row:2;width:36px;min-width:36px;padding:0!important;font-size:21px;line-height:1;background:#555773!important;color:#fff!important}#mwi-credit-optimizer .mwi-upgrade-actions{display:flex;justify-content:center;gap:9px;margin:12px 0 4px}#mwi-credit-optimizer .mwi-clear-upgrade-plans{background:#a04455!important;color:#fff!important}#mwi-credit-optimizer .mwi-clear-upgrade-plans:hover{background:#bd4d61!important}#mwi-credit-optimizer .mwi-token-budget{display:grid;gap:8px;margin:10px 0 4px;padding:10px 11px;border:1px solid #56597f;border-radius:8px;background:linear-gradient(135deg,#30314f,#292a46)}#mwi-credit-optimizer .mwi-token-budget-heading{display:flex;justify-content:space-between;align-items:start;gap:10px;color:#e8e9f6}#mwi-credit-optimizer .mwi-token-budget-heading>span:first-child{display:grid;gap:2px}#mwi-credit-optimizer .mwi-token-budget-heading strong{font-size:12px}#mwi-credit-optimizer .mwi-token-budget-heading small{color:#bfc2de;font-size:10px;line-height:1.35}#mwi-credit-optimizer .mwi-token-budget-heading>span:last-child{color:#77f3d0;font-size:11px;white-space:nowrap}#mwi-credit-optimizer .mwi-token-budget-inputs{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px}#mwi-credit-optimizer .mwi-token-budget-inputs input[type="range"]{width:100%;min-height:24px;padding:0;border:0;background:transparent;accent-color:#43c4ad}#mwi-credit-optimizer .mwi-token-budget-inputs label{display:flex;align-items:center;gap:5px;color:#c9cbeb;font-size:11px}#mwi-credit-optimizer .mwi-token-budget-inputs input[type="number"]{width:100px;min-height:30px}#mwi-credit-optimizer .mwi-token-credit-plan-toggle{display:grid;grid-template-columns:24px minmax(0,1fr);align-items:center;column-gap:9px;width:100%;margin:9px 0 4px;padding:9px 11px!important;border:1px solid #56597f!important;border-radius:8px!important;background:linear-gradient(135deg,#30314f,#292a46)!important;color:#e8e9f6!important;text-align:left}#mwi-credit-optimizer .mwi-token-credit-plan-toggle[data-active="true"]{border-color:#43c4ad!important;background:linear-gradient(135deg,#20453f,#243e3c)!important;color:#e4fff8!important;box-shadow:0 0 0 1px #43c4ad33}#mwi-credit-optimizer .mwi-token-credit-plan-indicator{display:grid;place-items:center;width:24px;height:24px;border:2px solid #777aa4;border-radius:6px;background:#20213a;color:#10201f;font-size:16px;line-height:1}#mwi-credit-optimizer .mwi-token-credit-plan-toggle[data-active="true"] .mwi-token-credit-plan-indicator{border-color:#77f3d0;background:#77f3d0}#mwi-credit-optimizer .mwi-token-credit-plan-copy{display:grid;gap:2px;min-width:0}#mwi-credit-optimizer .mwi-token-credit-plan-copy strong{font-size:12px}#mwi-credit-optimizer .mwi-token-credit-plan-copy small{color:#bfc2de;font-size:10px;font-weight:500;line-height:1.35}#mwi-credit-optimizer .mwi-token-credit-plan-toggle[data-active="true"] small{color:#bce8de}
        #mwi-credit-optimizer .mwi-material-list{display:grid;gap:var(--mwi-entry-gap);margin-top:12px}.mwi-material-row{position:relative;align-self:start;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;padding:11px;border:1px solid #45486d;border-left:3px solid var(--mwi-material-accent);border-radius:8px;background:linear-gradient(135deg,#292b48,#23243d);box-shadow:0 4px 13px #13142544}.mwi-material-row-token{min-height:0;padding:9px 11px;background:linear-gradient(135deg,#2b2c49,#24253f)}.mwi-material-credit{display:flex;align-items:center;gap:8px;min-width:0}.mwi-material-copy{min-width:0;display:grid;gap:2px}.mwi-material-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#f4f5ff;font-weight:700}.mwi-material-copy small{color:#aeb1d3;font-size:11px}.mwi-material-required{display:grid;justify-items:end;align-content:center;gap:1px;text-align:right}.mwi-material-required small{color:#aeb1d3;font-size:10px}.mwi-material-required strong{color:#77f3d0;font-size:18px;line-height:1.1}.mwi-material-plan{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;align-items:center;column-gap:10px;border:1px solid #356c63;border-radius:7px;background:linear-gradient(135deg,#1f3e3c,#1d3736);overflow:hidden}.mwi-material-plan-auto{border-color:#b17c32;background:linear-gradient(135deg,#493a22,#3d3325)}.mwi-material-plan-auto .mwi-material-plan-icon{border-color:#d7a64d;background:linear-gradient(135deg,#725425,#5c4525)}.mwi-material-plan-auto .mwi-material-plan-need strong{color:#ffd17c}.mwi-material-plan-item{grid-row:1/-1;display:flex;align-items:center;gap:10px;min-width:0;padding:8px 0 8px 8px}.mwi-material-plan-icon{display:grid!important;place-items:center;flex:0 0 52px!important;width:52px!important;height:52px!important;min-width:52px!important;padding:0!important;border:1px solid #4da496;border-radius:7px;background:linear-gradient(135deg,#306b62,#275a53);box-shadow:inset 0 1px #7bd8c822,0 2px 5px #10232166}.mwi-material-plan-icon .mwi-market-item-link{width:50px!important;height:50px!important;min-width:50px!important;min-height:50px!important;border:0!important;border-radius:7px!important}.mwi-material-plan-icon .mwi-item-icon{width:50px!important;height:50px!important;flex:0 0 50px!important;max-width:50px;max-height:50px;object-fit:contain}.mwi-material-plan-item>span:last-child{min-width:0;display:grid;gap:3px}.mwi-material-plan-item b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#e3fbf5;font-size:14px;line-height:1.15}.mwi-material-plan-item small{color:#afd4cd;font-size:12px;line-height:1.15}.mwi-material-plan-need{display:grid;justify-items:end;gap:1px;padding:8px 9px 0 0}.mwi-material-plan-need small{color:#afd4cd;font-size:10px}.mwi-material-plan-need strong{color:#77f3d0;font-size:17px;line-height:1}.mwi-material-plan-rate{grid-column:2;align-self:end;padding:0 9px 9px 0;color:#c5e3dd;font-size:10px;text-align:right;white-space:nowrap}.mwi-material-plan-unavailable{padding:9px;color:#ffd17c;font-size:11px}.mwi-plan-summary{display:flex;flex-wrap:wrap;justify-content:center;gap:5px;margin:12px 0 8px;color:#d7d9ed;font-size:12px}.mwi-plan-summary span:not(.mwi-plan-separator){padding:4px 7px;border:1px solid #45486d;border-radius:999px;background:#292a46}.mwi-plan-separator{display:none}.mwi-upgrade-cost-summary{display:grid;gap:7px;margin:8px 0 10px;padding:11px 12px;border:1px solid #3d8d80;border-radius:8px;background:linear-gradient(135deg,#1d3d3b,#203b3a);box-shadow:0 5px 14px #101d1c55}.mwi-upgrade-cost-title{color:#b7e6dc;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}.mwi-upgrade-cost-summary>div:not(.mwi-upgrade-cost-note):not(.mwi-upgrade-cost-title){display:flex;justify-content:space-between;gap:8px;align-items:baseline}.mwi-upgrade-cost-summary span{color:#d7f6ef}.mwi-upgrade-cost-summary strong{color:#77f3d0;font-size:15px;text-align:right}.mwi-upgrade-cost-note{color:#ffd17c;font-size:11px}.mwi-upgrade-auto-token-note{color:#9bead8}.mwi-upgrade-cost-unavailable{color:#ffd17c;border-color:#80663f;background:#3b3323}.mwi-plugin-version .mwi-update-link,#mwi-credit-optimizer .mwi-plugin-footer a{color:#fff;text-decoration:underline;text-underline-offset:2px}.mwi-plugin-version .mwi-update-link:hover,#mwi-credit-optimizer .mwi-plugin-footer a:hover{color:#77f3d0}.mwi-plugin-footer{margin-top:16px;padding:10px 4px 2px;border-top:1px solid #474969;color:#aeb1d3;font-size:12px;line-height:1.6;text-align:center}#mwi-credit-optimizer .mwi-sort-dragging{border-color:#77f3d0!important;box-shadow:0 10px 24px #090a12aa;opacity:.92}#mwi-credit-optimizer .mwi-sort-drop-before:before,#mwi-credit-optimizer .mwi-sort-drop-after:after{position:absolute;right:0;left:0;z-index:9;height:2px;background:#77f3d0;content:""}#mwi-credit-optimizer .mwi-sort-drop-before:before{top:-4px}#mwi-credit-optimizer .mwi-sort-drop-after:after{bottom:-4px}#mwi-credit-optimizer .mwi-view-tab-item.mwi-sort-drop-before:before,#mwi-credit-optimizer .mwi-view-tab-item.mwi-sort-drop-after:after{top:5px;bottom:5px;width:2px;height:auto}#mwi-credit-optimizer .mwi-view-tab-item.mwi-sort-drop-before:before{right:auto;left:-1px}#mwi-credit-optimizer .mwi-view-tab-item.mwi-sort-drop-after:after{right:-1px;left:auto}
        #mwi-credit-optimizer .mwi-material-shortfall{color:#ff737d;font-weight:700}
        #mwi-credit-optimizer .mwi-field-error{color:#ff9ca3!important}
        #mwi-credit-optimizer .mwi-guild-point-history-actions{display:flex;flex-wrap:wrap;flex:0 0 auto;gap:6px}
        #mwi-credit-optimizer .mwi-guild-point-history-actions button{min-height:36px;padding:4px 8px;border:1px solid #535975;background:transparent;color:#cbd1e7;font-size:12px}
        #mwi-credit-optimizer .mwi-guild-point-history-actions button[data-role="reset-guild-point-history"]{border-color:transparent;color:#d7b4bb}
        #mwi-credit-optimizer .mwi-guild-point-history{border-top:1px solid #38635d;color:#c5d9d5;font-size:12px}
        #mwi-credit-optimizer .mwi-guild-point-history>summary{padding:6px 9px;cursor:pointer;user-select:none}
        #mwi-credit-optimizer .mwi-guild-point-manual-form{border-top:1px solid #38635d;background:#203330}
        #mwi-credit-optimizer .mwi-guild-point-table-scroll{overflow:visible}
        #mwi-credit-optimizer .mwi-guild-point-history table{width:100%;min-width:0;border-collapse:collapse;table-layout:fixed;font-variant-numeric:tabular-nums}
        #mwi-credit-optimizer .mwi-guild-point-history th,#mwi-credit-optimizer .mwi-guild-point-history td{box-sizing:border-box;padding:10px 12px;border-bottom:1px solid #36534f;text-align:left}
        #mwi-credit-optimizer .mwi-guild-point-history thead th{position:sticky;top:0;z-index:1;background:#29443f;color:#abd5cd;font-weight:600}
        #mwi-credit-optimizer .mwi-guild-point-history th:first-child{width:31%}
        #mwi-credit-optimizer .mwi-guild-point-history th:nth-child(2){width:42%}
        #mwi-credit-optimizer .mwi-guild-point-history th:last-child{width:27%}
        #mwi-credit-optimizer .mwi-guild-point-history tbody th{background:#24273d;color:#cbd3e6;font-weight:400}
        #mwi-credit-optimizer .mwi-guild-point-history tbody td{background:#24273d}
        #mwi-credit-optimizer .mwi-guild-point-history tbody tr[data-source="manual"] :is(th,td){background:#253b3a}
        #mwi-credit-optimizer .mwi-guild-point-history tbody tr[data-current-week="true"] :is(th,td){border-top:1px solid #67b9a9;background:#1d3534}
        #mwi-credit-optimizer .mwi-guild-point-current-label{display:block;margin-top:2px;color:#77f3d0;font-size:12px;font-weight:700}
        #mwi-credit-optimizer .mwi-guild-point-history tr[data-next-week="true"] td:last-child{white-space:normal}
        #mwi-credit-optimizer .mwi-guild-point-history input{box-sizing:border-box;width:100%;min-width:0;height:36px;padding:5px 7px;border:1px solid #4d6966;border-radius:4px;background:#171a2b;color:#eef5ff;font:14px ui-monospace,SFMono-Regular,Menlo,monospace}
        #mwi-credit-optimizer .mwi-guild-point-history input::placeholder{color:#9ea9bd;opacity:1}
        #mwi-credit-optimizer .mwi-guild-point-readonly{display:block;padding:4px 7px;color:#dffff7;font:600 14px ui-monospace,SFMono-Regular,Menlo,monospace}
        #mwi-credit-optimizer .mwi-guild-point-tracked-value{display:flex;align-items:center;justify-content:space-between;gap:5px;min-width:0}
        #mwi-credit-optimizer .mwi-guild-point-tracked-value .mwi-guild-point-readonly{min-width:0;padding-inline-start:0}
        #mwi-credit-optimizer .mwi-guild-point-tracked-value button{flex:0 0 auto;min-height:32px;padding:2px 7px;border-color:#655f79;background:#34344c;color:#e8e9f8;font-size:12px}
        #mwi-credit-optimizer .mwi-guild-point-history tbody tr[data-source="trackedEditing"] :is(th,td){background:#3b3428}
        #mwi-credit-optimizer .mwi-guild-point-history tbody tr[data-source="manualOverride"] :is(th,td){background:#3a3037}
        #mwi-credit-optimizer .mwi-guild-point-history td small{color:#91bbb4}
        #mwi-credit-optimizer .mwi-guild-point-manual-footer{display:flex;align-items:center;justify-content:space-between;gap:9px;padding:8px 9px}
        #mwi-credit-optimizer .mwi-guild-point-manual-footer button{flex:0 0 auto;min-height:36px;padding:4px 9px;font-size:12px}
        #mwi-credit-optimizer .mwi-guild-point-manual-hint,#mwi-credit-optimizer .mwi-guild-point-history-empty{min-width:0;margin:0;color:#91bbb4;line-height:1.4}
        #mwi-credit-optimizer .mwi-guild-point-dialog-layer{position:fixed;z-index:80;inset:0;display:grid;place-items:center;padding:16px;background:#0d101bc7;overscroll-behavior:contain}
        #mwi-credit-optimizer .mwi-guild-point-dialog{display:grid;width:min(410px,calc(100vw - 32px));max-height:calc(100dvh - 32px);grid-template-columns:34px minmax(0,1fr);gap:10px;padding:16px;border-radius:12px;background:#292a43;box-shadow:0 18px 48px #070812cc;color:#eef5ff;overflow:auto}
        #mwi-credit-optimizer .mwi-guild-point-dialog-mark{width:30px;height:30px;fill:#5c4828;stroke:#ffd17c;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
        #mwi-credit-optimizer .mwi-guild-point-dialog-mark circle{fill:#ffd17c;stroke:none}
        #mwi-credit-optimizer .mwi-guild-point-dialog-copy{display:grid;gap:7px;min-width:0}
        #mwi-credit-optimizer .mwi-guild-point-dialog-copy h4{margin:0;color:#fff4cc;font-size:14px;line-height:1.3}
        #mwi-credit-optimizer .mwi-guild-point-dialog-copy p,#mwi-credit-optimizer .mwi-guild-point-dialog-copy small{margin:0;line-height:1.5;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-guild-point-dialog-copy p{color:#eef1fb;font-size:12px}
        #mwi-credit-optimizer .mwi-guild-point-dialog-copy small{color:#bbc3d8;font-size:12px}
        #mwi-credit-optimizer .mwi-guild-point-dialog-actions{grid-column:1/-1;display:flex;justify-content:flex-end;gap:7px;margin-top:4px}
        #mwi-credit-optimizer .mwi-guild-point-dialog-actions button{min-height:34px;padding:6px 11px}
        #mwi-credit-optimizer .mwi-guild-point-dialog-actions .mwi-guild-point-dialog-confirm{background:#73572c;color:#fff4cc}
        @container (max-width:520px){#mwi-credit-optimizer .mwi-guild-point-history-actions{justify-content:flex-end}#mwi-credit-optimizer .mwi-guild-point-manual-footer{align-items:stretch;flex-direction:column}#mwi-credit-optimizer .mwi-guild-point-manual-footer button{align-self:flex-end}}
        #mwi-credit-optimizer .mwi-token-credit-plan-toggle[data-active="mixed"]{border-color:#d8a33c!important;background:linear-gradient(135deg,#493f2a,#353147)!important;color:#fff4d4!important;box-shadow:0 0 0 1px #d8a33c33}#mwi-credit-optimizer .mwi-token-credit-plan-toggle[data-active="mixed"] .mwi-token-credit-plan-indicator{border-color:#ffd17c;background:#ffd17c;color:#332814}#mwi-credit-optimizer .mwi-material-copy{flex:1 1 auto}#mwi-credit-optimizer .mwi-material-exchange-mode{flex:0 0 auto;min-height:26px!important;padding:4px 7px!important;border:1px solid #66698f!important;border-radius:999px!important;background:#353653!important;color:#dfe1f4!important;font-size:10px;line-height:1.1;white-space:nowrap}#mwi-credit-optimizer .mwi-material-exchange-mode:hover{border-color:#77f3d0!important}#mwi-credit-optimizer .mwi-material-exchange-mode[data-active="true"]{border-color:#43c4ad!important;background:#245149!important;color:#dffff7!important;box-shadow:0 0 0 1px #43c4ad22}/* Compact shrine planner and aligned result rows. */


        #mwi-credit-optimizer .mwi-upgrade-planner{margin:0 0 9px;border:1px solid #4b4f75;border-radius:9px;background:#242641;overflow:hidden}
        #mwi-credit-optimizer .mwi-upgrade-preset{grid-template-columns:minmax(170px,1fr) auto;gap:7px;margin:0;padding:7px 8px;border:0;border-bottom:1px solid #3b8478;border-radius:0;background:linear-gradient(135deg,#1f403d,#202f48);box-shadow:none}
        #mwi-credit-optimizer .mwi-upgrade-preset-copy{display:flex;align-items:baseline;flex-wrap:wrap;gap:3px 9px}
        #mwi-credit-optimizer .mwi-upgrade-preset-buttons button{min-height:28px!important;padding:4px 8px!important}
        #mwi-credit-optimizer .mwi-upgrade-plan-list{display:grid;grid-template-columns:minmax(0,1fr);gap:0}
        #mwi-credit-optimizer .mwi-upgrade-plan-columns,#mwi-credit-optimizer .mwi-upgrade-plan{display:grid;grid-template-columns:minmax(140px,1.5fr) minmax(70px,.65fr) 18px minmax(70px,.65fr) 32px;gap:6px}
        #mwi-credit-optimizer .mwi-upgrade-plan-columns{align-items:end;padding:4px 8px 2px;border-bottom:1px solid #3e4264;background:#252742;color:#aeb1d3;font-size:10px}
        #mwi-credit-optimizer .mwi-upgrade-plan{align-items:center;padding:6px 8px;border:0;border-bottom:1px solid #3e4264;border-radius:0;background:#282a46;box-shadow:none}
        #mwi-credit-optimizer .mwi-upgrade-plan label{min-width:0;font-size:11px}
        #mwi-credit-optimizer .mwi-upgrade-field-label{display:none}
        #mwi-credit-optimizer .mwi-upgrade-plan label.mwi-upgrade-plan-shrine{grid-column:1;grid-row:1}
        #mwi-credit-optimizer .mwi-upgrade-plan label.mwi-upgrade-plan-start{grid-column:2;grid-row:1}
        #mwi-credit-optimizer .mwi-upgrade-level-arrow{grid-column:3;grid-row:1;align-self:center;justify-self:center;color:#aeb2d0}
        #mwi-credit-optimizer .mwi-upgrade-plan label.mwi-upgrade-plan-target{grid-column:4;grid-row:1}
        #mwi-credit-optimizer .mwi-upgrade-plan select{width:100%!important;min-height:31px;max-width:none;min-width:0}
        #mwi-credit-optimizer .mwi-remove-plan{grid-column:5;grid-row:1;width:32px;min-width:32px;min-height:31px;padding:0!important;border:1px solid #74414b!important;border-radius:6px!important;background:#56323b!important;color:#ffdce2!important;font-size:18px;line-height:1}
        #mwi-credit-optimizer .mwi-upgrade-actions{display:flex;justify-content:space-between;align-items:center;gap:9px;margin:0;padding:7px 9px;background:#292b48}
        #mwi-credit-optimizer .mwi-upgrade-actions small{color:#bfc2de;font-size:10px}
        #mwi-credit-optimizer .mwi-upgrade-actions>span{display:flex;gap:7px}
        #mwi-credit-optimizer .mwi-upgrade-actions button{min-height:29px!important;padding:4px 9px!important;font-size:11px}
        #mwi-credit-optimizer .mwi-token-budget{display:grid;grid-template-columns:minmax(150px,.7fr) minmax(220px,1.5fr) auto;align-items:center;gap:8px;margin:0 0 7px;padding:7px 9px}
        #mwi-credit-optimizer .mwi-token-budget-heading{display:grid;gap:2px;min-width:0}
        #mwi-credit-optimizer .mwi-token-budget-inputs{grid-template-columns:minmax(54px,1fr) auto auto;gap:8px}
        #mwi-credit-optimizer .mwi-token-budget-range-wrap{position:relative;display:grid;align-items:center;min-width:0}
        #mwi-credit-optimizer .mwi-token-budget-inputs input[type="range"]{position:relative;z-index:1}
        #mwi-credit-optimizer .mwi-token-budget-snap-points{position:absolute;z-index:2;left:8px;right:8px;top:50%;height:0;pointer-events:none}
        #mwi-credit-optimizer .mwi-token-budget-snap-points i{position:absolute;left:var(--mwi-snap-position);width:4px;height:4px;border:1px solid #d6d8eb;border-radius:50%;background:#555873;box-shadow:0 0 0 1px #20213a;transform:translate(-50%,-50%)}
        #mwi-credit-optimizer .mwi-token-budget-percent{display:inline-grid;place-items:center;min-width:38px;padding:3px 5px;border:1px solid #686b92;border-radius:999px;background:#252640;color:#dfe1f4;font-size:10px;font-weight:700;line-height:1.2;font-variant-numeric:tabular-nums}
        #mwi-credit-optimizer .mwi-token-budget-percent[data-snapped="true"]{border-color:#d8a33c;background:#493f2a;color:#ffe09a}
        #mwi-credit-optimizer .mwi-token-budget-available{justify-self:end;color:#77f3d0;font-size:11px;white-space:nowrap}
        #mwi-credit-optimizer .mwi-status[data-role="upgrade-status"]{margin:7px 0 3px;color:#c9cbeb;font-size:11px;text-align:center}
        #mwi-credit-optimizer .mwi-plan-summary{justify-content:flex-start;gap:5px;margin:6px 0}
        #mwi-credit-optimizer .mwi-upgrade-cost-summary{display:flex;align-items:center;flex-wrap:wrap;gap:6px 18px;margin:7px 0;padding:8px 10px;box-shadow:none}
        #mwi-credit-optimizer .mwi-upgrade-cost-summary>div:not(.mwi-upgrade-cost-note):not(.mwi-upgrade-cost-title){display:flex;flex-wrap:wrap;align-items:baseline;gap:6px}
        #mwi-credit-optimizer .mwi-upgrade-cost-summary strong{font-size:14px}
        #mwi-credit-optimizer .mwi-upgrade-cost-summary>div>span{min-width:0;white-space:normal;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-upgrade-cost-note{flex:0 1 auto}
        #mwi-credit-optimizer .mwi-material-list{display:grid;grid-template-columns:minmax(0,1fr);gap:7px;margin-top:7px}
        #mwi-credit-optimizer .mwi-material-row{display:grid;grid-template-columns:minmax(125px,1.05fr) 62px 58px minmax(280px,1.8fr);align-items:center;gap:5px;padding:6px 7px;box-shadow:none}
        #mwi-credit-optimizer .mwi-material-row-token{min-height:0;padding:7px 8px}
        #mwi-credit-optimizer .mwi-material-credit{grid-column:1;min-width:0}
        #mwi-credit-optimizer .mwi-material-credit>.mwi-market-item-link{width:32px;min-width:32px;height:32px;min-height:32px!important}
        #mwi-credit-optimizer .mwi-material-credit>.mwi-market-item-link .mwi-item-icon{width:30px;height:30px;flex-basis:30px}
        #mwi-credit-optimizer .mwi-material-name{font-size:13px}
        #mwi-credit-optimizer .mwi-material-required{grid-column:2}
        #mwi-credit-optimizer .mwi-material-required strong{font-size:16px}
        #mwi-credit-optimizer .mwi-material-exchange-mode,#mwi-credit-optimizer .mwi-material-exchange-mode-spacer{grid-column:3;justify-self:start}
        #mwi-credit-optimizer .mwi-material-plans{grid-column:4;display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:5px;min-width:0}
        #mwi-credit-optimizer .mwi-material-plan{grid-column:auto;min-width:0;column-gap:7px}
        #mwi-credit-optimizer .mwi-material-plan-item{gap:7px;padding:5px 0 5px 5px}
        #mwi-credit-optimizer .mwi-material-plan-icon{flex:0 0 40px!important;width:40px!important;height:40px!important;min-width:40px!important}
        #mwi-credit-optimizer .mwi-material-plan-icon .mwi-market-item-link{width:38px!important;height:38px!important;min-width:38px!important;min-height:38px!important}
        #mwi-credit-optimizer .mwi-material-plan-icon .mwi-item-icon{width:38px!important;height:38px!important;flex:0 0 38px!important;max-width:38px;max-height:38px}
        #mwi-credit-optimizer .mwi-material-plan-item b{font-size:12px}
        #mwi-credit-optimizer .mwi-material-plan-item small{font-size:10px}
        #mwi-credit-optimizer .mwi-material-plan-need{padding:5px 6px 0 0}
        #mwi-credit-optimizer .mwi-material-plan-need strong{font-size:15px}
        #mwi-credit-optimizer .mwi-material-plan-rate{padding:0 6px 6px 0}
        #mwi-credit-optimizer .mwi-material-plan-covered{align-self:center;color:#9bdab8;font-size:11px}
        @container (max-width:650px){#mwi-credit-optimizer .mwi-plan-summary{display:none}}
        @container (max-width:520px){#mwi-credit-optimizer .mwi-token-budget{grid-template-columns:minmax(0,1fr) minmax(220px,1.2fr)}#mwi-credit-optimizer .mwi-token-budget-available{grid-column:1/-1;justify-self:start}#mwi-credit-optimizer .mwi-plan-summary{display:none}#mwi-credit-optimizer .mwi-material-row{grid-template-columns:minmax(125px,1fr) 62px 58px}#mwi-credit-optimizer .mwi-material-plans{grid-column:1/-1}}
        @container (max-width:400px){#mwi-credit-optimizer .mwi-upgrade-preset{grid-template-columns:minmax(0,1fr);align-items:stretch}#mwi-credit-optimizer .mwi-upgrade-preset-copy strong{display:none}#mwi-credit-optimizer .mwi-upgrade-preset-buttons{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));justify-content:stretch}#mwi-credit-optimizer .mwi-upgrade-preset-buttons button{width:100%;min-width:0;padding-inline:4px!important}#mwi-credit-optimizer .mwi-upgrade-plan-columns{display:none}#mwi-credit-optimizer .mwi-upgrade-plan{grid-template-columns:minmax(0,1fr) 18px minmax(0,1fr) 32px;align-items:end}#mwi-credit-optimizer .mwi-upgrade-field-label{display:block}#mwi-credit-optimizer .mwi-upgrade-plan label.mwi-upgrade-plan-shrine{grid-column:1/4;grid-row:1}#mwi-credit-optimizer .mwi-upgrade-plan label.mwi-upgrade-plan-start{grid-column:1;grid-row:2}#mwi-credit-optimizer .mwi-upgrade-level-arrow{display:block;grid-column:2;grid-row:2}#mwi-credit-optimizer .mwi-upgrade-plan label.mwi-upgrade-plan-target{grid-column:3;grid-row:2}#mwi-credit-optimizer .mwi-remove-plan{grid-column:4;grid-row:1}#mwi-credit-optimizer .mwi-upgrade-actions{align-items:center;flex-direction:row}#mwi-credit-optimizer .mwi-upgrade-actions>span{display:flex}#mwi-credit-optimizer .mwi-token-budget{grid-template-columns:minmax(0,1fr) auto}#mwi-credit-optimizer .mwi-token-budget-heading{grid-column:1;grid-row:1}#mwi-credit-optimizer .mwi-token-budget-inputs{grid-column:1/-1;grid-row:2}#mwi-credit-optimizer .mwi-token-budget-available{grid-column:2;grid-row:1;align-self:start}#mwi-credit-optimizer .mwi-upgrade-cost-summary{align-items:flex-start;flex-direction:column;gap:4px;padding:6px 7px}#mwi-credit-optimizer .mwi-material-row{grid-template-columns:minmax(0,1fr) auto}#mwi-credit-optimizer .mwi-material-required{grid-column:2;grid-row:1}#mwi-credit-optimizer .mwi-material-exchange-mode,#mwi-credit-optimizer .mwi-material-exchange-mode-spacer{grid-column:1/-1}#mwi-credit-optimizer .mwi-material-plans{grid-column:1/-1}#mwi-credit-optimizer .mwi-material-plan{grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto}#mwi-credit-optimizer .mwi-material-plan-item{grid-row:1/-1}#mwi-credit-optimizer .mwi-material-plan-need{grid-column:2;justify-items:end;padding:5px 6px 0 0}#mwi-credit-optimizer .mwi-material-plan-rate{grid-column:2;padding:0 6px 6px 0;text-align:right}}
        @container (max-width:650px){#mwi-credit-optimizer .mwi-token-budget{grid-template-columns:minmax(0,1fr) auto}#mwi-credit-optimizer .mwi-token-budget-heading{grid-column:1;grid-row:1}#mwi-credit-optimizer .mwi-token-budget-inputs{grid-column:1/-1;grid-row:2}#mwi-credit-optimizer .mwi-token-budget-available{grid-column:2;grid-row:1;align-self:start;justify-self:end}}
        @container (max-width:400px){#mwi-credit-optimizer .mwi-token-budget-inputs input[type="number"]{width:76px}#mwi-credit-optimizer .mwi-token-budget-inputs label>span{display:none}#mwi-credit-optimizer .mwi-token-budget-percent{min-width:34px;padding-inline:4px}}
        #mwi-credit-optimizer .mwi-guild-point-history tbody tr:hover :is(th,td){background:#303d4a}

        #mwi-credit-optimizer [data-role="construction-view"]{font-size:14px;line-height:1.55}
        #mwi-credit-optimizer .mwi-guild-point-history{font-size:14px;line-height:1.55}
        #mwi-credit-optimizer .mwi-guild-point-history>summary{padding:12px 14px}
        #mwi-credit-optimizer .mwi-guild-point-history td small{font-size:12px}
        #mwi-credit-optimizer .mwi-guild-point-tracked-value{flex-wrap:wrap}
        #mwi-credit-optimizer .mwi-guild-point-manual-hint{font-size:12px}/* Shrine route workspace: one visual signature, compact utility controls, and explicit overflow safety. */


        #mwi-credit-optimizer{
          --mwi-void:#171827;
          --mwi-orbit:#242640;
          --mwi-panel:#2a2c49;
          --mwi-mint:#43c4ad;
          --mwi-mint-data:#77f3d0;
          --mwi-amber:#e2b45e;
          --mwi-danger:#b64b63;
        }
        #mwi-credit-optimizer :is(button,input,select):focus-visible{
          position:relative;
          z-index:4;
          outline:2px solid var(--mwi-mint-data);
          outline-offset:2px;
          box-shadow:0 0 0 4px #77f3d026;
        }
        #mwi-credit-optimizer .mwi-upgrade-planner{
          border-color:#4a4e77;
          border-radius:10px;
          background:linear-gradient(180deg,#262842 0%,#22243b 100%);
          box-shadow:0 8px 22px #0d0e1840;
        }
        #mwi-credit-optimizer .mwi-upgrade-preset{
          grid-template-columns:minmax(150px,1fr) auto;
          min-width:0;
          padding:7px 8px;
          border-bottom-color:#3d766e;
          background:linear-gradient(105deg,#203c3a 0%,#242944 58%,#242640 100%);
        }
        #mwi-credit-optimizer .mwi-upgrade-preset-copy{
          min-width:0;
          gap:2px 9px;
        }
        #mwi-credit-optimizer .mwi-upgrade-preset-copy strong{
          color:#ebfff9;
          font-family:ui-rounded,"SF Pro Rounded","PingFang SC",system-ui,sans-serif;
          font-size:11px;
          letter-spacing:.02em;
        }
        #mwi-credit-optimizer .mwi-upgrade-preset-copy small{
          min-width:0;
          color:#a9d6cc;
          overflow-wrap:anywhere;
        }
        #mwi-credit-optimizer .mwi-upgrade-preset-buttons{
          min-width:0;
          gap:6px;
        }
        #mwi-credit-optimizer .mwi-upgrade-preset-buttons button{
          min-width:0;
          min-height:28px!important;
          padding:4px 8px!important;
          border:1px solid #61d5c2!important;
          background:#2c665d!important;
          color:#eafff9!important;
          font-size:10px;
          line-height:1.2;
          white-space:normal;
          overflow-wrap:anywhere;
        }
        #mwi-credit-optimizer .mwi-upgrade-preset-buttons button[data-domain="combat"]{
          border-color:#6ea9ff!important;
          background:#344f7d!important;
          color:#eef5ff!important;
        }
        #mwi-credit-optimizer .mwi-upgrade-plan-columns,#mwi-credit-optimizer .mwi-upgrade-plan{
          grid-template-columns:minmax(108px,1.6fr) minmax(54px,.7fr) 12px minmax(54px,.7fr) 30px;
          gap:5px;
        }
        #mwi-credit-optimizer .mwi-upgrade-plan-columns{
          position:relative;
          z-index:1;
          min-width:0;
          padding:4px 7px 3px;
          border-bottom-color:#414568;
          background:#242641;
          font-size:9px;
          letter-spacing:.03em;
        }
        #mwi-credit-optimizer .mwi-upgrade-plan{
          position:relative;
          z-index:1;
          min-width:0;
          padding:5px 7px;
          border-bottom-color:#3c405f;
          background:#292b47e8;
          transition:background-color .16s ease;
        }
        #mwi-credit-optimizer .mwi-upgrade-plan:hover,#mwi-credit-optimizer .mwi-upgrade-plan:focus-within{
          background:#303250;
        }
        #mwi-credit-optimizer .mwi-upgrade-plan label{
          min-width:0;
          gap:2px;
        }
        #mwi-credit-optimizer .mwi-upgrade-field-label{display:none}
        #mwi-credit-optimizer .mwi-upgrade-plan label.mwi-upgrade-plan-shrine{grid-column:1;grid-row:1}
        #mwi-credit-optimizer .mwi-upgrade-plan label.mwi-upgrade-plan-start{grid-column:2;grid-row:1}
        #mwi-credit-optimizer .mwi-upgrade-level-arrow{display:block;grid-column:3;grid-row:1}
        #mwi-credit-optimizer .mwi-upgrade-plan label.mwi-upgrade-plan-target{grid-column:4;grid-row:1}
        #mwi-credit-optimizer .mwi-remove-plan{grid-column:5;grid-row:1}
        #mwi-credit-optimizer .mwi-upgrade-plan select{
          min-width:0;
          min-height:30px;
          padding:3px 5px;
          border-color:#7478ad;
          border-radius:5px;
          overflow:hidden;
          text-overflow:ellipsis;
          white-space:nowrap;
          font-size:11px;
          line-height:1.2;
        }
        #mwi-credit-optimizer .mwi-upgrade-level-arrow{
          color:#9fa5d4;
          font-size:13px;
        }
        #mwi-credit-optimizer .mwi-remove-plan{
          width:30px;
          min-width:30px;
          min-height:30px;
          border-color:#75404c!important;
          background:#56323c!important;
          color:#ffe4e8!important;
          font-size:16px;
          transition:background-color .16s ease,transform .16s ease;
        }
        #mwi-credit-optimizer .mwi-remove-plan:hover{
          background:#713c48!important;
          transform:translateY(-1px);
        }
        #mwi-credit-optimizer .mwi-upgrade-actions{
          min-width:0;
          padding:6px 8px;
          border-top:1px solid #353958;
          background:#252742;
        }
        #mwi-credit-optimizer .mwi-upgrade-actions small{
          min-width:0;
          overflow-wrap:anywhere;
        }
        #mwi-credit-optimizer .mwi-upgrade-actions>span{min-width:0;flex:0 0 auto}
        #mwi-credit-optimizer .mwi-upgrade-actions button{
          min-width:0;
          min-height:28px!important;
          line-height:1.2;
          white-space:normal;
        }
        #mwi-credit-optimizer .mwi-token-budget{
          border-color:#4d5279;
          background:linear-gradient(105deg,#292b48,#242640);
          box-shadow:0 5px 16px #0d0e182b;
        }
        #mwi-credit-optimizer .mwi-token-budget-heading strong{
          font-family:ui-rounded,"SF Pro Rounded","PingFang SC",system-ui,sans-serif;
        }
        #mwi-credit-optimizer .mwi-token-budget-percent,#mwi-credit-optimizer .mwi-token-budget-inputs input[type="number"],#mwi-credit-optimizer .mwi-upgrade-cost-summary strong,#mwi-credit-optimizer .mwi-material-required strong,#mwi-credit-optimizer .mwi-material-plan-need strong{
          font-family:inherit;
          font-style:normal;
          font-variant-numeric:tabular-nums;
          font-feature-settings:"tnum" 1;
        }
        #mwi-credit-optimizer .mwi-upgrade-cost-summary{
          border-color:#3c857a;
          background:linear-gradient(105deg,#1f3e3b,#203836);
        }
        #mwi-credit-optimizer .mwi-material-row{
          background:linear-gradient(105deg,#292b48,#242640);
        }
        #mwi-credit-optimizer .mwi-shrine-guide-route{
          display:grid;
          grid-template-columns:auto minmax(0,1fr);
          align-items:center;
          gap:9px;
          margin:0 0 7px;
          padding:7px 9px;
          border:1px solid #4b4f75;
          border-radius:8px;
          background:linear-gradient(105deg,#282a46,#22243b);
        }
        #mwi-credit-optimizer .mwi-shrine-guide-toggle{
          display:flex;
          align-items:center;
          gap:6px;
          min-height:29px!important;
          padding:4px 9px!important;
          border:1px solid #65698f!important;
          background:#353752!important;
          color:#e3e5f7!important;
          white-space:nowrap;
        }
        #mwi-credit-optimizer .mwi-shrine-guide-route[data-active="true"] .mwi-shrine-guide-toggle{
          border-color:#63e6c8!important;
          background:#245149!important;
          color:#eafff9!important;
        }
        #mwi-credit-optimizer .mwi-shrine-guide-beacon{
          width:8px;
          height:8px;
          border:1px solid #a9acc9;
          border-radius:50%;
          background:#5c5f7e;
          box-shadow:0 0 0 3px #5c5f7e24;
        }
        #mwi-credit-optimizer .mwi-shrine-guide-route[data-active="true"] .mwi-shrine-guide-beacon{
          border-color:#c9fff2;
          background:#63e6c8;
          box-shadow:0 0 0 3px #63e6c82e,0 0 12px #63e6c866;
        }
        #mwi-credit-optimizer .mwi-shrine-guide-copy{display:grid;gap:2px;min-width:0}
        #mwi-credit-optimizer .mwi-shrine-guide-copy strong{overflow:hidden;color:#f2f4ff;font-size:11px;text-overflow:ellipsis;white-space:nowrap}
        #mwi-credit-optimizer .mwi-shrine-guide-copy small{min-width:0;color:#b9bdd9;font-size:10px;line-height:1.35;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-shrine-guide-route[data-status="set_quantity"]{border-color:#d7a64d;background:linear-gradient(105deg,#3d3425,#292a46)}
        #mwi-credit-optimizer .mwi-shrine-guide-route[data-status="complete"]{border-color:#4da496;background:linear-gradient(105deg,#203e3a,#252742)}
        @container (max-width:400px){
          #mwi-credit-optimizer .mwi-upgrade-preset{
            grid-template-columns:minmax(0,1fr);
            gap:6px;
          }
          #mwi-credit-optimizer .mwi-upgrade-preset-copy strong{display:none}
          #mwi-credit-optimizer .mwi-upgrade-preset-buttons{
            display:grid;
            grid-template-columns:repeat(2,minmax(0,1fr));
          }
          #mwi-credit-optimizer .mwi-upgrade-plan-columns{display:none}
          #mwi-credit-optimizer .mwi-shrine-guide-route{grid-template-columns:minmax(0,1fr)}
          #mwi-credit-optimizer .mwi-shrine-guide-toggle{justify-content:center;width:100%}
        }
        @container (max-width:350px){
          #mwi-credit-optimizer .mwi-upgrade-plan{
            grid-template-columns:minmax(0,1fr) 12px minmax(0,1fr) 30px;
            align-items:end;
            padding-block:6px;
          }
          #mwi-credit-optimizer .mwi-upgrade-field-label{
            display:block;
            min-width:0;
            overflow:hidden;
            color:#b7bad6;
            font-size:9px;
            line-height:1.1;
            text-overflow:ellipsis;
            white-space:nowrap;
          }
          #mwi-credit-optimizer .mwi-upgrade-plan label.mwi-upgrade-plan-shrine{grid-column:1/4;grid-row:1}
          #mwi-credit-optimizer .mwi-upgrade-plan label.mwi-upgrade-plan-start{grid-column:1;grid-row:2}
          #mwi-credit-optimizer .mwi-upgrade-level-arrow{display:block;grid-column:2;grid-row:2}
          #mwi-credit-optimizer .mwi-upgrade-plan label.mwi-upgrade-plan-target{grid-column:3;grid-row:2}
          #mwi-credit-optimizer .mwi-remove-plan{grid-column:4;grid-row:1}
          #mwi-credit-optimizer .mwi-upgrade-actions{
            align-items:flex-start;
            flex-direction:column;
            gap:6px;
          }
          #mwi-credit-optimizer .mwi-upgrade-actions>span{width:100%;display:grid;grid-template-columns:1fr auto}
          #mwi-credit-optimizer .mwi-upgrade-actions button{width:100%}
        }
        @media (prefers-reduced-motion:reduce){
          #mwi-credit-optimizer .mwi-upgrade-plan,#mwi-credit-optimizer .mwi-remove-plan{transition:none}
        }
        #mwi-credit-optimizer :is(.mwi-view-tab,.mwi-settings-trigger){border-bottom:2px solid transparent!important;white-space:nowrap;font-size:13px;line-height:1.4;transition:color .15s ease,background-color .15s ease}
        #mwi-credit-optimizer .mwi-view-tab-active{border-bottom-color:#77e1cb!important}
        #mwi-credit-optimizer :is(.mwi-view-tab,.mwi-settings-trigger):hover{color:#fff!important;background:#ffffff08!important}
        #mwi-credit-optimizer .mwi-view-tabs-shell button:focus-visible{outline:2px solid #77e1cb!important;outline-offset:-3px}
        #mwi-credit-optimizer .mwi-view-tabs-shell .mwi-settings-trigger{flex:0 0 auto;width:auto;height:auto;align-self:stretch;white-space:nowrap}
        #mwi-credit-optimizer .mwi-settings-trigger[aria-expanded="true"]{border-bottom-color:#77e1cb!important;color:#a3f0df!important}

        @media (prefers-reduced-motion:reduce){#mwi-credit-optimizer :is(.mwi-view-tab,.mwi-settings-trigger){transition:none}}
        @container (max-width:480px){
          #mwi-credit-optimizer .mwi-view-tabs-shell{padding-top:4px}
          #mwi-credit-optimizer :is(.mwi-view-tab,.mwi-settings-trigger){
            padding:8px 4px!important;
            font-size:12px;
          }

        }

        /* Construction workspace. Scoped tokens and one responsive rule set. */
        #mwi-credit-optimizer [data-role="construction-view"]{--build-surface:#24273b;--build-field:#191c2e;--build-line:#41465f;--build-text:#edf0fa;--build-muted:#b7bfd4;--build-accent:#91dfcb;--build-warning:#e9c487;--build-danger:#ffa7b5;color:var(--build-text);font:14px/1.45 system-ui,-apple-system,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
        #mwi-credit-optimizer [data-role="construction-view"] :is(button,input,select,summary){font-family:inherit;box-sizing:border-box}
        #mwi-credit-optimizer [data-role="construction-view"] :is(input,select){color-scheme:dark;background:var(--build-field);border:1px solid #626b86;color:var(--build-text);font-size:14px;border-radius:5px;caret-color:var(--build-accent)}
        #mwi-credit-optimizer [data-role="construction-view"] input::placeholder{color:var(--build-muted);opacity:1}
        #mwi-credit-optimizer [data-role="construction-view"] :is(button,summary,input,select):focus-visible{outline:2px solid var(--build-accent);outline-offset:2px}
        #mwi-credit-optimizer [data-role="construction-view"] button:disabled{opacity:.45;cursor:default}
        #mwi-credit-optimizer [data-role="construction-view"] ::selection{background:#34685e;color:#fff}
        #mwi-credit-optimizer [data-role="construction-view"] [hidden]{display:none!important}
        #mwi-credit-optimizer .mwi-construction-icon{display:block;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
        #mwi-credit-optimizer .mwi-construction-status{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin:8px 0;padding:8px 10px;background:#293849;color:#d7e9f1;border-radius:5px;font-size:12px}
        #mwi-credit-optimizer .mwi-construction-status>span{min-width:0}
        #mwi-credit-optimizer .mwi-construction-status button{min-height:32px;padding:4px 8px}
        #mwi-credit-optimizer .mwi-guild-point-planning{padding:12px 0 16px;margin-bottom:12px;border-bottom:1px solid var(--build-line)}
        #mwi-credit-optimizer .mwi-construction-planning-heading{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:4px 12px;margin-bottom:12px}
        #mwi-credit-optimizer .mwi-construction-planning-heading h4{margin:0;color:var(--build-text);font-size:16px;font-weight:650}
        #mwi-credit-optimizer .mwi-construction-planning-heading>span{display:flex;align-items:baseline;gap:8px;color:var(--build-muted)}
        #mwi-credit-optimizer .mwi-construction-planning-heading small{font-size:12px}
        #mwi-credit-optimizer .mwi-construction-planning-heading strong{font-size:20px;color:var(--build-text)}
        #mwi-credit-optimizer .mwi-construction-planning-body{display:grid;gap:12px}
        #mwi-credit-optimizer .mwi-guild-point-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:8px 12px;min-width:0}
        #mwi-credit-optimizer .mwi-guild-point-controls>label,#mwi-credit-optimizer .mwi-construction-budget-input{display:grid;align-content:start;gap:4px;min-width:0;color:var(--build-text);font-size:14px}
        #mwi-credit-optimizer .mwi-construction-budget-input label{display:grid;gap:4px;font-size:14px;font-weight:400}
        #mwi-credit-optimizer .mwi-construction-budget-input input{width:100%;min-width:0;height:36px;padding:4px 8px;font-variant-numeric:tabular-nums}
        #mwi-credit-optimizer .mwi-construction-budget-input>small,#mwi-credit-optimizer .mwi-guild-point-controls label small{color:var(--build-muted);font-size:12px;line-height:1.4;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-guild-point-week-stepper{width:100%;min-width:0;height:36px}
        #mwi-credit-optimizer .mwi-guild-point-week-stepper input{flex:1;width:0;min-width:0;height:36px;padding:4px 8px;text-align:left}
        #mwi-credit-optimizer .mwi-guild-point-planning-options{min-width:0;padding:8px 0;color:var(--build-muted);font-size:12px}
        #mwi-credit-optimizer .mwi-construction-planning-help{padding:8px 0 0;border-top:1px solid var(--build-line)}
        #mwi-credit-optimizer .mwi-construction-planning-help p{margin:0 0 4px;font-size:12px;color:var(--build-muted)}
        #mwi-credit-optimizer .mwi-guild-point-planning-options>label{display:grid;grid-template-columns:minmax(0,1fr) 96px;align-items:center;gap:6px;padding:8px 0}
        #mwi-credit-optimizer .mwi-guild-point-start-options>label{grid-template-columns:minmax(0,1fr) auto;font-size:14px}
        #mwi-credit-optimizer .mwi-guild-point-start-input{display:flex;align-items:center;gap:6px}
        #mwi-credit-optimizer .mwi-guild-point-start-input .mwi-guild-point-week-stepper{width:96px}
        #mwi-credit-optimizer .mwi-guild-point-start-error{color:var(--build-danger);margin:4px 0;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-guild-point-planning-options label small{grid-column:1/-1;color:var(--build-muted);font-size:12px;line-height:1.4;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-guild-point-controls output{grid-column:1/-1;grid-row:2;min-width:0;color:var(--build-accent);font-size:14px;line-height:1.5;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-guild-point-controls output[data-state="warning"]{color:var(--build-warning)}
        #mwi-credit-optimizer .mwi-construction-outcome{min-width:0}
        #mwi-credit-optimizer .mwi-construction-budget{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 12px;padding:12px;background:var(--build-surface);border-radius:6px}
        #mwi-credit-optimizer .mwi-construction-metric{display:grid;align-content:start;gap:4px;min-width:0}
        #mwi-credit-optimizer .mwi-construction-metric small{color:var(--build-muted);font-size:12px;line-height:1.4;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-construction-metric strong{font-size:20px;line-height:1.3;font-weight:650;overflow-wrap:anywhere;color:var(--build-text)}
        #mwi-credit-optimizer .mwi-construction-metric[data-state="danger"] strong{color:var(--build-danger)}
        #mwi-credit-optimizer .mwi-construction-budget-summary{grid-column:1/-1;min-width:0;color:var(--build-muted);font-size:14px;line-height:1.45;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-construction-budget-summary:empty{display:none}
        #mwi-credit-optimizer .mwi-construction-budget[data-over-budget="true"] .mwi-construction-budget-summary{color:var(--build-warning)}
        #mwi-credit-optimizer .mwi-guild-point-eta{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 8px;margin-top:8px}
        #mwi-credit-optimizer .mwi-guild-point-eta small{color:var(--build-muted);font-size:12px}
        #mwi-credit-optimizer .mwi-guild-point-eta strong{color:var(--build-warning);font-size:14px;font-weight:600}
        #mwi-credit-optimizer .mwi-guild-point-eta span{flex:1 1 180px;min-width:0;color:var(--build-muted);font-size:12px;line-height:1.45}
        #mwi-credit-optimizer .mwi-guild-point-eta[data-status="covered"] strong{color:var(--build-accent)}
        #mwi-credit-optimizer .mwi-construction-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
        #mwi-credit-optimizer .mwi-construction-queue-pane,#mwi-credit-optimizer .mwi-building-picker{min-width:0;container-type:inline-size}
        #mwi-credit-optimizer .mwi-construction-queue-heading{display:flex;align-items:start;justify-content:space-between;flex-wrap:wrap;gap:6px 12px;padding:0 0 10px;border-bottom:1px solid var(--build-line)}
        #mwi-credit-optimizer .mwi-construction-queue-heading>span:first-child{display:grid;gap:3px;min-width:0}
        #mwi-credit-optimizer .mwi-construction-queue-heading h4{margin:0;font-size:16px;font-weight:650;color:var(--build-text)}
        #mwi-credit-optimizer .mwi-construction-queue-heading small{color:var(--build-muted);font-size:12px;line-height:1.4}
        #mwi-credit-optimizer .mwi-construction-queue-meta{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;min-width:0}
        #mwi-credit-optimizer .mwi-construction-actions{display:flex;align-items:center;flex-wrap:wrap;gap:4px}
        #mwi-credit-optimizer .mwi-construction-actions button{min-height:30px;padding:4px 8px;background:#34394f;color:var(--build-text);font-size:12px}
        #mwi-credit-optimizer .mwi-construction-actions button:hover{background:#454e68}
        #mwi-credit-optimizer .mwi-construction-more{position:relative}
        #mwi-credit-optimizer .mwi-construction-more summary{display:grid;place-items:center;width:30px;height:30px;list-style:none;border-radius:4px;background:#34394f;color:var(--build-text);cursor:pointer}
        #mwi-credit-optimizer .mwi-construction-more summary::-webkit-details-marker{display:none}
        #mwi-credit-optimizer .mwi-construction-more>div{position:absolute;top:34px;right:0;z-index:12;width:max-content;max-width:240px;padding:4px;border-radius:6px;background:#303448;box-shadow:0 8px 20px #10111ccc}
        #mwi-credit-optimizer .mwi-construction-more .mwi-clear-building-plans{color:var(--build-danger)}
        #mwi-credit-optimizer .mwi-construction-empty{display:grid;gap:4px;padding:20px 0;color:var(--build-text)}
        #mwi-credit-optimizer .mwi-construction-empty strong{font-size:14px}
        #mwi-credit-optimizer .mwi-construction-empty small{font-size:12px;color:var(--build-muted)}
        #mwi-credit-optimizer .mwi-construction-rail{display:grid;gap:0;position:relative;margin:0;padding:0;list-style:none}
        #mwi-credit-optimizer .mwi-construction-group{position:relative;border-bottom:1px solid var(--build-line);background:transparent;transition:background .16s ease-out}
        #mwi-credit-optimizer .mwi-construction-group:hover{background:#25293e}
        #mwi-credit-optimizer .mwi-construction-row{display:grid;grid-template-columns:24px 32px minmax(0,1fr) auto;grid-template-rows:auto auto;align-items:center;gap:6px 8px;padding:10px 0}
        #mwi-credit-optimizer .mwi-construction-drag-handle{grid-column:1;grid-row:1/-1;align-self:stretch;display:grid;place-items:center;min-width:24px;width:24px;min-height:32px;padding:0!important;background:transparent!important;color:var(--build-muted)!important;touch-action:none;cursor:grab}
        #mwi-credit-optimizer .mwi-construction-drag-handle:active{cursor:grabbing}
        #mwi-credit-optimizer .mwi-construction-drag-handle span{width:3px;height:3px;border-radius:50%;background:currentColor;box-shadow:0 -5px currentColor,0 5px currentColor,5px -5px currentColor,5px 0 currentColor,5px 5px currentColor;transform:translateX(-2px)}
        #mwi-credit-optimizer .mwi-construction-building-icon{grid-column:2;grid-row:1;display:grid;place-items:center}
        #mwi-credit-optimizer .mwi-construction-identity{grid-column:3;grid-row:1;display:grid;gap:3px;min-width:0}
        #mwi-credit-optimizer .mwi-construction-identity strong{font-size:14px;font-weight:600;color:var(--build-text);overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-construction-identity small{font-size:12px;color:var(--build-muted);overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-construction-cost{grid-column:4;grid-row:1;display:grid;gap:2px;justify-items:end;min-width:0;text-align:right}
        #mwi-credit-optimizer .mwi-construction-cost small{font-size:12px;color:var(--build-muted)}
        #mwi-credit-optimizer .mwi-construction-cost strong{font-size:16px;font-weight:600;color:var(--build-text)}
        #mwi-credit-optimizer .mwi-construction-cost em{font-size:12px;font-style:normal;color:var(--build-muted);overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-construction-group[data-budget-state="within"] .mwi-construction-cost em{color:var(--build-accent)}
        #mwi-credit-optimizer .mwi-construction-group[data-budget-state="partial"] .mwi-construction-cost em{color:var(--build-warning)}
        #mwi-credit-optimizer .mwi-construction-group[data-budget-state="outside"] .mwi-construction-cost em{color:var(--build-danger)}
        #mwi-credit-optimizer .mwi-construction-row-actions{grid-column:2/-1;grid-row:2;display:flex;align-items:center;flex-wrap:wrap;gap:4px;min-width:0}
        #mwi-credit-optimizer .mwi-construction-target{display:flex;align-items:center;gap:6px;min-width:0;font-size:14px;color:var(--build-muted)}
        #mwi-credit-optimizer .mwi-construction-target select{width:72px;min-width:0;height:32px;padding:3px 6px}
        #mwi-credit-optimizer .mwi-construction-row-actions button{display:grid;place-items:center;min-height:32px;height:32px;padding:3px 6px;background:#34394f;color:var(--build-text);font-size:14px}
        #mwi-credit-optimizer .mwi-construction-row-actions button:hover{background:#454e68}
        #mwi-credit-optimizer .mwi-construction-level-button{min-width:30px}
        #mwi-credit-optimizer .mwi-construction-order-actions{display:flex;gap:4px;margin-left:auto}
        #mwi-credit-optimizer .mwi-construction-order-actions .mwi-icon-button:before{content:none}
        #mwi-credit-optimizer .mwi-construction-order-actions .mwi-icon-button{min-width:28px;width:28px;height:32px;min-height:32px}
        #mwi-credit-optimizer .mwi-construction-expand,#mwi-credit-optimizer .mwi-construction-remove{width:28px;min-width:28px;padding:0!important}
        #mwi-credit-optimizer .mwi-construction-row-actions .mwi-construction-remove{background:transparent;color:var(--build-muted)}
        #mwi-credit-optimizer .mwi-construction-row-actions .mwi-construction-remove:hover{background:#51333f;color:var(--build-danger)}
        #mwi-credit-optimizer .mwi-construction-expand[aria-expanded="true"] svg{transform:rotate(180deg)}
        #mwi-credit-optimizer .mwi-construction-group-steps{display:grid;margin-left:32px;border-top:1px solid var(--build-line)}
        #mwi-credit-optimizer .mwi-construction-step{display:grid;grid-template-columns:24px minmax(0,1fr) auto;align-items:center;gap:8px;min-height:34px;padding:4px 8px;border-bottom:1px solid #353b53}
        #mwi-credit-optimizer .mwi-construction-step-index{font-size:12px;color:var(--build-muted)}
        #mwi-credit-optimizer .mwi-construction-step-copy{min-width:0}
        #mwi-credit-optimizer .mwi-construction-step-copy small{font-size:12px;color:var(--build-muted)}
        #mwi-credit-optimizer .mwi-construction-step-cost{font-size:14px;color:var(--build-text)}
        #mwi-credit-optimizer .mwi-construction-step[data-over-budget="true"] .mwi-construction-step-cost{color:var(--build-danger)}
        #mwi-credit-optimizer .mwi-budget-cutoff{margin:0 0 8px 32px;padding:4px 8px;border-radius:4px;background:#382f36;color:var(--build-warning);font-size:12px;line-height:1.4}
        #mwi-credit-optimizer .mwi-sort-dragging.mwi-construction-group{background:#303b49;box-shadow:0 8px 20px #090a1280;opacity:.95}
        #mwi-credit-optimizer .mwi-building-picker{background:var(--build-surface);border-radius:6px}
        #mwi-credit-optimizer .mwi-building-picker-toggle{display:grid;grid-template-columns:20px minmax(0,1fr) 16px;align-items:center;gap:8px;width:100%;min-height:42px;padding:8px 10px!important;border-radius:6px;background:transparent;color:var(--build-text);text-align:left}
        #mwi-credit-optimizer .mwi-building-picker-toggle:hover{background:#30374c}
        #mwi-credit-optimizer .mwi-building-picker-plus{color:var(--build-accent)}
        #mwi-credit-optimizer .mwi-building-picker-toggle>span:nth-child(2){display:flex;align-items:baseline;flex-wrap:wrap;gap:3px 8px;min-width:0}
        #mwi-credit-optimizer .mwi-building-picker-toggle strong{font-size:14px;font-weight:600;color:var(--build-accent)}
        #mwi-credit-optimizer .mwi-building-level-status{font-size:12px;color:var(--build-warning)}
        #mwi-credit-optimizer .mwi-building-level-status[data-complete="true"]{color:var(--build-muted)}
        #mwi-credit-optimizer .mwi-building-picker-chevron{color:var(--build-muted)}
        #mwi-credit-optimizer .mwi-building-picker[data-open="true"] .mwi-building-picker-chevron{transform:rotate(180deg)}
        #mwi-credit-optimizer .mwi-building-picker-body{min-width:0;border-top:1px solid var(--build-line)}
        #mwi-credit-optimizer .mwi-building-pane-heading{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:10px}
        #mwi-credit-optimizer .mwi-building-pane-heading>span{flex:1 1 140px;min-width:0}
        #mwi-credit-optimizer .mwi-building-pane-heading h4{margin:0 0 3px;font-size:14px;color:var(--build-text)}
        #mwi-credit-optimizer .mwi-building-pane-heading small{font-size:12px;color:var(--build-muted);line-height:1.4}
        #mwi-credit-optimizer .mwi-building-pane-heading input{flex:1 1 120px;min-width:0;width:100%;height:34px;padding:4px 8px}
        #mwi-credit-optimizer .mwi-building-categories{display:flex;flex-wrap:wrap;gap:4px;padding:0 10px 8px;border-bottom:1px solid var(--build-line)}
        #mwi-credit-optimizer .mwi-building-categories button{min-height:32px;padding:4px 8px;background:transparent;color:var(--build-muted);font-size:14px;border-radius:4px}
        #mwi-credit-optimizer .mwi-building-categories button:hover{background:#343b52;color:var(--build-text)}
        #mwi-credit-optimizer .mwi-building-categories button[data-active="true"]{background:#34514e;color:#d5f7ed}
        #mwi-credit-optimizer .mwi-building-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,156px),1fr));gap:2px;padding:6px;max-height:340px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#66708b var(--build-surface)}
        #mwi-credit-optimizer .mwi-building-tile{display:grid;grid-template-columns:30px minmax(0,1fr);align-items:center;gap:8px;min-width:0;min-height:56px;padding:6px!important;border:1px solid transparent;border-radius:4px;background:transparent;color:var(--build-text);text-align:left}
        #mwi-credit-optimizer .mwi-building-tile:hover{border-color:#626b86;background:#313a50}
        #mwi-credit-optimizer .mwi-building-tile[data-planned="true"]{background:#293f41;border-color:#527b73}
        #mwi-credit-optimizer .mwi-building-tile[data-current-trial="true"]{box-shadow:inset 0 0 0 1px #72b8ff}
        #mwi-credit-optimizer .mwi-building-icon{display:block;width:30px;height:30px;flex:0 0 30px}
        #mwi-credit-optimizer .mwi-building-icon svg{display:block;width:100%;height:100%}
        #mwi-credit-optimizer .mwi-building-icon-fallback svg{padding:3px;fill:none;stroke:var(--build-muted);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
        #mwi-credit-optimizer .mwi-building-tile-copy{display:grid;gap:2px;min-width:0}
        #mwi-credit-optimizer .mwi-building-tile-name{font-size:14px;font-weight:500;line-height:1.4;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-building-tile-level,#mwi-credit-optimizer .mwi-building-tile-cost{font-size:12px;font-weight:400;line-height:1.4;color:var(--build-muted);overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-building-tile-cost[data-numeric-cost="true"]{white-space:nowrap;overflow-wrap:normal}
        #mwi-credit-optimizer .mwi-building-tile[data-planned="true"] .mwi-building-tile-level{color:var(--build-accent)}
        #mwi-credit-optimizer .mwi-guild-point-forecast{min-width:0;text-align:left;margin-top:20px;padding-top:14px;border-top:1px solid var(--build-line)}
        #mwi-credit-optimizer .mwi-guild-point-forecast-heading{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:4px 12px}
        #mwi-credit-optimizer .mwi-guild-point-forecast-heading>span:first-child{display:grid;gap:3px;min-width:0}
        #mwi-credit-optimizer .mwi-guild-point-forecast-heading h4{margin:0;font-size:16px;font-weight:650;color:var(--build-text)}
        #mwi-credit-optimizer .mwi-guild-point-forecast-heading small{font-size:12px;color:var(--build-muted);line-height:1.4}
        #mwi-credit-optimizer .mwi-guild-point-autosaved{font-size:12px;color:var(--build-accent)}
        #mwi-credit-optimizer .mwi-guild-point-autosaved[data-source="cache"]{color:var(--build-warning)}
        #mwi-credit-optimizer .mwi-guild-point-forecast-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;padding:12px 0;text-align:left}
        #mwi-credit-optimizer .mwi-guild-point-forecast-grid>div{min-width:0}
        #mwi-credit-optimizer .mwi-guild-point-balance{padding:4px 12px;background:var(--build-surface);border-radius:6px}
        #mwi-credit-optimizer .mwi-guild-point-metric{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto);align-items:baseline;gap:4px 12px;min-width:0;padding:8px 0}
        #mwi-credit-optimizer .mwi-guild-point-forecast-grid small{min-width:0;color:var(--build-muted);font-size:12px;line-height:1.5;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-guild-point-forecast-grid strong{min-width:0;font-size:20px;line-height:1.3;font-weight:600;color:var(--build-text);text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-guild-point-metric>small~small{grid-column:1/-1}
        #mwi-credit-optimizer .mwi-guild-point-forecast-grid [data-role="current-week-projected-available-metric"]{margin-top:4px;padding-top:12px;border-top:1px solid var(--build-line)}
        #mwi-credit-optimizer .mwi-guild-point-forecast-grid [data-role="current-week-projected-available-metric"] strong{color:var(--build-accent)}
        #mwi-credit-optimizer .mwi-guild-point-weekly{padding:0 12px}
        #mwi-credit-optimizer .mwi-guild-point-weekly strong{font-size:18px}
        #mwi-credit-optimizer .mwi-guild-point-growth{margin:4px 0 0;padding:8px 0 0;border-top:1px solid var(--build-line);color:var(--build-muted);font-size:12px;line-height:1.5;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-guild-point-growth span{font-weight:600;white-space:nowrap}
        #mwi-credit-optimizer .mwi-guild-point-growth [data-trend="up"]{color:var(--build-accent)}
        #mwi-credit-optimizer .mwi-guild-point-growth [data-trend="down"]{color:var(--build-danger)}
        #mwi-credit-optimizer .mwi-guild-point-outlook{display:grid;grid-template-columns:minmax(0,1fr);gap:0 24px;padding:4px 12px 0;border-top:1px solid var(--build-line)}
        #mwi-credit-optimizer .mwi-guild-point-outlook strong{font-size:18px}
        @container (min-width:560px){
          #mwi-credit-optimizer .mwi-guild-point-forecast-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px 24px}
          #mwi-credit-optimizer .mwi-guild-point-weekly{padding-top:4px}
          #mwi-credit-optimizer .mwi-guild-point-outlook{grid-column:1/-1;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
        }
        #mwi-credit-optimizer .mwi-guild-point-forecast-footer{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px 12px;padding:0 0 10px}
        #mwi-credit-optimizer .mwi-guild-point-forecast-status{flex:1 1 220px;min-width:0;margin:0;color:var(--build-muted);font-size:12px;line-height:1.5}
        #mwi-credit-optimizer .mwi-guild-point-history-actions{display:flex;flex:0 1 auto;flex-wrap:wrap;gap:6px;min-width:0;max-width:100%}
        #mwi-credit-optimizer .mwi-guild-point-history-actions button{min-height:30px;padding:4px 8px;background:#34394f;color:var(--build-text);font-size:12px}
        #mwi-credit-optimizer .mwi-guild-point-history{min-width:0;margin-top:8px;border:0;border-radius:0;background:transparent;font-size:14px;line-height:1.45}
        #mwi-credit-optimizer .mwi-guild-point-history>summary{box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;width:100%;padding:12px 14px;border:1px solid var(--build-line);border-radius:5px;background:#34394f;color:var(--build-text);font-size:14px;font-weight:600;text-align:left;list-style:none;cursor:pointer}
        #mwi-credit-optimizer .mwi-guild-point-history>summary::-webkit-details-marker{display:none}
        #mwi-credit-optimizer .mwi-guild-point-history>summary:hover{background:#454e68}
        #mwi-credit-optimizer .mwi-guild-point-history>summary:focus-visible{outline:2px solid var(--build-accent);outline-offset:2px}
        #mwi-credit-optimizer .mwi-guild-point-history>summary .mwi-construction-icon{flex:0 0 16px}
        #mwi-credit-optimizer .mwi-guild-point-history[open]>summary .mwi-construction-icon{transform:rotate(180deg)}
        #mwi-credit-optimizer .mwi-guild-point-history :is(th,td){padding:8px 10px;border-bottom-color:var(--build-line);white-space:normal;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-guild-point-history thead th{background:#30364b;color:#cbd4e9}
        #mwi-credit-optimizer .mwi-guild-point-history tbody :is(th,td){background:transparent}
        #mwi-credit-optimizer .mwi-guild-point-history tbody tr:hover :is(th,td){background:#30394d}
        #mwi-credit-optimizer .mwi-guild-point-history td small{font-size:12px;color:var(--build-muted)}
        #mwi-credit-optimizer .mwi-guild-point-history td:last-child{white-space:normal;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-guild-point-tracked-value{flex-wrap:wrap}
        #mwi-credit-optimizer .mwi-guild-point-manual-footer{flex-wrap:wrap;padding:10px 0}
        #mwi-credit-optimizer .mwi-guild-point-manual-hint{font-size:12px;color:var(--build-muted)}
        @container (min-width:720px){
          #mwi-credit-optimizer .mwi-construction-planning-body{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px}
          #mwi-credit-optimizer .mwi-construction-layout[data-picker-open="true"]{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr)}
        }
        @container (max-width:370px){
          #mwi-credit-optimizer .mwi-construction-row{grid-template-columns:20px 28px minmax(0,1fr);gap:6px;padding-block:10px}
          #mwi-credit-optimizer .mwi-construction-drag-handle{grid-row:1/4;min-width:20px;width:20px}
          #mwi-credit-optimizer .mwi-construction-cost{grid-column:2/-1;grid-row:2;display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 8px;text-align:left}
          #mwi-credit-optimizer .mwi-construction-row-actions{grid-row:3}
          #mwi-credit-optimizer .mwi-construction-order-actions{margin-left:0}
          #mwi-credit-optimizer .mwi-construction-target select{width:66px}
          #mwi-credit-optimizer .mwi-construction-metric strong,#mwi-credit-optimizer .mwi-guild-point-forecast-grid strong{font-size:18px}
        }
        @media (prefers-reduced-motion:reduce){#mwi-credit-optimizer .mwi-construction-group{transition:none}}

        /* Credit icons navigate independently of section disclosure controls. */
        #mwi-credit-optimizer .mwi-credit-icon-link{display:inline-flex;align-items:center;justify-content:center;flex:0 0 24px;width:24px;min-width:24px;height:24px;min-height:24px!important;padding:0!important;border:1px solid transparent;border-radius:4px;background:transparent;color:inherit;vertical-align:middle;cursor:pointer}
        #mwi-credit-optimizer .mwi-credit-icon-link .mwi-item-icon{display:block;width:100%;height:100%}
        #mwi-credit-optimizer .mwi-material-credit>.mwi-credit-icon-link{flex-basis:40px;width:40px;min-width:40px;height:40px;min-height:40px!important}
        #mwi-credit-optimizer .mwi-material-credit>.mwi-credit-icon-link .mwi-item-icon{flex-basis:38px;width:38px;height:38px}
        #mwi-credit-optimizer .mwi-credit-icon-link:hover{background:#34514e;border-color:#91dfcb}
        #mwi-credit-optimizer .mwi-credit-icon-link:focus-visible{outline:2px solid #91dfcb;outline-offset:2px}
        #mwi-credit-optimizer .mwi-shrine-materials .mwi-credit-icon-link{flex-basis:20px;width:20px;min-width:20px;height:20px;min-height:20px!important}
        #mwi-credit-optimizer .mwi-credit-heading-row{display:flex;align-items:center;gap:0;padding-left:9px}
        #mwi-credit-optimizer .mwi-credit-heading-row .mwi-credit-heading{min-width:0;flex:1}

        /* Compact shrine workspace: level editing stays visible when details collapse. */
        #mwi-credit-optimizer .mwi-upgrade-planner{background:#24273b;border:1px solid #41465f;border-radius:6px;box-shadow:none;text-align:left}
        #mwi-credit-optimizer .mwi-upgrade-planner .mwi-upgrade-plan-list{gap:0}
        #mwi-credit-optimizer .mwi-upgrade-planner .mwi-upgrade-plan{display:block;min-width:0;padding:12px;border:0;border-top:1px solid #41465f;border-radius:0;background:transparent;box-shadow:none;font:14px/1.45 system-ui,-apple-system,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;color:#edf0fa}
        #mwi-credit-optimizer .mwi-upgrade-planner .mwi-upgrade-plan:hover,#mwi-credit-optimizer .mwi-upgrade-planner .mwi-upgrade-plan:focus-within{background:transparent}
        #mwi-credit-optimizer .mwi-shrine-plan-header{display:grid;grid-template-columns:32px minmax(140px,1fr) minmax(180px,240px) auto 32px;gap:8px;align-items:end}
        #mwi-credit-optimizer .mwi-shrine-plan-header .mwi-building-icon{display:block;width:32px;height:32px}
        #mwi-credit-optimizer .mwi-shrine-plan-header .mwi-shrine-plan-icon{align-self:center}
        #mwi-credit-optimizer .mwi-upgrade-planner .mwi-upgrade-plan :is(.mwi-upgrade-plan-shrine,.mwi-upgrade-plan-start,.mwi-upgrade-plan-target){display:grid;gap:4px;min-width:0;grid-column:auto;grid-row:auto;text-align:left;justify-items:stretch;font-weight:400}
        #mwi-credit-optimizer .mwi-upgrade-planner .mwi-upgrade-field-label{display:block;overflow:visible;text-overflow:clip;white-space:normal;color:#b7bfd4;font-size:12px;line-height:1.4}
        #mwi-credit-optimizer .mwi-upgrade-planner .mwi-upgrade-plan select{width:100%!important;min-height:36px;padding:5px 8px;border:1px solid #626b86;border-radius:5px;background:#191c2e;color:#edf0fa;font:14px/1.4 system-ui,sans-serif}
        #mwi-credit-optimizer .mwi-upgrade-planner .mwi-remove-plan{grid-column:auto;grid-row:auto;display:grid;place-items:center;align-self:end;min-width:32px;width:32px;height:36px;min-height:36px;padding:4px!important;border:0;background:transparent!important;color:#b7bfd4!important;box-shadow:none}
        #mwi-credit-optimizer .mwi-upgrade-planner .mwi-remove-plan:hover{background:#503445!important;color:#ffa7b5!important}
        #mwi-credit-optimizer .mwi-shrine-level-status{margin:0;color:#b7bfd4;font-size:12px;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-shrine-level-controls{display:grid;grid-template-columns:minmax(0,1fr) 16px minmax(0,1fr);gap:8px;align-items:end}
        #mwi-credit-optimizer .mwi-shrine-level-controls .mwi-upgrade-level-arrow{grid-column:auto;grid-row:auto;display:block;align-self:end;line-height:36px;color:#b7bfd4;font-size:14px}
        #mwi-credit-optimizer .mwi-shrine-target-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
        #mwi-credit-optimizer .mwi-shrine-target-actions button{min-height:36px;padding:5px 8px;font-size:12px;border:1px solid #41465f;border-radius:4px;background:#34394f;color:#edf0fa}
        #mwi-credit-optimizer .mwi-shrine-target-actions button:hover{background:#454e68}
        #mwi-credit-optimizer .mwi-shrine-target-actions button:disabled{opacity:.45;cursor:default}
        #mwi-credit-optimizer .mwi-shrine-warning{margin:8px 0;color:#e9c487;font-size:12px;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-shrine-plan-effects,#mwi-credit-optimizer .mwi-shrine-plan-cost{margin-top:12px}
        #mwi-credit-optimizer .mwi-upgrade-plan h4{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;margin:0 0 6px;color:#b7bfd4;font-size:12px;font-weight:600;text-align:left}
        #mwi-credit-optimizer .mwi-upgrade-plan h4 small{color:#b7bfd4;font-size:12px;font-weight:400}
        #mwi-credit-optimizer .mwi-shrine-effect-comparison{margin:0}
        #mwi-credit-optimizer .mwi-shrine-effect-comparison>div{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 12px;padding:4px 0}
        #mwi-credit-optimizer .mwi-shrine-effect-comparison dt{color:#edf0fa}
        #mwi-credit-optimizer .mwi-shrine-effect-comparison dd{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0;color:#b7bfd4}
        #mwi-credit-optimizer .mwi-shrine-effect-comparison dd strong{color:#91dfcb;font-weight:600}
        #mwi-credit-optimizer .mwi-shrine-effect-comparison dd small{color:#91dfcb;font-size:12px}
        #mwi-credit-optimizer .mwi-shrine-materials{display:flex;flex-wrap:wrap;gap:6px 16px;list-style:none;margin:0;padding:0}
        #mwi-credit-optimizer .mwi-shrine-materials li{display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px;min-width:0;color:#edf0fa;font-size:12px;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-shrine-materials .mwi-item-icon{width:20px;height:20px;flex:0 0 20px}
        #mwi-credit-optimizer .mwi-shrine-materials strong{font-size:14px;font-weight:600}
        #mwi-credit-optimizer .mwi-shrine-steps{margin-top:12px;border-top:1px solid #41465f;font-size:12px;color:#b7bfd4}
        #mwi-credit-optimizer .mwi-shrine-steps summary{padding:8px 0;cursor:pointer;color:#91dfcb;min-height:32px;width:fit-content}
        #mwi-credit-optimizer .mwi-shrine-steps summary:focus-visible{outline:2px solid #91dfcb;outline-offset:2px}
        #mwi-credit-optimizer .mwi-shrine-muted{margin:0 0 6px;color:#b7bfd4;font-size:12px;line-height:1.5}
        #mwi-credit-optimizer .mwi-shrine-steps ol{list-style:none;padding:0;margin:0}
        #mwi-credit-optimizer .mwi-shrine-steps ol>li{padding:10px 0;border-bottom:1px solid #41465f}
        #mwi-credit-optimizer .mwi-shrine-steps ol>li:last-child{border-bottom:0;padding-bottom:0}
        #mwi-credit-optimizer .mwi-shrine-step-heading{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 16px;margin-bottom:6px}
        #mwi-credit-optimizer .mwi-shrine-step-heading strong{color:#edf0fa;font-weight:600}
        #mwi-credit-optimizer .mwi-shrine-step-heading span{color:#91dfcb}
        #mwi-credit-optimizer .mwi-shrine-plan-overview{display:flex;flex-wrap:wrap;gap:4px 12px;margin:8px 0 0 40px}
        #mwi-credit-optimizer .mwi-shrine-plan-overview .mwi-shrine-warning{margin:0}
        @container (max-width:650px){
          #mwi-credit-optimizer .mwi-shrine-plan-header{grid-template-columns:32px minmax(0,1fr) 50px 32px}
          #mwi-credit-optimizer .mwi-shrine-plan-header .mwi-shrine-plan-icon{grid-column:1;grid-row:1}
          #mwi-credit-optimizer .mwi-upgrade-planner .mwi-shrine-plan-header .mwi-upgrade-plan-shrine{grid-column:2/4;grid-row:1}
          #mwi-credit-optimizer .mwi-shrine-plan-header .mwi-shrine-level-controls{grid-column:1/3;grid-row:2;gap:6px}
          #mwi-credit-optimizer .mwi-shrine-plan-header .mwi-shrine-collapse-bar{grid-column:3/5;grid-row:2;justify-self:end}
          #mwi-credit-optimizer .mwi-upgrade-planner .mwi-shrine-plan-header .mwi-remove-plan{grid-column:4;grid-row:1}
        }
        @container (max-width:400px){
          #mwi-credit-optimizer .mwi-shrine-plan-header{grid-template-columns:32px minmax(0,1fr) 32px 32px}
          #mwi-credit-optimizer .mwi-shrine-collapse-bar button{padding-inline:0}
          #mwi-credit-optimizer .mwi-upgrade-plan .mwi-shrine-level-controls .mwi-shrine-picker-trigger{gap:4px;padding-inline:6px}
          #mwi-credit-optimizer .mwi-shrine-level-controls .mwi-shrine-picker-trigger>svg{flex-basis:12px;width:12px}
          #mwi-credit-optimizer .mwi-shrine-level-controls .mwi-shrine-picker-trigger>span{white-space:nowrap}
          #mwi-credit-optimizer .mwi-shrine-plan-overview{margin-left:0}
        }

        #mwi-credit-optimizer .mwi-shrine-collapse-bar{display:flex;align-items:center;gap:8px;white-space:nowrap;color:#b7bfd4;font-size:12px}
        #mwi-credit-optimizer .mwi-shrine-collapse-bar button{display:inline-flex;align-items:center;gap:4px;min-height:36px;padding:4px 6px;border:0;border-radius:4px;background:transparent;color:#91dfcb;font:inherit;cursor:pointer}
        #mwi-credit-optimizer .mwi-shrine-collapse-bar button:hover{background:#34394f}
        #mwi-credit-optimizer .mwi-shrine-collapse-bar button:focus-visible{outline:2px solid #91dfcb;outline-offset:2px}
        #mwi-credit-optimizer .mwi-shrine-collapse-bar button[aria-expanded="true"] svg{transform:rotate(180deg)}
        #mwi-credit-optimizer .mwi-shrine-plan-body[hidden]{display:none!important}

        /* Custom shrine choices stay in the top layer, outside sidebar clipping. */
        #mwi-credit-optimizer .mwi-upgrade-plan select[hidden]{display:none!important}
        #mwi-credit-optimizer .mwi-upgrade-plan .mwi-shrine-picker-trigger{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-width:0;min-height:36px;padding:6px 10px;border:1px solid #626b86;border-radius:5px;background:#191c2e;color:#edf0fa;font:14px/1.4 system-ui,-apple-system,"Microsoft YaHei",sans-serif;text-align:left;cursor:pointer}
        #mwi-credit-optimizer .mwi-shrine-picker-trigger>span{min-width:0;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-shrine-picker-trigger>svg{flex:0 0 16px;color:#b7bfd4;transition:transform .16s ease-out}
        #mwi-credit-optimizer .mwi-upgrade-plan .mwi-shrine-picker-trigger:hover{background:#24273b;border-color:#91dfcb}
        #mwi-credit-optimizer .mwi-upgrade-plan .mwi-shrine-picker-trigger[aria-expanded="true"]{border-color:#91dfcb}
        #mwi-credit-optimizer .mwi-shrine-picker-trigger[aria-expanded="true"]>svg{transform:rotate(180deg)}
        #mwi-credit-optimizer .mwi-shrine-picker-trigger:focus-visible{outline:2px solid #91dfcb;outline-offset:2px}
        .mwi-shrine-picker-popover{position:fixed;inset:auto;margin:0;padding:6px;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;border:0;border-radius:6px;background:#24273b;color:#edf0fa;box-shadow:0 8px 20px #10111ccc;font:14px/1.45 system-ui,-apple-system,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;scrollbar-width:thin;scrollbar-color:#66708b #24273b;z-index:2147483647;text-align:left;color-scheme:dark}
        .mwi-shrine-picker-popover[data-fallback]{display:block}
        .mwi-shrine-picker-popover:focus{outline:2px solid #91dfcb;outline-offset:1px}
        .mwi-shrine-picker-popover::selection{background:#34685e;color:#fff}
        .mwi-shrine-picker-popover .mwi-shrine-picker-group{padding:8px 8px 6px;font-size:12px;color:#b7bfd4;font-weight:600}
        .mwi-shrine-picker-popover [role="group"]+[role="group"]{margin-top:6px;padding-top:4px;border-top:1px solid #41465f}
        .mwi-shrine-picker-popover .mwi-shrine-picker-option{display:flex;align-items:center;gap:10px;padding:9px 8px;min-height:36px;box-sizing:border-box;border-radius:4px;cursor:pointer;scroll-margin:6px}
        .mwi-shrine-picker-popover .mwi-shrine-picker-option[aria-selected="true"]{background:#34514e;color:#d5f7ed}
        .mwi-shrine-picker-popover .mwi-shrine-picker-option[data-active]{outline:1px solid #91dfcb;outline-offset:-1px;background:#34394f}
        .mwi-shrine-picker-popover .mwi-shrine-picker-option[aria-selected="true"][data-active]{background:#34514e}
        .mwi-shrine-picker-popover .mwi-shrine-picker-option[aria-disabled="true"]{opacity:.5;cursor:not-allowed}
        .mwi-shrine-picker-popover .mwi-shrine-picker-copy{flex:1;min-width:0;overflow-wrap:anywhere}
        .mwi-shrine-picker-popover .mwi-shrine-picker-copy>span{display:block;font-weight:600}
        .mwi-shrine-picker-popover .mwi-shrine-picker-copy>small{display:block;margin-top:3px;color:#b7bfd4;font-size:12px;font-weight:400}
        .mwi-shrine-picker-popover [aria-selected="true"] .mwi-shrine-picker-copy>small{color:#d5f7ed}
        .mwi-shrine-picker-popover .mwi-shrine-picker-icon{display:flex;flex:0 0 28px;align-items:center;justify-content:center}
        .mwi-shrine-picker-popover .mwi-shrine-picker-icon :is(svg,img){width:28px;height:28px}
        .mwi-shrine-picker-popover .mwi-shrine-picker-token-cost{flex:0 0 auto;max-width:42%;text-align:right;overflow-wrap:anywhere}
        .mwi-shrine-picker-popover .mwi-shrine-picker-token-cost strong{display:block;font-weight:650}
        .mwi-shrine-picker-popover .mwi-shrine-picker-token-cost small{display:block;color:#b7bfd4;font-size:11px}
        .mwi-shrine-picker-popover [aria-selected="true"] .mwi-shrine-picker-token-cost small{color:#d5f7ed}
        .mwi-shrine-picker-popover .mwi-shrine-picker-check{display:flex;flex:0 0 16px;align-items:center;color:#91dfcb}
        @media(prefers-reduced-motion:reduce){#mwi-credit-optimizer .mwi-shrine-picker-trigger>svg{transition:none}}

          /* Trial workspace inherits the construction page's compact visual system. */
        #mwi-credit-optimizer [data-role="trials-view"]{--trial-surface:#24273b;--trial-field:#191c2e;--trial-line:#41465f;--trial-text:#edf0fa;--trial-muted:#b7bfd4;--trial-accent:#91dfcb;--trial-warning:#e9c487;--trial-danger:#ffa7b5;container-type:inline-size;container-name:mwi-trials;color:var(--trial-text);font:14px/1.45 system-ui,-apple-system,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;scrollbar-color:#66708b var(--trial-surface)}
        #mwi-credit-optimizer [data-role="trials-view"]:fullscreen{box-sizing:border-box;width:100%;height:100%;min-width:0;max-width:none;margin:0;padding:0 16px 16px;border:0;background:var(--trial-surface);overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable}
        #mwi-credit-optimizer .mwi-trial-fullscreen-bar{display:none}
        #mwi-credit-optimizer [data-role="trials-view"]:fullscreen>.mwi-trial-fullscreen-bar{position:sticky;top:0;z-index:30;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;padding:10px 0;border-bottom:1px solid var(--trial-line);background:var(--trial-surface)}
        #mwi-credit-optimizer [data-role="trials-view"]:fullscreen .mwi-trial-toolbar [data-trial-fullscreen]{display:none}
        #mwi-credit-optimizer [data-trial-fullscreen-status]:empty{display:none}
        #mwi-credit-optimizer [data-role="trials-view"] :is(input,select){width:100%;min-width:0;max-width:100%;padding:4px 8px;border:1px solid #626b86;border-radius:5px;background:var(--trial-field);color:var(--trial-text);color-scheme:dark;font:14px system-ui,sans-serif;caret-color:var(--trial-accent)}
        #mwi-credit-optimizer [data-role="trials-view"] input::placeholder{color:var(--trial-muted);opacity:1}
        #mwi-credit-optimizer [data-role="trials-view"] button{min-height:30px;padding:4px 8px;border-radius:4px;background:#34394f;color:var(--trial-text);font-size:12px}
        #mwi-credit-optimizer [data-role="trials-view"] button:hover{background:#454e68}
        #mwi-credit-optimizer [data-role="trials-view"] button:disabled{opacity:.45;cursor:default}
        #mwi-credit-optimizer [data-role="trials-view"] :is(button,input,select,summary,[tabindex]):focus-visible{outline:2px solid var(--trial-accent);outline-offset:2px}
        #mwi-credit-optimizer [data-role="trials-view"] ::selection{background:#34685e;color:#fff}
        #mwi-credit-optimizer .mwi-trial-toolbar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 16px}
        #mwi-credit-optimizer .mwi-trial-heading{flex:1 1 180px;min-width:0}
        #mwi-credit-optimizer .mwi-trial-heading h2{margin:0;font-size:16px;font-weight:650}
        #mwi-credit-optimizer .mwi-trial-toolbar .mwi-trial-controls{margin:0}
        #mwi-credit-optimizer .mwi-trial-heading .mwi-trial-notice{margin:4px 0 0}
        #mwi-credit-optimizer .mwi-trial-notice[data-state="saved"]{color:var(--trial-muted)}
        #mwi-credit-optimizer button[data-role="trial-import-open"],#mwi-credit-optimizer button[data-role="trial-import-confirm"]{background:#34514e;color:#d5f7ed}
        #mwi-credit-optimizer button[data-role="trial-import-open"]:hover,#mwi-credit-optimizer button[data-role="trial-import-confirm"]:hover{background:#41675f}
        #mwi-credit-optimizer .mwi-trial-guide{margin-top:6px;color:var(--trial-muted);font-size:12px}
        #mwi-credit-optimizer .mwi-trial-guide summary{width:fit-content;padding:5px 0;cursor:pointer}
        #mwi-credit-optimizer .mwi-trial-guide p{max-width:75ch}
        #mwi-credit-optimizer .mwi-trial-purpose{margin:12px 0;color:var(--trial-muted);font-size:12px;line-height:1.6;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-purpose p{margin:6px 0}
        #mwi-credit-optimizer .mwi-trial-import-preview{padding:2px 12px 10px;margin-top:10px;border-radius:6px;background:var(--trial-surface)}
        #mwi-credit-optimizer .mwi-trial-import-list strong{grid-column:1/-1;font-weight:500;font-size:14px}
        #mwi-credit-optimizer .mwi-trial-table thead th{background:#30364b;color:#cbd4e9;font-size:12px;font-weight:500;position:sticky;top:0;z-index:1}
        #mwi-credit-optimizer [data-role="trials-view"] .mwi-trial-sort{display:inline-flex;align-items:center;justify-content:flex-end;gap:4px;min-height:24px;padding:0;border:0;border-radius:0;background:transparent;color:inherit;font:inherit;white-space:nowrap;cursor:pointer}
        #mwi-credit-optimizer [data-role="trials-view"] .mwi-trial-sort:hover{background:transparent;color:var(--trial-accent)}
        #mwi-credit-optimizer .mwi-trial-sort svg{flex:0 0 12px}
        #mwi-credit-optimizer .mwi-trial-table th:is([aria-sort="ascending"],[aria-sort="descending"]){color:var(--trial-accent)}
        #mwi-credit-optimizer .mwi-trial-table tbody tr:hover{background:#2d3349}
        #mwi-credit-optimizer .mwi-trial-table tbody tr:is(.mwi-trial-member-highlight,.mwi-trial-player-selected){background:#34514e;color:#d5f7ed}
        #mwi-credit-optimizer [data-role="trials-view"] .mwi-trial-profile-link{min-height:0;max-width:100%;padding:0;border:0;border-radius:0;background:transparent;color:inherit;font:inherit;text-align:inherit;white-space:normal;overflow-wrap:anywhere;cursor:pointer}
        #mwi-credit-optimizer [data-role="trials-view"] .mwi-trial-profile-link:hover{background:transparent;color:inherit;text-decoration:underline;text-underline-offset:3px}

        #mwi-credit-optimizer [data-role="trials-view"] .mwi-trial-heading-link[data-trial-ranking-player]{color:var(--trial-text)}
        #mwi-credit-optimizer .mwi-trial-member-name{display:inline-flex;align-items:center;gap:2px;max-width:100%;vertical-align:middle;color:var(--trial-text);font:inherit;white-space:normal}
        #mwi-credit-optimizer [data-mwi-trial-low-work="true"] .mwi-trial-member-name{color:inherit}
        #mwi-credit-optimizer .mwi-trial-name-text{min-width:0;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-name-icon{width:1.125em;height:1.125em;flex:0 0 1.125em}
        #mwi-credit-optimizer [data-trial-simple-names][aria-pressed="true"]{background:#34514e;color:#d5f7ed;border-color:var(--trial-accent)}

        #mwi-credit-optimizer .mwi-trial-import{margin:0 0 8px;padding:0 0 6px;border-bottom:1px solid var(--trial-line);min-width:0}
        #mwi-credit-optimizer .mwi-trial-import [data-role="trial-import-status"]{color:var(--trial-warning);font-size:12px;line-height:1.5;overflow-wrap:anywhere;margin:8px 0 0}
        #mwi-credit-optimizer .mwi-trial-import [data-role="trial-import-status"]:empty{display:none}
        #mwi-credit-optimizer .mwi-trial-import-preview h3{margin:12px 0 6px;font-size:14px}
        #mwi-credit-optimizer .mwi-trial-import-list{list-style:none;padding:0;margin:8px 0;max-height:320px;overflow-y:auto;scrollbar-width:thin}
        #mwi-credit-optimizer .mwi-trial-import-list li{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 12px;padding:8px 0;border-bottom:1px solid var(--trial-line);overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-import-list span{color:var(--trial-muted);font-size:12px;line-height:1.4}
        #mwi-credit-optimizer .mwi-trial-help,#mwi-credit-optimizer .mwi-trial-meta{margin:2px 0;color:var(--trial-muted);font-size:12px;line-height:1.5;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-notice{margin:6px 0;color:var(--trial-warning);font-size:12px;line-height:1.5;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-controls{display:flex;flex-wrap:wrap;align-items:end;gap:6px 8px;margin:8px 0}
        #mwi-credit-optimizer .mwi-trial-controls label{display:grid;gap:4px;flex:1 1 240px;min-width:0;font-size:12px;color:var(--trial-muted)}
        #mwi-credit-optimizer .mwi-trial-controls select{width:100%;min-width:0;max-width:100%;height:34px}
        #mwi-credit-optimizer .mwi-trial-table-scroll{position:relative;max-width:100%;overflow:visible}
        #mwi-credit-optimizer .mwi-trial-table{width:max-content;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:14px;line-height:1.35}
        #mwi-credit-optimizer .mwi-trial-table caption{text-align:left;padding:8px 0;color:var(--trial-muted);font-size:12px}
        #mwi-credit-optimizer .mwi-trial-table th,#mwi-credit-optimizer .mwi-trial-table td{padding:3px 4px;text-align:right;border-bottom:1px solid var(--trial-line);white-space:nowrap}
        #mwi-credit-optimizer .mwi-trial-table th:has([data-trial-sort="member"]),#mwi-credit-optimizer .mwi-trial-table th[scope="row"]{text-align:left;white-space:nowrap;min-width:0}
        #mwi-credit-optimizer .mwi-trial-table tbody tr:has([data-mwi-trial-low-work="true"]),[class*="GuildPanel_signupModal__"] [class*="GuildPanel_memberRow__"]:has([data-mwi-trial-low-work="true"]){background:#522d3d}
        #mwi-credit-optimizer .mwi-trial-table tbody tr:has([data-mwi-trial-low-work="true"]):is(:hover,.mwi-trial-member-highlight,.mwi-trial-player-selected){background:#63384b;outline:1px solid var(--trial-accent);outline-offset:-1px}
        #mwi-credit-optimizer [data-mwi-trial-low-work="true"], [class*="GuildPanel_signupModal__"] [data-mwi-trial-low-work="true"]{color:#ffa7b5!important;font-weight:600;text-decoration:none}
        :is(#mwi-credit-optimizer,[class*="GuildPanel_signupModal__"]) [data-mwi-trial-low-work="true"]::before{content:"";display:inline-block;width:14px;height:14px;margin-right:4px;vertical-align:-2px;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M7.1 2.5a1 1 0 0 1 1.8 0l5.5 10a1 1 0 0 1-.9 1.5h-11a1 1 0 0 1-.9-1.5Z' fill='none' stroke='black' stroke-width='1.4'/%3E%3Cpath d='M8 5.5v4M8 11v.5' stroke='black' stroke-width='1.5' stroke-linecap='round'/%3E%3C/svg%3E") center/contain no-repeat;pointer-events:none}
        :is(#mwi-credit-optimizer,[class*="GuildPanel_signupModal__"]) [data-mwi-trial-low-work="true"] :is(.mwi-trial-name-text,[class*="CharacterName_name__"],.mwi-trial-name-text span,[class*="CharacterName_name__"] span){color:#ffa7b5!important;-webkit-text-fill-color:#ffa7b5!important;background-image:none!important;text-shadow:none!important;animation:none!important}
        :is(#mwi-credit-optimizer,[class*="GuildPanel_signupModal__"]) [data-mwi-trial-low-work="true"] :is(.mwi-trial-name-text,[class*="CharacterName_name__"])::before,:is(#mwi-credit-optimizer,[class*="GuildPanel_signupModal__"]) [data-mwi-trial-low-work="true"] :is(.mwi-trial-name-text,[class*="CharacterName_name__"])::after{display:none!important}
        #mwi-credit-optimizer .mwi-trial-member-absent{position:relative;display:inline-flex;vertical-align:middle;color:var(--trial-warning);cursor:default;line-height:1}
        #mwi-credit-optimizer .mwi-trial-member-absent:is(:hover,:focus-visible)::after{content:attr(data-explanation);position:absolute;z-index:10;left:50%;bottom:calc(100% + 6px);transform:translateX(-50%);width:max-content;max-width:min(240px,80vw);padding:5px 8px;border:1px solid var(--trial-line);border-radius:4px;background:var(--trial-surface);color:var(--trial-text);font:12px/1.4 system-ui,-apple-system,"Microsoft YaHei",sans-serif;white-space:normal;box-shadow:0 6px 16px #10111c99;pointer-events:none}
        #mwi-credit-optimizer .mwi-trial-member-absent:focus-visible{outline:2px solid var(--trial-accent);outline-offset:2px}
        #mwi-credit-optimizer .mwi-trial-table small{display:block;color:var(--trial-muted);font-size:12px;font-weight:normal}
        #mwi-credit-optimizer .mwi-trial-raw{margin:6px 0;min-width:0}
        #mwi-credit-optimizer .mwi-trial-raw summary{cursor:pointer;padding:4px 0;color:var(--trial-muted);font-size:12px}
        #mwi-credit-optimizer .mwi-trial-raw pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;line-height:1.5;max-height:360px;overflow:auto}
        #mwi-credit-optimizer .mwi-trial-display-settings{margin:8px 0 12px;border:1px solid var(--trial-line);border-radius:6px;background:var(--trial-surface);font-size:12px;color:var(--trial-muted);text-align:left}
        #mwi-credit-optimizer .mwi-trial-display-settings>summary{display:flex;align-items:center;gap:12px;min-height:40px;padding:8px 12px;cursor:pointer;list-style:none;color:var(--trial-text);font-size:14px;font-weight:600}
        #mwi-credit-optimizer .mwi-trial-display-settings>summary::-webkit-details-marker{display:none}
        #mwi-credit-optimizer .mwi-trial-display-settings>summary small{margin-left:auto;color:var(--trial-muted);font-size:12px;font-weight:400}
        #mwi-credit-optimizer .mwi-trial-display-settings>summary svg{flex-shrink:0;transition:transform .16s ease-out}
        #mwi-credit-optimizer .mwi-trial-display-settings[open]>summary svg{transform:rotate(180deg)}
        #mwi-credit-optimizer .mwi-trial-display-settings>summary:hover{background:#30364b}
        #mwi-credit-optimizer .mwi-trial-display-body{padding:0 12px 12px;border-top:1px solid var(--trial-line)}
        #mwi-credit-optimizer .mwi-trial-display-toolbar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 16px;padding:10px 0}
        #mwi-credit-optimizer .mwi-trial-display-settings p{margin:0;line-height:1.5;max-width:75ch}
        #mwi-credit-optimizer .mwi-trial-display-presets{display:flex;flex-wrap:wrap;gap:6px}
        #mwi-credit-optimizer .mwi-trial-display-groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:16px 24px}
        #mwi-credit-optimizer .mwi-trial-display-settings fieldset{margin:0;padding:0;border:0;min-width:0}
        #mwi-credit-optimizer .mwi-trial-display-settings legend{display:flex;align-items:center;gap:8px;width:100%;padding:0 0 6px;border-bottom:1px solid var(--trial-line);font-size:12px;font-weight:600;color:var(--trial-muted)}
        #mwi-credit-optimizer .mwi-trial-display-settings legend span{margin-left:auto;font-weight:400;font-variant-numeric:tabular-nums}
        #mwi-credit-optimizer .mwi-trial-display-options{display:grid;padding-top:4px}
        #mwi-credit-optimizer .mwi-trial-display-options label{position:relative;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:36px;padding:4px 6px;cursor:pointer;color:var(--trial-text);font-size:14px;border-radius:4px}
        #mwi-credit-optimizer .mwi-trial-display-options label:hover{background:#30364b}
        #mwi-credit-optimizer [data-role="trials-view"] .mwi-trial-display-options input{position:absolute;opacity:0;width:1px;height:1px;padding:0;margin:0}
        #mwi-credit-optimizer .mwi-trial-display-options label:has(input:focus-visible){outline:2px solid var(--trial-accent);outline-offset:2px}
        #mwi-credit-optimizer .mwi-trial-switch{position:relative;flex:0 0 30px;height:18px;border:1px solid #77819b;border-radius:10px;background:var(--trial-field)}
        #mwi-credit-optimizer .mwi-trial-switch:after{content:"";position:absolute;top:3px;left:3px;width:10px;height:10px;border-radius:50%;background:#b7bfd4;transition:transform .16s ease-out}
        #mwi-credit-optimizer .mwi-trial-display-options input:checked~.mwi-trial-switch{background:var(--trial-accent);border-color:var(--trial-accent)}
        #mwi-credit-optimizer .mwi-trial-display-options input:checked~.mwi-trial-switch:after{transform:translateX(12px);background:#191c2e}
        #mwi-credit-optimizer .mwi-trial-display-help{margin-top:12px;border-top:1px solid var(--trial-line)}
        #mwi-credit-optimizer .mwi-trial-display-help summary{width:fit-content;padding:8px 0;cursor:pointer;color:var(--trial-muted)}
        #mwi-credit-optimizer .mwi-trial-columns-empty{max-width:28ch;padding:16px 8px;white-space:normal;color:var(--trial-muted);font-size:12px}
        #mwi-credit-optimizer .mwi-trial-table th[aria-sort="none"] .mwi-trial-sort svg{opacity:.3}
        #mwi-credit-optimizer .mwi-trial-table th[aria-sort="none"] .mwi-trial-sort:is(:hover,:focus-visible) svg{opacity:1}
        #mwi-credit-optimizer .mwi-trial-table td[data-trial-field="healingDone"],#mwi-credit-optimizer .mwi-trial-table td[data-trial-field="premitigatedDamageTaken"]{border-left:1px solid var(--trial-line);padding-left:10px}
        @container mwi-trials (max-width:460px){
          #mwi-credit-optimizer .mwi-trial-display-settings>summary{flex-wrap:wrap;gap:4px 8px}
          #mwi-credit-optimizer .mwi-trial-display-settings>summary small{order:3;flex-basis:100%;margin:0}
          #mwi-credit-optimizer .mwi-trial-display-settings>summary svg{margin-left:auto}
        }
        @media (prefers-reduced-motion:reduce){#mwi-credit-optimizer .mwi-trial-switch:after,#mwi-credit-optimizer .mwi-trial-display-settings>summary svg{transition:none}}
        #mwi-credit-optimizer .mwi-trial-overview{margin:6px 0 8px;font-size:12px;line-height:1.4}
        #mwi-credit-optimizer .mwi-trial-overview dl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 8px;margin:0;padding:4px 0}
        #mwi-credit-optimizer .mwi-trial-overview dt{color:var(--trial-muted);font-weight:normal;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-overview dd{margin:2px 0 0;font-size:13px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-overview p{margin:2px 0 4px;color:var(--trial-muted);overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-display-controls{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin:0 0 8px}
        #mwi-credit-optimizer .mwi-trial-guild-scope{display:grid;gap:4px;min-width:0;margin:0 0 8px;font-size:12px;color:var(--trial-muted)}
        #mwi-credit-optimizer .mwi-trial-choice-field{display:grid;gap:4px;min-width:0;font-size:12px;color:var(--trial-muted)}
        #mwi-credit-optimizer .mwi-trial-project-choices{display:grid;gap:4px;min-width:0}
        #mwi-credit-optimizer .mwi-trial-choices{display:flex;gap:6px;max-width:100%;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin;padding:2px 2px 4px}
        #mwi-credit-optimizer .mwi-trial-choices button{display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;white-space:nowrap;min-height:30px;padding:3px 8px;border:1px solid var(--trial-line);background:transparent;color:var(--trial-muted);font-size:14px}
        #mwi-credit-optimizer .mwi-trial-rankings{margin:12px 0 20px;min-width:0}
        #mwi-credit-optimizer .mwi-trial-week-grid[data-kind="rankings"]{grid-auto-flow:column;grid-auto-columns:max-content}
        #mwi-credit-optimizer .mwi-trial-rankings .mwi-trial-rail{position:relative}
        #mwi-credit-optimizer [data-trial-ranking-column]>h4{min-height:2.8em;text-align:center}
        #mwi-credit-optimizer .mwi-trial-ranking-controls{display:flex;justify-content:center;gap:4px;margin:0 0 8px}
        #mwi-credit-optimizer .mwi-trial-ranking-controls button{display:grid;place-items:center;min-width:32px;min-height:32px;padding:4px}
        #mwi-credit-optimizer [data-trial-ranking-drag]{cursor:grab;touch-action:none;user-select:none}
        #mwi-credit-optimizer [data-trial-ranking-column].mwi-sort-dragging{opacity:.8;cursor:grabbing}
        #mwi-credit-optimizer [data-trial-ranking-column].mwi-sort-drop-before{box-shadow:inset 2px 0 #91dfcb}
        #mwi-credit-optimizer [data-trial-ranking-column].mwi-sort-drop-after{box-shadow:inset -2px 0 #91dfcb}
        #mwi-credit-optimizer .mwi-trial-ranking-table time{white-space:nowrap}
        #mwi-credit-optimizer .mwi-trial-ranking-table{min-width:100%}
        #mwi-credit-optimizer .mwi-trial-ranking-table caption{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
        #mwi-credit-optimizer .mwi-trial-ranking-table :is(th,td):first-child{text-align:center}
        #mwi-credit-optimizer .mwi-trial-ranking-table th:nth-child(2){text-align:left}
        #mwi-credit-optimizer .mwi-trial-player-picker{margin:4px 0 12px}
        #mwi-credit-optimizer .mwi-trial-player-picker>summary{padding:6px 0;cursor:pointer;font-size:14px;color:var(--trial-accent);overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-player-search{margin-top:10px;text-align:left}
        #mwi-credit-optimizer .mwi-trial-player-search label{display:block;margin-bottom:6px}
        #mwi-credit-optimizer .mwi-trial-player-search-bar{display:flex;gap:6px;flex-wrap:wrap;max-width:640px}
        #mwi-credit-optimizer .mwi-trial-player-search-bar input{flex:1 1 200px;min-width:0;width:100%;min-height:36px;padding:6px 10px;border:1px solid var(--trial-line);border-radius:4px;background:var(--trial-field);color:var(--trial-text);font-size:14px;caret-color:var(--trial-accent)}
        #mwi-credit-optimizer .mwi-trial-player-search-bar input::placeholder{color:var(--trial-muted);opacity:1}
        #mwi-credit-optimizer .mwi-trial-player-search-actions{display:flex;gap:6px;flex:0 0 auto}
        #mwi-credit-optimizer .mwi-trial-player-search-bar button{min-height:36px;padding:6px 12px;flex:0 0 auto}
        #mwi-credit-optimizer .mwi-trial-player-search-bar button[type="submit"]{background:#34514e;color:#d5f7ed}
        #mwi-credit-optimizer .mwi-trial-search-count{margin:10px 0 6px;text-align:left}
        #mwi-credit-optimizer .mwi-trial-player-results{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(140px,100%),1fr));overflow:visible;gap:6px;padding:2px}
        #mwi-credit-optimizer .mwi-trial-player-results button{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;min-width:0;min-height:36px;text-align:left;white-space:normal;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-player-results small{font-size:11px;font-weight:normal}
        #mwi-credit-optimizer .mwi-trial-project-icon{width:20px;height:20px;flex:0 0 20px}
        #mwi-credit-optimizer .mwi-trial-choices button:hover{background:var(--trial-surface);color:var(--trial-text)}
        #mwi-credit-optimizer .mwi-trial-choices button[aria-pressed="true"]{border-color:var(--trial-accent);background:#34514e;color:#d5f7ed}
        #mwi-credit-optimizer .mwi-trial-mode{display:flex;flex-wrap:nowrap;gap:4px;padding:2px;max-width:100%;width:fit-content;overflow-x:auto;scrollbar-width:thin;background:var(--trial-field);border-radius:6px}
        #mwi-credit-optimizer .mwi-trial-mode button{flex:0 0 auto;white-space:nowrap;min-height:30px;background:transparent;color:var(--trial-muted);font-size:14px}
        #mwi-credit-optimizer .mwi-trial-mode button[aria-pressed="true"]{background:#34514e;color:#d5f7ed}
        #mwi-credit-optimizer .mwi-trial-group{min-width:0;margin:0 0 16px}
        #mwi-credit-optimizer .mwi-trial-group-header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 12px}
        #mwi-credit-optimizer .mwi-trial-group-header h3{margin:0;font-size:16px;font-weight:650}
        #mwi-credit-optimizer .mwi-trial-scroll-buttons{display:flex;gap:4px;flex-wrap:wrap;margin-left:auto}
        #mwi-credit-optimizer .mwi-trial-rail{max-width:100%;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin;padding:4px 0 12px}
        #mwi-credit-optimizer .mwi-trial-columns{display:grid;align-items:start;justify-content:start;gap:8px}
        #mwi-credit-optimizer .mwi-trial-week-grid[data-kind="skilling"]{grid-template-columns:repeat(4,max-content)}
        #mwi-credit-optimizer .mwi-trial-week-grid[data-kind="combat"]{grid-template-columns:repeat(2,max-content)}
        #mwi-credit-optimizer .mwi-trial-timeline{grid-auto-flow:column;grid-auto-columns:max-content;justify-content:start}
        #mwi-credit-optimizer .mwi-trial-column{width:max-content;min-width:0;border-top:1px solid var(--trial-line);padding-top:6px}
        /* Only member tables determine a project's width; wrap headings, summaries and raw records within it. */
        #mwi-credit-optimizer .mwi-trial-column>h4,#mwi-credit-optimizer .mwi-trial-column .mwi-trial-meta,#mwi-credit-optimizer .mwi-trial-column .mwi-trial-overview,#mwi-credit-optimizer .mwi-trial-column .mwi-trial-raw{contain:inline-size}
        #mwi-credit-optimizer .mwi-trial-column h4{margin:0 0 4px;font-size:14px;font-weight:650;color:var(--trial-accent);overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-record{min-width:0}
        #mwi-credit-optimizer .mwi-trial-record+.mwi-trial-record{border-top:1px solid var(--trial-line);margin-top:16px;padding-top:8px}
        #mwi-credit-optimizer .mwi-trial-record .mwi-trial-table caption{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
        #mwi-credit-optimizer .mwi-trial-empty{margin:0;padding:12px 0;min-height:120px;max-width:32ch;color:var(--trial-muted);font-size:12px;line-height:1.5}
        #mwi-credit-optimizer [data-role="trials-view"] .mwi-trial-heading-link{display:inline-flex;align-items:center;gap:6px;min-height:24px;padding:0;border:0;background:transparent;color:var(--trial-accent);font:inherit;text-align:inherit;white-space:normal}
        #mwi-credit-optimizer [data-role="trials-view"] .mwi-trial-heading-link:hover{background:transparent;text-decoration:underline;text-underline-offset:3px}
        #mwi-credit-optimizer .mwi-trial-player-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:8px 0 12px}
        #mwi-credit-optimizer .mwi-trial-player-toolbar h3{margin:0;overflow-wrap:anywhere;font-size:16px}
        #mwi-credit-optimizer .mwi-trial-player-layout{display:grid;grid-template-columns:320px minmax(0,1fr);gap:20px;align-items:start}
        #mwi-credit-optimizer .mwi-trial-player-profile,#mwi-credit-optimizer .mwi-trial-player-history{min-width:0}
        #mwi-credit-optimizer .mwi-trial-player-profile{padding-right:16px;border-right:1px solid var(--trial-line)}
        #mwi-credit-optimizer .mwi-trial-player-profile header{display:flex;align-items:center;justify-content:space-between;gap:8px}
        #mwi-credit-optimizer .mwi-trial-player-profile h3{margin:0 0 6px;font-size:14px}
        #mwi-credit-optimizer .mwi-trial-player-profile h4{margin:16px 0 4px;font-size:14px;color:var(--trial-accent)}
        #mwi-credit-optimizer .mwi-trial-profile-section{margin-top:12px}
        #mwi-credit-optimizer .mwi-trial-profile-section>summary{padding:6px 0;min-height:32px;font-size:14px;font-weight:650;color:var(--trial-accent);cursor:pointer;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-profile-section>summary:hover{text-decoration:underline;text-underline-offset:3px}
        #mwi-credit-optimizer .mwi-trial-player-overview{width:100%;table-layout:auto;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}
        #mwi-credit-optimizer .mwi-trial-player-overview caption{caption-side:top;text-align:left;padding:10px 0 4px;color:var(--trial-accent);font-weight:650}
        #mwi-credit-optimizer .mwi-trial-player-overview th,#mwi-credit-optimizer .mwi-trial-player-overview td{padding:5px 3px;border-bottom:1px solid var(--trial-line);text-align:right;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-player-overview th:first-child{text-align:left}
        #mwi-credit-optimizer .mwi-trial-overview-name{width:34%}
        #mwi-credit-optimizer .mwi-trial-overview-count{width:10%}
        #mwi-credit-optimizer .mwi-trial-player-overview tfoot th,#mwi-credit-optimizer .mwi-trial-player-overview tfoot td{border-top:2px solid var(--trial-line);font-weight:650;color:var(--trial-accent)}
        #mwi-credit-optimizer .mwi-trial-player-overview thead th{white-space:normal;color:var(--trial-muted);font-weight:500}
        #mwi-credit-optimizer .mwi-trial-player-overview thead th:nth-child(2),#mwi-credit-optimizer .mwi-trial-player-overview thead th:nth-child(3){white-space:nowrap}
        #mwi-credit-optimizer .mwi-trial-player-overview tbody th{font-weight:400}
        #mwi-credit-optimizer .mwi-trial-player-overview tbody th>span{display:flex;align-items:center;gap:5px}
        #mwi-credit-optimizer .mwi-trial-player-overview .mwi-trial-overview-project-name{min-width:0;white-space:normal;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-player-overview td{white-space:nowrap}
        #mwi-credit-optimizer .mwi-trial-overview-help{margin-top:8px;font-size:12px;color:var(--trial-muted)}
        #mwi-credit-optimizer .mwi-trial-overview-help summary{cursor:pointer}
        #mwi-credit-optimizer .mwi-trial-overview-help p{margin:6px 0;line-height:1.5;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-profile-observation{margin:4px 0 8px;color:var(--trial-muted);font-size:12px;line-height:1.4;overflow-wrap:anywhere}
        #mwi-credit-optimizer [data-trial-profile-presence="online"] dd{color:var(--trial-accent)}
        #mwi-credit-optimizer [data-trial-profile-presence="offline"] dd,#mwi-credit-optimizer [data-trial-profile-presence="unknown"] dd{color:var(--trial-muted)}
        #mwi-credit-optimizer [data-trial-profile-presence="hidden"] dd{color:var(--trial-warning)}
        #mwi-credit-optimizer .mwi-trial-profile-facts{margin:8px 0}
        #mwi-credit-optimizer .mwi-trial-profile-facts>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding:3px 0;border-bottom:1px solid var(--trial-line)}
        #mwi-credit-optimizer .mwi-trial-profile-facts dt{display:flex;align-items:center;gap:6px;min-width:0;color:var(--trial-muted);overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-profile-facts dd{margin:0;max-width:20ch;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-profile-icon{width:20px;height:20px;flex:0 0 20px}
        #mwi-credit-optimizer .mwi-trial-skill-grid,#mwi-credit-optimizer .mwi-trial-equipment-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin-top:8px}
        #mwi-credit-optimizer .mwi-trial-shrine-groups{display:grid;gap:10px;margin-top:12px}
        #mwi-credit-optimizer .mwi-trial-shrine-group h4{margin:0 0 4px;font-size:13px;color:var(--trial-accent)}
        #mwi-credit-optimizer .mwi-trial-shrine-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
        #mwi-credit-optimizer .mwi-trial-shrine-slot{position:relative;aspect-ratio:1;min-width:0}
        #mwi-credit-optimizer .mwi-trial-shrine-slot>svg{width:72%;height:72%;align-self:center}
        #mwi-credit-optimizer .mwi-trial-equipment-slot{position:relative;display:grid;place-items:center;min-width:0;aspect-ratio:1;border:1px solid #9da5df;border-radius:4px;background:#2c2c45;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-trial-equipment-slot .mwi-trial-profile-icon{width:82%;height:82%}
        #mwi-credit-optimizer .mwi-trial-equipment-empty{align-items:start;border-style:dashed;background:transparent;color:var(--trial-muted);font-size:12px;text-align:center;padding:2px}
        #mwi-credit-optimizer .mwi-trial-equipment-level{position:absolute;left:2px;top:0;font-size:14px;line-height:1.3;color:#eee;font-variant-numeric:tabular-nums;text-shadow:1px 1px 1px #000,-1px -1px 1px #000;pointer-events:none}
        #mwi-credit-optimizer .mwi-trial-skill-house{position:absolute;right:2px;bottom:2px;display:flex;align-items:center;gap:2px;max-width:calc(100% - 4px);padding:1px 3px;border-radius:3px;background:#191c2e;color:var(--trial-accent);font-size:12px;line-height:1.2;font-variant-numeric:tabular-nums;pointer-events:none}
        #mwi-credit-optimizer .mwi-trial-skill-house svg{flex:0 0 11px}
        #mwi-credit-optimizer .mwi-trial-skill-house[data-unknown="true"]{color:var(--trial-muted)}
        #mwi-credit-optimizer .mwi-trial-equipment-level[data-tier="blue"]{color:#87c8eb}
        #mwi-credit-optimizer .mwi-trial-equipment-level[data-tier="purple"]{color:#cb91fa}
        #mwi-credit-optimizer .mwi-trial-equipment-level[data-tier="gold"]{color:#ffac00}
        #mwi-credit-optimizer .mwi-trial-slot-label{padding:3px;font-size:12px;text-align:center}
        #mwi-credit-optimizer .mwi-trial-equipment-extra{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin-top:8px}
        #mwi-credit-optimizer .mwi-trial-profile-abilities{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin-top:12px}
        #mwi-credit-optimizer .mwi-trial-profile-talismans{margin-top:12px}
        #mwi-credit-optimizer .mwi-trial-profile-talismans h4{margin:0 0 4px;font-size:13px;color:var(--trial-accent)}
        #mwi-credit-optimizer .mwi-trial-profile-talismans dd{max-width:none;text-align:right}
        .mwi-trial-profile-tooltip{position:fixed;z-index:2147483647;box-sizing:border-box;width:max-content;max-width:min(420px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;padding:10px 12px;border-radius:5px;background:#b6bfe5;color:#10121b;font:14px/1.45 system-ui,-apple-system,"Microsoft YaHei",sans-serif;white-space:pre-line;overflow-wrap:anywhere;box-shadow:0 6px 20px #0005}
        #mwi-credit-optimizer .mwi-trial-ability-slot,#mwi-credit-optimizer .mwi-trial-skill-slot{border-color:transparent}
        @container mwi-trials (max-width:760px){
          #mwi-credit-optimizer .mwi-trial-player-layout{grid-template-columns:minmax(0,1fr);gap:16px}
          #mwi-credit-optimizer .mwi-trial-player-profile{padding:0 0 12px;border-right:0;border-bottom:1px solid var(--trial-line)}
        }
        @container mwi-trials (max-width:460px){
          #mwi-credit-optimizer .mwi-trial-import-list{max-height:280px}
          #mwi-credit-optimizer .mwi-trial-import-list li{grid-template-columns:minmax(0,1fr)}
        }

        /* Explanations keep compact native disclosure markers and readable expanded text. */
        #mwi-credit-optimizer .mwi-settings-help>details+details{border-top:1px solid #41465f;padding-top:6px}
        #mwi-credit-optimizer .mwi-settings-help .mwi-help-sections{padding:4px 2px 12px}
        #mwi-credit-optimizer .mwi-settings-help summary:focus-visible{outline:2px solid #91dfcb;outline-offset:2px}
        #mwi-credit-optimizer [data-role="shrine-guide-detail"]:empty{display:none}
        #mwi-credit-optimizer .mwi-context-help{min-width:0;margin:6px 0;background:transparent;border:0;border-radius:0;color:#b7bfd4}
        #mwi-credit-optimizer details.mwi-context-help>summary.mwi-help-toggle{width:fit-content;max-width:100%;min-height:36px;overflow-wrap:anywhere;cursor:pointer;border:0;border-radius:4px;background:transparent;gap:0;padding:6px 2px;color:#b7bfd4;font-size:13px;font-weight:400;line-height:1.5}
        #mwi-credit-optimizer details.mwi-context-help>summary.mwi-help-toggle:hover{background:transparent;color:#edf0fa;text-decoration:underline;text-underline-offset:3px}
        #mwi-credit-optimizer .mwi-help-heading{min-width:0;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-context-help .mwi-help-intro{max-width:68ch;margin:2px 0 10px;font-size:13px;line-height:1.6;color:#b7bfd4;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-context-help .mwi-help-sections{display:grid;gap:12px;margin:0;padding:0 0 10px;border:0;text-align:left}
        #mwi-credit-optimizer .mwi-help-sections>div{display:grid;gap:3px;min-width:0;max-width:68ch}
        #mwi-credit-optimizer .mwi-help-sections dt{font-size:13px;line-height:1.5;font-weight:600;color:#d7dced}
        #mwi-credit-optimizer .mwi-help-sections dd{min-width:0;margin:0;font-size:13px;line-height:1.65;overflow-wrap:anywhere;color:#b7bfd4}
        #mwi-credit-optimizer .mwi-help-sections dd p{margin:0;font-size:inherit;line-height:inherit;color:inherit}
        #mwi-credit-optimizer .mwi-help-sections dd p+p{margin-top:8px}
        #mwi-credit-optimizer .mwi-shrine-stepper{grid-column:1/-1;display:grid;gap:4px;min-width:0;padding-top:6px;border-top:1px solid #41465f}
        #mwi-credit-optimizer .mwi-shrine-stepper-row{display:flex;align-items:stretch;gap:6px;min-width:0}
        #mwi-credit-optimizer .mwi-shrine-step-btn{flex:1 1 auto;min-width:0;min-height:30px!important;padding:5px 10px!important;border:1px solid #4e7e77!important;background:#244845!important;color:#ebfffb!important;font-size:12px!important;font-weight:600;text-align:left;white-space:normal;overflow-wrap:anywhere;line-height:1.35}
        #mwi-credit-optimizer .mwi-shrine-step-btn:hover:not(:disabled){background:#2d5a56!important;border-color:#63e6c8!important}
        #mwi-credit-optimizer .mwi-shrine-step-btn[data-kind="buy_buff"]{border-color:#7c70c4!important;background:#352f61!important;color:#f3f0ff!important}
        #mwi-credit-optimizer .mwi-shrine-step-btn[data-kind="buy_buff"]:hover:not(:disabled){background:#443c7a!important;border-color:#a599ff!important}
        #mwi-credit-optimizer .mwi-shrine-step-btn[data-kind="open_market"]{border-color:#8a7441!important;background:#453a23!important;color:#fff4dc!important}
        #mwi-credit-optimizer .mwi-shrine-step-btn[data-kind="open_market"]:hover:not(:disabled){background:#57482a!important;border-color:#d7a64d!important}
        #mwi-credit-optimizer .mwi-shrine-step-btn:disabled{opacity:.6!important;cursor:default}
        #mwi-credit-optimizer .mwi-shrine-step-reset{flex:0 0 auto;min-height:30px!important;padding:4px 9px!important;border:1px solid #62688a!important;background:#30344b!important;color:#dce0f5!important;font-size:11px!important;white-space:nowrap}
        #mwi-credit-optimizer .mwi-shrine-step-reset:hover:not(:disabled){background:#3f4461!important}
        #mwi-credit-optimizer .mwi-shrine-stepper-hint{min-width:0;color:#b9bdd9;font-size:11px;line-height:1.4;overflow-wrap:anywhere}
        #mwi-credit-optimizer .mwi-shrine-stepper-hint[data-warn="true"]{color:#f3be7a}
        #mwi-credit-optimizer .mwi-shrine-stepper-hint:empty{display:none}

  `;

  function shrineGuideStyles(quantityHintId) {
    return `
      [data-mwi-shrine-guide]{--mwi-guide-color:#63e6c8;position:relative!important;z-index:5!important;outline:2px solid color-mix(in srgb,var(--mwi-guide-color) 78%,white 12%)!important;outline-offset:2px!important;box-shadow:0 0 0 4px color-mix(in srgb,var(--mwi-guide-color) 20%,transparent),0 0 18px color-mix(in srgb,var(--mwi-guide-color) 25%,transparent)!important;scroll-margin:16px}
      [data-mwi-shrine-guide="goal"]{outline-style:dashed!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--mwi-guide-color) 13%,transparent)!important}
      [data-mwi-shrine-guide="pending"]{box-shadow:0 0 0 3px color-mix(in srgb,var(--mwi-guide-color) 16%,transparent)!important}
      [data-mwi-shrine-guide="active"]{animation:mwi-shrine-guide-pulse 1.45s ease-in-out infinite}
      input[data-mwi-shrine-guide="active"]{animation:none;filter:none!important;outline-width:1px!important;outline-offset:1px!important;box-shadow:0 0 0 2px color-mix(in srgb,var(--mwi-guide-color) 22%,transparent)!important}
      #${quantityHintId}{position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;overflow:hidden!important;clip-path:inset(50%)!important;white-space:nowrap!important;border:0!important}
      @keyframes mwi-shrine-guide-pulse{0%,100%{filter:brightness(1);box-shadow:0 0 0 3px color-mix(in srgb,var(--mwi-guide-color) 20%,transparent),0 0 12px color-mix(in srgb,var(--mwi-guide-color) 22%,transparent)}50%{filter:brightness(1.08);box-shadow:0 0 0 6px color-mix(in srgb,var(--mwi-guide-color) 13%,transparent),0 0 23px color-mix(in srgb,var(--mwi-guide-color) 38%,transparent)}}
      @media (prefers-reduced-motion:reduce){[data-mwi-shrine-guide="active"]{animation:none}}
    `;
  }

  const GUILD_EXCHANGE_ADVISOR_STYLES = `
    :host{all:initial;color-scheme:dark;font-family:system-ui,-apple-system,"Microsoft YaHei",sans-serif}*,*::before,*::after{box-sizing:border-box}[hidden]{display:none!important}
    .advisor-stack{--credit:#4fcdb5;position:fixed;z-index:1065;display:grid;width:min(400px,calc(100vw - 24px));max-height:min(calc(100dvh - 24px),var(--advisor-available-height,100dvh));grid-template-rows:minmax(0,1fr) auto;gap:8px;pointer-events:none}
    .advisor{display:flex;min-height:0;flex-direction:column;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#626683 #171927;border:1px solid #414361;border-left:4px solid var(--credit);border-radius:7px;background:#171927;color:#f4f5ff;box-shadow:0 8px 24px rgba(0,0,0,.45);font-size:13px;line-height:1.4;pointer-events:auto}
    .advisor[data-collapsed="true"]{overflow:hidden}.advisor[data-collapsed="true"] .head{border-bottom-color:transparent}.advisor[data-collapsed="true"] .advisor-toggle svg{transform:rotate(0deg)}
    .guide-quantity{display:grid;justify-items:center;gap:2px;padding:10px 12px;border:1px solid #414361;border-radius:7px;background:#171927;color:#f4f5ff;box-shadow:0 6px 18px rgba(0,0,0,.34);font-size:12px;line-height:1.5;text-align:center;pointer-events:auto;cursor:text;user-select:text;-webkit-user-select:text}
    .guide-quantity::selection,.guide-quantity *::selection{background:color-mix(in srgb,var(--credit) 52%,#171927);color:#fff}
    .guide-quantity-summary{max-width:100%;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
    .guide-quantity-detail{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    .head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:8px 8px 8px 12px;border-bottom:1px solid #414361;background:#24263e}.title{display:grid;min-width:0;gap:2px;font-size:17px;font-weight:700}.credit{display:flex;min-width:0;align-items:center;gap:5px;color:#c7cae4;font-size:11px;font-weight:500}.credit::before{width:9px;height:9px;flex:0 0 9px;border-radius:2px;background:var(--credit);content:""}.head-actions{display:flex;min-width:0;align-items:center;gap:4px}.reference{min-width:0;overflow:hidden;color:#bfc2de;font-size:11px;text-overflow:ellipsis;white-space:nowrap}.advisor-toggle{display:grid;width:36px;height:36px;flex:0 0 36px;place-items:center;padding:0;border:1px solid transparent;border-radius:6px;background:transparent;color:#dfe1f7;cursor:pointer}.advisor-toggle:hover{border-color:#555975;background:#30334f}.advisor-toggle:active{background:#1c1e31}.advisor-toggle:focus-visible{outline:2px solid color-mix(in srgb,var(--credit) 82%,white);outline-offset:1px}.advisor-toggle svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;transform:rotate(180deg);transition:transform .18s cubic-bezier(.16,1,.3,1)}.body{display:flex;flex:1;min-height:0;flex-direction:column;gap:9px;padding:11px 12px}.options{display:grid;flex:1;min-height:0;grid-template-columns:minmax(0,1fr) 32px minmax(0,1fr);align-items:stretch;gap:8px}.options.single{grid-template-columns:minmax(0,1fr)}.option{min-width:0;padding:8px;border:1px solid #414361;border-radius:5px;background:#202139}.option.best{border-color:var(--credit);background:#193836}.label{display:block;margin-bottom:6px;color:#bfc2de;font-size:11px}.item{display:flex;align-items:center;gap:6px;min-width:0;color:#fff;font-size:14px;font-weight:700}.item .mwi-item-icon{width:32px;height:32px;flex:0 0 32px}.name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cost{margin:8px 0 5px;color:var(--credit);font-size:23px;font-weight:700;line-height:1}.cost small{margin-left:3px;color:#bfc2de;font-size:11px;font-weight:500}.detail{display:flex;justify-content:space-between;gap:5px;color:#bfc2de;font-size:11px;white-space:nowrap}.detail b{color:#e7e8f6;font-weight:600}.versus{display:grid;place-items:center;color:#aeb1d3;font-size:11px;font-weight:700}.versus span{display:grid;place-items:center;width:28px;height:28px;border:1px solid #58607a;border-radius:50%;background:#151722}.summary{padding:8px;border-top:1px solid #414361;color:#dfe1f7;text-align:center;font-size:12px;font-weight:600}.summary strong{color:var(--credit);font-size:16px}
    @media (pointer:coarse){.advisor-toggle{width:44px;height:44px;flex-basis:44px}}
    @media (prefers-reduced-motion:reduce){.advisor-toggle svg{transition:none}}
    @media (max-width:600px){.advisor-stack{max-height:min(300px,calc(100dvh - 24px),var(--advisor-available-height,100dvh))}.head{padding-block:6px}.options{grid-template-columns:minmax(0,1fr) 28px minmax(0,1fr)}.body{padding:9px}.option{padding:7px}.cost{font-size:20px}}
  `;

  return { PANEL_STYLES, shrineGuideStyles, GUILD_EXCHANGE_ADVISOR_STYLES };
});
