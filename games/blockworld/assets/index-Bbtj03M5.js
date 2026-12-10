const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./main-BUPap9Kf.js","./profile-NrQ0-OeF.js","./studio-DcYaO4Db.js","./studio-CoO0-cKA.js"])))=>i.map(i=>d[i]);
import{n as e}from"./profile-NrQ0-OeF.js";(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var t=`modulepreload`,n=function(e,t){return new URL(e,t).href},r={},i=function(e,i,a){let o=Promise.resolve();if(i&&i.length>0){let e=document.getElementsByTagName(`link`),s=document.querySelector(`meta[property=csp-nonce]`),c=s?.nonce||s?.getAttribute(`nonce`);function l(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function u(e){return import.meta.resolve?import.meta.resolve(e):new URL(e,import.meta.url).href}o=l(i.map(i=>{if(i=n(i,a),i=u(i),i in r)return;r[i]=!0;let o=i.endsWith(`.css`);for(let t=e.length-1;t>=0;t--){let n=e[t];if(n.href===i&&(!o||n.rel===`stylesheet`))return}let s=document.createElement(`link`);if(s.rel=o?`stylesheet`:t,o||(s.as=`script`),s.crossOrigin=``,s.href=i,c&&s.setAttribute(`nonce`,c),document.head.appendChild(s),o)return new Promise((e,t)=>{s.addEventListener(`load`,e),s.addEventListener(`error`,()=>t(Error(`Unable to preload CSS for ${i}`)))})}))}function s(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return o.then(t=>{for(let e of t||[])e.status===`rejected`&&s(e.reason);return e().catch(s)})},a=`
  #home {
    position: fixed; inset: 0; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 28px;
    background: linear-gradient(#4f9be8, #d8ecff);
    font-family: 'Comic Sans MS', 'Segoe UI', system-ui, sans-serif;
  }
  #home h1 { font-size: 52px; color: #fff; text-shadow: 0 3px 8px rgba(0,0,0,.25); margin: 0; }
  .big-btn {
    width: min(420px, 84vw); padding: 26px 20px; border-radius: 26px;
    font-size: 40px; text-align: center; cursor: pointer; user-select: none;
    color: #fff; box-shadow: 0 6px 20px rgba(0,0,0,.25);
    transition: transform .1s;
  }
  .big-btn:hover { transform: scale(1.03); }
  .big-btn:active { transform: scale(0.98); }
  #btn-play { background: #43a047; }
  #btn-read { background: #ef6c00; }
`;function o(){let e=document.createElement(`style`);e.textContent=a,document.head.appendChild(e);let t=document.createElement(`div`);t.id=`home`,t.innerHTML=`
    <h1>🌳 Block World 🌳</h1>
    <div class="big-btn" id="btn-play">⛏️ PLAY</div>
    <div class="big-btn" id="btn-read">📖 READ</div>
  `,document.body.appendChild(t);let n=e=>{location.hash=e,location.reload()};t.querySelector(`#btn-play`).addEventListener(`click`,()=>n(`#play`)),t.querySelector(`#btn-read`).addEventListener(`click`,()=>n(`#read`))}if(addEventListener(`hashchange`,()=>location.reload()),location.hash===`#play`){e(e=>{e.playVisits++});let{startGame:t}=await i(async()=>{let{startGame:e}=await import(`./main-CU5_manT.js`);return{startGame:e}},[],import.meta.url);t()}else if(location.hash===`#read`){let{startReading:e}=await i(async()=>{let{startReading:e}=await import(`./main-BUPap9Kf.js`);return{startReading:e}},__vite__mapDeps([0,1,2]),import.meta.url);e()}else if(location.hash===`#studio`){let{openStudio:e}=await i(async()=>{let{openStudio:e}=await import(`./studio-CoO0-cKA.js`);return{openStudio:e}},__vite__mapDeps([3,2]),import.meta.url);e(()=>{location.hash=``,location.reload()})}else o();