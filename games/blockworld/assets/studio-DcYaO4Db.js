var e=`audio-overrides`;function t(){return new Promise((t,n)=>{let r=indexedDB.open(`kid-profile`,2);r.onupgradeneeded=()=>{let t=r.result;t.objectStoreNames.contains(`profile`)||t.createObjectStore(`profile`),t.objectStoreNames.contains(e)||t.createObjectStore(e)},r.onsuccess=()=>t(r.result),r.onerror=()=>n(r.error)})}async function n(n){let r=await t(),i=await new Promise((t,i)=>{let a=r.transaction(e).objectStore(e).get(n);a.onsuccess=()=>t(a.result||null),a.onerror=()=>i(a.error)});return r.close(),i}async function r(n,r){let i=await t();await new Promise((t,a)=>{let o=i.transaction(e,`readwrite`);r?o.objectStore(e).put(r,n):o.objectStore(e).delete(n),o.oncomplete=()=>t(),o.onerror=()=>a(o.error)}),i.close()}var i=new Map;async function a(e){let t=i.get(e);if(!t){let r=await n(e);t=r?URL.createObjectURL(r):`./audio/${e}.mp3`,i.set(e,t)}return new Promise(e=>{let n=new Audio(t);n.onended=e,n.onerror=e,n.play().catch(e)})}function o(e){let t=i.get(e);t&&t.startsWith(`blob:`)&&URL.revokeObjectURL(t),i.delete(e)}var s={_comment:`THE reading plan: every sound your son will learn, in teaching order (the classic synthetic-phonics ladder — s,a,t,p,i,n first because those six build dozens of words). Each entry: 'show' = what appears on screen; 'phoneme' = the recorded letter-SOUND clip; 'lesson' = the recorded 'x says … as in …' clip; 'words' = practice words that have recordings (emoji shown to a pre-reader where it helps). Clip names are files in public/audio/. To change the order or words, edit this file — no code. An empty words list just means no matching recordings exist yet — add words in the Sound Studio someday.`,sounds:[{sound:`s`,show:`s`,phoneme:`sss-b878df6`,lesson:`s-says-sss-as-in-sun-6ff3fd2d`,words:[{word:`sun`,file:`sun-b878d2d`,emoji:`🌞`},{word:`sit`,file:`sit-b8790ab`},{word:`sip`,file:`sip-b8790af`},{word:`six`,file:`six-b8790a7`,emoji:`6️⃣`}]},{sound:`a`,show:`a`,phoneme:`ah-596e2c`,lesson:`a-says-ah-as-in-apple-b32011e5`,words:[{word:`apple`,file:`apple-a27724d`,emoji:`🍎`},{word:`ant`,file:`ant-b87331e`,emoji:`🐜`},{word:`at`,file:`at-596e30`},{word:`an`,file:`an-596e2a`}]},{sound:`t`,show:`t`,phoneme:`tuh-b87606c`,lesson:`t-says-tuh-as-in-turtle-93e2676`,words:[{word:`turtle`,file:`turtle-670c55cb`,emoji:`🐢`},{word:`tap`,file:`tap-b8761e0`},{word:`tin`,file:`tin-b8762f6`},{word:`tip`,file:`tip-b8762e8`}]},{sound:`p`,show:`p`,phoneme:`puh-b877068`,lesson:`p-says-puh-as-in-pig-92f4ec06`,words:[{word:`map`,file:`map-b8743b9`,emoji:`🗺️`},{word:`tap`,file:`tap-b8761e0`},{word:`nap`,file:`nap-b8758fa`},{word:`cup`,file:`cup-b874d23`}]},{sound:`i`,show:`i`,phoneme:`ih-596f24`,lesson:`i-says-ih-as-in-igloo-34bafbaf`,words:[{word:`igloo`,file:`igloo-ab026c7`},{word:`in`,file:`in-596f22`},{word:`it`,file:`it-596f38`},{word:`if`,file:`if-596f2a`}]},{sound:`n`,show:`n`,phoneme:`nnn-b87578b`,lesson:`n-says-nnn-as-in-nest-455e7e49`,words:[{word:`nest`,file:`nest-7c728969`},{word:`net`,file:`net-b87597a`},{word:`nap`,file:`nap-b8758fa`},{word:`tan`,file:`tan-b8761fe`}]},{sound:`m`,show:`m`,phoneme:`mmm-b874328`,lesson:`m-says-mmm-as-in-moon-2195b546`,words:[{word:`moon`,file:`moon-7c6fc086`,emoji:`🌙`},{word:`map`,file:`map-b8743b9`,emoji:`🗺️`},{word:`mat`,file:`mat-b8743bd`},{word:`mom`,file:`mom-b8743ea`},{word:`mud`,file:`mud-b874639`}]},{sound:`d`,show:`d`,phoneme:`duh-b87207c`,lesson:`d-says-duh-as-in-dog-138e9894`,words:[{word:`dog`,file:`dog-b871f29`,emoji:`🐶`},{word:`dad`,file:`dad-b871de4`},{word:`dig`,file:`dig-b871eef`},{word:`dot`,file:`dot-b871f3a`}]},{sound:`g`,show:`g`,phoneme:`guh-b873d3f`,lesson:`g-says-guh-as-in-goat-98064fa5`,words:[{word:`goat`,file:`goat-7c6ec998`,emoji:`🐐`},{word:`gap`,file:`gap-b873ab3`},{word:`bag`,file:`bag-b8747e1`},{word:`log`,file:`log-b873f21`}]},{sound:`o`,show:`o`,phoneme:`ah-596e2c`,lesson:`o-says-ah-as-in-octopus-d1112122`,words:[{word:`dog`,file:`dog-b871f29`,emoji:`🐶`},{word:`dot`,file:`dot-b871f3a`},{word:`mop`,file:`mop-b8743f7`},{word:`box`,file:`box-b8747b0`,emoji:`📦`},{word:`fox`,file:`fox-b8737b4`,emoji:`🦊`}]},{sound:`c`,show:`c`,phoneme:`kuh-b876f33`,lesson:`c-says-kuh-as-in-cat-2d5a7126`,words:[{word:`cat`,file:`cat-b874bb3`,emoji:`🐱`},{word:`can`,file:`can-b874ba9`},{word:`cap`,file:`cap-b874bb7`},{word:`cot`,file:`cot-b874c7d`},{word:`cup`,file:`cup-b874d23`}]},{sound:`k`,show:`k`,phoneme:`kuh-b876f33`,lesson:`k-says-kuh-as-in-kite-1ce8a88b`,words:[{word:`kite`,file:`kite-7c750376`,emoji:`🪁`},{word:`kid`,file:`kid-b876ca3`}]},{sound:`e`,show:`e`,phoneme:`eh-596da8`,lesson:`e-says-eh-as-in-egg-d2545ee8`,words:[{word:`egg`,file:`egg-b8722e0`,emoji:`🥚`},{word:`hen`,file:`hen-b875066`,emoji:`🐔`},{word:`net`,file:`net-b87597a`},{word:`bed`,file:`bed-b874766`,emoji:`🛏️`},{word:`leg`,file:`leg-b87406b`}]},{sound:`u`,show:`u`,phoneme:`uh-596fb8`,lesson:`u-says-uh-as-in-umbrella-9a76b381`,words:[{word:`umbrella`,file:`umbrella-33e88789`,emoji:`☂️`},{word:`up`,file:`up-596fa0`,emoji:`⬆️`},{word:`us`,file:`us-596fa3`},{word:`bug`,file:`bug-b874975`,emoji:`🐞`},{word:`mud`,file:`mud-b874639`}]},{sound:`r`,show:`r`,phoneme:`rrr-b878917`,lesson:`r-says-rrr-as-in-robot-3e6c1a81`,words:[{word:`frog`,file:`frog-7c6e3bb9`,emoji:`🐸`},{word:`crab`,file:`crab-7c70efd7`,emoji:`🦀`},{word:`drum`,file:`drum-7c6b102b`,emoji:`🥁`},{word:`tree`,file:`tree-7c735023`,emoji:`🌳`}]},{sound:`h`,show:`h`,phoneme:`huh-b875270`,lesson:`h-says-huh-as-in-hat-1f5751e5`,words:[{word:`hat`,file:`hat-b8750f8`,emoji:`🎩`},{word:`hen`,file:`hen-b875066`,emoji:`🐔`},{word:`hug`,file:`hug-b87527f`,emoji:`🤗`},{word:`hut`,file:`hut-b87526c`},{word:`hand`,file:`hand-7c716d46`,emoji:`✋`}]},{sound:`b`,show:`b`,phoneme:`buh-b87497a`,lesson:`b-says-buh-as-in-ball-5b1aac5b`,words:[{word:`ball`,file:`ball-7c704546`,emoji:`⚽`},{word:`bat`,file:`bat-b8747f2`},{word:`bed`,file:`bed-b874766`,emoji:`🛏️`},{word:`big`,file:`big-b8748e9`},{word:`bus`,file:`bus-b874961`,emoji:`🚌`}]},{sound:`f`,show:`f`,phoneme:`fff-b873683`,lesson:`f-says-fff-as-in-fish-ef59cd51`,words:[{word:`fish`,file:`fish-7c6e3771`,emoji:`🐟`},{word:`fan`,file:`fan-b8736ec`},{word:`fun`,file:`fun-b873978`},{word:`fox`,file:`fox-b8737b4`,emoji:`🦊`},{word:`fast`,file:`fast-7c6e1565`}]},{sound:`l`,show:`l`,phoneme:`lll-b873f49`,lesson:`l-says-lll-as-in-lion-28e77101`,words:[{word:`lion`,file:`lion-7c6f1ca1`,emoji:`🦁`},{word:`leg`,file:`leg-b87406b`},{word:`lip`,file:`lip-b873ef0`,emoji:`👄`},{word:`log`,file:`log-b873f21`},{word:`lamp`,file:`lamp-7c6f3cf5`,emoji:`💡`}]},{sound:`j`,show:`j`,phoneme:`juh-b876b72`,lesson:`j-says-juh-as-in-jam-2e11455e`,words:[{word:`jam`,file:`jam-b8769e3`},{word:`jet`,file:`jet-b87697e`,emoji:`✈️`},{word:`jog`,file:`jog-b8767a7`},{word:`jump`,file:`jump-7c74da27`}]},{sound:`v`,show:`v`,phoneme:`vvv-b877893`,lesson:`v-says-vvv-as-in-van-ff713e9c`,words:[{word:`van`,file:`van-b877afc`,emoji:`🚐`},{word:`vet`,file:`vet-b877b62`}]},{sound:`w`,show:`w`,phoneme:`wuh-b877d2f`,lesson:`w-says-wuh-as-in-whale-a3fdd82f`,words:[{word:`web`,file:`web-b877f35`,emoji:`🕸️`},{word:`wax`,file:`wax-b877eab`},{word:`swim`,file:`swim-7c793a05`,emoji:`🏊`}]},{sound:`x`,show:`x`,phoneme:`ks-596ffd`,lesson:`x-says-ks-as-in-fox-12743034`,words:[{word:`fox`,file:`fox-b8737b4`,emoji:`🦊`},{word:`box`,file:`box-b8747b0`,emoji:`📦`},{word:`six`,file:`six-b8790a7`,emoji:`6️⃣`},{word:`wax`,file:`wax-b877eab`}]},{sound:`y`,show:`y`,phoneme:`yuh-b879621`,lesson:`y-says-yuh-as-in-yo-yo-4d7b3af5`,words:[]},{sound:`z`,show:`z`,phoneme:`zzz-b87aa1f`,lesson:`z-says-zzz-as-in-zebra-549a77ab`,words:[]},{sound:`qu`,show:`qu`,phoneme:`kwuh-7c755c84`,lesson:`q-says-kwuh-as-in-queen-490ce59f`,words:[]},{sound:`sh`,show:`sh`,phoneme:`shh-b8790d6`,lesson:`sh-says-shh-as-in-ship-3bbd438f`,words:[{word:`fish`,file:`fish-7c6e3771`,emoji:`🐟`},{word:`dish`,file:`dish-7c6afe33`}]},{sound:`ch`,show:`ch`,phoneme:`chuh-7c70e853`,lesson:`ch-says-chuh-as-in-cheese-d3968105`,words:[{word:`cheese`,file:`cheese-5c43c078`,emoji:`🧀`},{word:`chin`,file:`chin-7c70e5c9`},{word:`chip`,file:`chip-7c70e5d7`},{word:`chat`,file:`chat-7c70e6db`}]},{sound:`th`,show:`th`,phoneme:`thh-b8762d1`,lesson:`th-says-thh-as-in-thumb-6af5ecb`,words:[{word:`thumb`,file:`thumb-aeb4023`,emoji:`👍`},{word:`thin`,file:`thin-7c73bcbe`},{word:`bath`,file:`bath-7c70465a`,emoji:`🛁`},{word:`moth`,file:`moth-7c6fc23b`}]},{sound:`ee`,show:`ee`,phoneme:`ee-596da5`,lesson:`ee-says-ee-as-in-bee-6211e447`,words:[{word:`bee`,file:`bee-b874767`,emoji:`🐝`},{word:`tree`,file:`tree-7c735023`,emoji:`🌳`},{word:`cheese`,file:`cheese-5c43c078`,emoji:`🧀`}]},{sound:`oo`,show:`oo`,phoneme:`oo-596f65`,lesson:`oo-says-oo-as-in-moon-8c5d4d26`,words:[{word:`moon`,file:`moon-7c6fc086`,emoji:`🌙`},{word:`cookie`,file:`cookie-5c0c5361`,emoji:`🍪`}]},{sound:`ai`,show:`ai`,phoneme:`ay-596e3d`,lesson:`ai-says-ay-as-in-rain-f4c1c8a1`,words:[]},{sound:`oa`,show:`oa`,phoneme:`oh-596f62`,lesson:`oa-says-oh-as-in-boat-531e2b14`,words:[{word:`boat`,file:`boat-7c703cbd`,emoji:`⛵`},{word:`goat`,file:`goat-7c6ec998`,emoji:`🐐`}]}]},c=`
  #st-panel {
    position: fixed; inset: 0; z-index: 99999; overflow-y: auto;
    background: linear-gradient(#ef6c00, #ffe0b2);
    font-family: 'Comic Sans MS', 'Segoe UI', system-ui, sans-serif;
    padding: 28px 20px 60px;
    box-sizing: border-box;
  }
  #st-panel * { box-sizing: border-box; }
  .st-header { text-align: center; margin-bottom: 22px; }
  .st-header h1 {
    font-size: 34px; color: #fff; margin: 0 0 10px;
    text-shadow: 0 3px 8px rgba(0,0,0,.25);
  }
  .st-subtitle {
    max-width: 720px; margin: 0 auto; font-size: 18px; line-height: 1.5;
    color: #5a2e00; background: #fff; border-radius: 16px; padding: 16px 20px;
    box-shadow: 0 4px 14px rgba(0,0,0,.15);
  }
  .st-mic-note {
    max-width: 720px; margin: 14px auto 0; font-size: 16px; color: #7a3c00;
    background: #fff3e0; border: 2px solid #ffb74d; border-radius: 12px;
    padding: 10px 16px; text-align: center;
  }
  .st-list {
    max-width: 900px; margin: 26px auto 0; display: flex;
    flex-direction: column; gap: 14px;
  }
  .st-row {
    background: #fff; border-radius: 16px; padding: 14px 20px;
    box-shadow: 0 4px 14px rgba(0,0,0,.15);
    display: flex; align-items: center; gap: 16px; flex-wrap: wrap;
  }
  /* our buttons set their own display, which would defeat the hidden
     attribute — this puts hidden back in charge */
  #st-panel [hidden] { display: none !important; }
  .st-letter {
    font-size: 40px; font-weight: bold; color: #5a2e00;
    min-width: 66px; text-align: center;
  }
  .st-btn {
    font-size: 18px; padding: 10px 16px; border-radius: 12px; border: none;
    cursor: pointer; background: #ffe0b2; color: #5a2e00; user-select: none;
    display: flex; align-items: center; gap: 6px;
  }
  .st-btn:hover { background: #ffcc80; }
  .st-btn.st-record { background: #ef6c00; color: #fff; }
  .st-btn.st-record:hover { background: #e05f00; }
  .st-btn.st-recording { background: #c62828; color: #fff; }
  .st-btn.st-recording:hover { background: #b71c1c; }
  .st-dot {
    width: 10px; height: 10px; border-radius: 50%; background: #fff;
    animation: st-pulse 1s infinite ease-in-out;
  }
  @keyframes st-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .25; } }
  .st-badge {
    font-size: 15px; background: #e8f5e9; color: #2e7d32; border-radius: 10px;
    padding: 6px 12px; font-weight: bold;
  }
  .st-original {
    font-size: 15px; padding: 6px 12px;
  }
  .st-spacer { flex: 1 1 auto; min-width: 8px; }
  .st-done-wrap { text-align: center; margin-top: 30px; }
  #st-done {
    font-size: 26px; padding: 16px 44px; border-radius: 22px; border: none;
    cursor: pointer; background: #43a047; color: #fff;
    box-shadow: 0 5px 16px rgba(0,0,0,.25); user-select: none;
  }
  #st-done:hover { background: #388e3c; }
`;function l(e){let t=document.createElement(`style`);t.textContent=c;let i=document.createElement(`div`);i.id=`st-panel`,i.innerHTML=`
    <div class="st-header">
      <h1>🎙️ Sound Studio — Grown-Ups Only</h1>
      <div class="st-subtitle">Letter sounds must be SHORT and CLEAN — say 'sss', 'mmm', 't' — never 'suh', 'muh', 'tuh'. No 'uh' on the end! Listen to each sound. If it has an 'uh' tacked on, re-record it in your own voice.</div>
      <div class="st-mic-note" id="st-mic-note" hidden>Microphone not available — check the browser's mic permission (the little icon near the address bar)</div>
    </div>
    <div class="st-list" id="st-list"></div>
    <div class="st-done-wrap"><button id="st-done">✅ Done</button></div>
  `,document.head.appendChild(t),document.body.appendChild(i);let l=i.querySelector(`#st-list`),u=i.querySelector(`#st-mic-note`),d=null,f=`unknown`;for(let e of s.sounds)l.appendChild(p(e));function p(e){let t=document.createElement(`div`);t.className=`st-row`,t.innerHTML=`
      <div class="st-letter">${e.show}</div>
      <button class="st-btn st-play-sound">▶️ Sound</button>
      <button class="st-btn st-play-lesson">📖 Lesson</button>
      <button class="st-btn st-record">🎙️ Record</button>
      <span class="st-spacer"></span>
      <span class="st-badge" hidden>🗣️ your voice</span>
      <button class="st-btn st-original" hidden>↩️ Original</button>
    `;let i=t.querySelector(`.st-play-sound`),s=t.querySelector(`.st-play-lesson`),c=t.querySelector(`.st-record`),l=t.querySelector(`.st-badge`),p=t.querySelector(`.st-original`);i.addEventListener(`click`,()=>a(e.phoneme)),s.addEventListener(`click`,()=>a(e.lesson));async function m(){let t=!!await n(e.phoneme);l.hidden=!t,p.hidden=!t}p.addEventListener(`click`,async()=>{await r(e.phoneme,null),o(e.phoneme),await m()});let h=null,g=[],_=!1;return c.addEventListener(`click`,async()=>{if(_){h.stop();return}if(f===`unknown`)try{d=await navigator.mediaDevices.getUserMedia({audio:!0}),f=`ready`}catch{f=`unavailable`,u.hidden=!1;return}if(f===`unavailable`){u.hidden=!1;return}g=[];let t=MediaRecorder.isTypeSupported(`audio/webm`)?{mimeType:`audio/webm`}:{};h=new MediaRecorder(d,t),h.addEventListener(`dataavailable`,e=>{e.data&&e.data.size>0&&g.push(e.data)}),h.addEventListener(`stop`,async()=>{_=!1,c.classList.remove(`st-recording`),c.innerHTML=`🎙️ Record`;for(let e of d.getTracks())e.stop();d=null,f=`unknown`;let t=new Blob(g,{type:h.mimeType});await r(e.phoneme,t),o(e.phoneme),await m(),await a(e.phoneme)}),h.start(),_=!0,c.classList.add(`st-recording`),c.innerHTML=`<span class="st-dot"></span> ⏹ Stop`}),m(),t}i.querySelector(`#st-done`).addEventListener(`click`,()=>{i.remove(),t.remove(),e()})}export{s as n,a as r,l as t};