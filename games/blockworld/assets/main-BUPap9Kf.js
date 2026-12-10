import{n as e,t}from"./profile-NrQ0-OeF.js";import{n,r,t as i}from"./studio-DcYaO4Db.js";var a={_comment:`The gentle placement check, as data. Three stages, easiest first: knowing letters, hearing first sounds, reading whole words. Each item: 'answer' plus the choices shown ('options'). 'say' is spoken aloud with the computer voice (whole words and letter NAMES only — never letter sounds). To change the check, edit here — no code.`,stages:[{id:`letters`,label:`Knowing letters`,say:`Touch the letter {answer}!`,items:[{answer:`s`,options:[`s`,`m`,`t`]},{answer:`a`,options:[`o`,`a`,`e`]},{answer:`p`,options:[`b`,`d`,`p`]}]},{id:`sounds`,label:`Hearing first sounds`,say:`Which letter does {word} start with?`,items:[{word:`sun`,emoji:`🌞`,answer:`s`,options:[`s`,`b`,`t`]},{word:`moon`,emoji:`🌙`,answer:`m`,options:[`c`,`m`,`f`]},{word:`dog`,emoji:`🐶`,answer:`d`,options:[`d`,`p`,`n`]}]},{id:`words`,label:`Reading little words`,say:`Read the word, then touch its picture!`,items:[{word:`cat`,answer:`🐱`,options:[`🐱`,`🌞`,`🛏️`]},{word:`bug`,answer:`🐞`,options:[`🍎`,`🐞`,`🚗`]},{word:`map`,answer:`🗺️`,options:[`🗺️`,`🐟`,`🎩`]}]}]};function o(e){let t=new SpeechSynthesisUtterance(e);return t.rate=.85,t.pitch=1.05,t}function s(e){try{speechSynthesis.cancel(),speechSynthesis.speak(o(e))}catch{}}function c(e){return new Promise(t=>{let n=!1,r=()=>{n||(n=!0,t())};try{speechSynthesis.cancel();let t=o(e);t.onend=r,t.onerror=r,speechSynthesis.speak(t),setTimeout(r,600+e.length*350)}catch{r()}})}function l(){try{speechSynthesis.cancel()}catch{}}var u=`
  #pl-stage {
    position: fixed; inset: 0; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 30px;
    background: linear-gradient(#ef6c00, #ffe0b2); text-align: center;
    font-family: 'Comic Sans MS', 'Segoe UI', system-ui, sans-serif;
  }
  #pl-prompt {
    display: flex; align-items: center; gap: 18px; min-height: 110px;
  }
  #pl-word { font-size: 64px; color: #7a3c00; font-weight: bold; letter-spacing: 4px; }
  #pl-emoji { font-size: 90px; }
  #pl-speak {
    font-size: 40px; background: #fff; border-radius: 50%; width: 76px; height: 76px;
    display: flex; align-items: center; justify-content: center; cursor: pointer;
    box-shadow: 0 4px 12px rgba(0,0,0,.2); user-select: none;
  }
  #pl-options { display: flex; gap: 22px; }
  .pl-tile {
    width: 130px; height: 130px; border-radius: 26px; background: #fff;
    display: flex; align-items: center; justify-content: center;
    font-size: 76px; color: #4a2a00; cursor: pointer; user-select: none;
    box-shadow: 0 6px 18px rgba(0,0,0,.22); transition: transform .1s;
  }
  .pl-tile:hover { transform: scale(1.06); }
  #pl-big {
    font-size: 40px; color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,.25);
    max-width: 600px; line-height: 1.4;
  }
  #pl-go {
    padding: 20px 48px; border-radius: 24px; font-size: 34px; cursor: pointer;
    background: #43a047; color: #fff; user-select: none;
    box-shadow: 0 5px 16px rgba(0,0,0,.25);
  }
  .pl-star { position: fixed; font-size: 60px; pointer-events: none; transition: all .7s ease-out; }
`;function d(t){let n=document.createElement(`style`);n.textContent=u,document.head.appendChild(n);let r=document.createElement(`div`);r.id=`pl-stage`,document.body.appendChild(r);let i=a.stages,o=0,c=0,l=0,d=0,f={};r.innerHTML=`
    <div id="pl-big">Let's play a quick letter game together! 🎈</div>
    <div id="pl-go">▶ Let's go!</div>`,r.querySelector(`#pl-go`).addEventListener(`click`,()=>{s(`Let's play a letter game!`),setTimeout(m,900)});function p(e,t){return e.say.replace(`{answer}`,t.answer).replace(`{word}`,t.word||``)}function m(){let e=i[o],t=e.items[c],n=e.id===`words`;r.innerHTML=`
      <div id="pl-prompt">
        <div id="pl-speak">🔊</div>
        ${t.emoji?`<div id="pl-emoji">${t.emoji}</div>`:``}
        ${n?`<div id="pl-word">${t.word}</div>`:``}
      </div>
      <div id="pl-options"></div>`;let a=()=>s(p(e,t));r.querySelector(`#pl-speak`).addEventListener(`click`,a),a();let l=r.querySelector(`#pl-options`);for(let e of t.options){let n=document.createElement(`div`);n.className=`pl-tile`,n.textContent=e,n.addEventListener(`click`,()=>h(e===t.answer,n)),l.appendChild(n)}}function h(e,t){let n=i[o];if(f[n.id]=f[n.id]||{right:0,tried:0},f[n.id].tried++,e?(f[n.id].right++,d++,g(t),s(`Yes!`)):(l++,s(`Let's look at another one!`)),l>=2)return setTimeout(()=>_(n.id),900);if(c++,c>=n.items.length&&(o++,c=0,l=0,d=0,o>=i.length))return setTimeout(()=>_(`reader`),900);setTimeout(m,1100)}function g(e){let t=e.getBoundingClientRect();for(let e=0;e<5;e++){let e=document.createElement(`div`);e.className=`pl-star`,e.textContent=`⭐`,e.style.left=t.left+t.width/2+`px`,e.style.top=t.top+`px`,document.body.appendChild(e),requestAnimationFrame(()=>{e.style.left=t.left+t.width/2+(Math.random()-.5)*300+`px`,e.style.top=t.top-120-Math.random()*120+`px`,e.style.opacity=`0`}),setTimeout(()=>e.remove(),800)}}async function _(n){await e(e=>{e.reading.placementDone=!0,e.reading.placement={level:n,results:f,when:new Date().toISOString()}}),r.innerHTML=`
      <div style="font-size:100px">🌟</div>
      <div id="pl-big">All done — that was great!<br>Your reading adventure starts in just the right spot.</div>
      <div id="pl-go">▶ Okay!</div>`,s(`All done! That was great!`),r.querySelector(`#pl-go`).addEventListener(`click`,()=>{r.remove(),t()})}}var f={_comment:`Settings for the lesson loop (Section E). 'sightWords' = one 'just know it' word per lesson, in order — lesson 1 gets the first, lesson 2 the second, and so on (they wrap around if there are more lessons than words). 'startAt' = which sound his FIRST lesson opens on, based on where the placement check stopped. 'listenOnly' = words from phonics.json that don't sound out letter-by-letter (silent e, tricky vowels) — these get a tap-to-hear tile instead of the blending slider. Edit freely; no code needed.`,sightWords:`I.a.the.to.is.my.we.he.no.go.and.me.she.you.see.was.said.of.for.are.they.one.two.come.here.look.little.play.down.away.funny.where.yellow`.split(`.`),startAt:{letters:`s`,sounds:`s`,words:`s`,reader:`sh`},listenOnly:[`turtle`,`apple`,`umbrella`,`lion`,`cookie`,`cheese`,`kite`,`ball`,`thumb`]},p={_comment:`Tiny 'book lines' for the reader: after he learns a sound, he gets the short sentences listed under that sound. A line may only use sounds already taught (in phonics.json order, up to and including that sound) plus sight words already taught (lesson.json 'sightWords', same order) — so every line is honestly readable the moment he reaches it. Add or change lines freely: each one is just the text plus one emoji that pictures it. The first two sounds are empty because nothing readable exists yet.`,lines:{s:[],a:[],t:[{text:`I sat.`,emoji:`🧒`},{text:`Sat, sat, sat!`,emoji:`🪑`}],p:[{text:`Pat sat.`,emoji:`🧒`},{text:`Tap, tap, tap!`,emoji:`👏`}],i:[{text:`Sit, Pip, sit!`,emoji:`🐕`},{text:`It is a pit.`,emoji:`🕳️`}],n:[{text:`Pip is in a tin.`,emoji:`🐱🥫`},{text:`Nan sat in a pan.`,emoji:`🍳`}],m:[{text:`I am Sam.`,emoji:`🙋`},{text:`Nap, Tim, nap!`,emoji:`😴`}],d:[{text:`Dad did it!`,emoji:`🙌`},{text:`Dip it in, Dan!`,emoji:`🍟`}],g:[{text:`Dig, Dan, dig!`,emoji:`⛏️`},{text:`A pig sat in a pan.`,emoji:`🐷🍳`}],o:[{text:`Stop, dog, stop!`,emoji:`🐶🛑`},{text:`The dog sat on Tom.`,emoji:`🐶😂`},{text:`Mom got a mop.`,emoji:`🧹`}],c:[{text:`The cat sat on the cot.`,emoji:`🐱`},{text:`Can a cat mop? No!`,emoji:`🐱🧹`},{text:`A cat and a dog.`,emoji:`🐱🐶`}],k:[{text:`Kick it, Kim!`,emoji:`⚽`},{text:`Tick tock, tick tock.`,emoji:`⏰`}],e:[{text:`Get the egg, Meg!`,emoji:`🥚`},{text:`Ted got a pet.`,emoji:`🐶`},{text:`Ten men in a tent.`,emoji:`⛺`}],u:[{text:`The pup dug in the mud.`,emoji:`🐶`},{text:`A duck got stuck!`,emoji:`🦆`},{text:`Sit up, pup!`,emoji:`🐕`}],r:[{text:`Run, rat, run!`,emoji:`🐀`},{text:`The truck is stuck in mud.`,emoji:`🚛`},{text:`Tap the drum, Tim!`,emoji:`🥁`}],h:[{text:`The hen is in a hut.`,emoji:`🐔`},{text:`Hot dog! Hot dog!`,emoji:`🌭`},{text:`Hop, Dad, hop!`,emoji:`🐰`}],b:[{text:`A bug is in my bed!`,emoji:`🐞🛏️`},{text:`Ben is on the big bus.`,emoji:`🚌`},{text:`Bob the crab can nip.`,emoji:`🦀`}],f:[{text:`Fred fed the frog.`,emoji:`🐸`},{text:`Huff and puff and huff!`,emoji:`🐺`},{text:`A muffin! Fun!`,emoji:`🧁`}],l:[{text:`The frog sat on a log.`,emoji:`🐸🪵`},{text:`Clap, clap, clap!`,emoji:`👏`},{text:`Milk for the cat!`,emoji:`🥛🐱`}],j:[{text:`Jump, Jim, jump!`,emoji:`🦘`},{text:`Jam on a hot bun.`,emoji:`🍓`},{text:`The jet is red.`,emoji:`✈️`}],v:[{text:`Vic is in the van.`,emoji:`🚐`},{text:`Ben is at the vet.`,emoji:`🩺`}],w:[{text:`The dog is wet!`,emoji:`🐶💦`},{text:`We can swim.`,emoji:`🏊`},{text:`Wag, dog, wag!`,emoji:`🐕`}],x:[{text:`A fox is in the box.`,emoji:`🦊📦`},{text:`Max can fix it!`,emoji:`🔧`},{text:`Six eggs in a box.`,emoji:`🥚`}],y:[{text:`Yum! Jam and a bun.`,emoji:`🍓`},{text:`Yuck! A bug in my cup!`,emoji:`🐛☕`},{text:`Yes, yes, yes!`,emoji:`🙌`}],z:[{text:`Buzz, buzz! A bug!`,emoji:`🐝`},{text:`Zip it up, Zack!`,emoji:`🧥`},{text:`Zig, zag, zig, zag!`,emoji:`↔️`}],qu:[{text:`Quack, quack, quack!`,emoji:`🦆`},{text:`Look! A quick fox!`,emoji:`🦊`},{text:`The duck can quack.`,emoji:`🦆`}],sh:[{text:`A fish in a dish!`,emoji:`🐟🍽️`},{text:`Hush, little pup, hush.`,emoji:`🤫🐶`},{text:`Splash! I am wet!`,emoji:`💦`}],ch:[{text:`Munch, munch, munch!`,emoji:`🍪`},{text:`A chick and a hen.`,emoji:`🐤🐔`},{text:`Chips for lunch!`,emoji:`🍟`}],th:[{text:`That is my hat!`,emoji:`🎩`},{text:`A bath for the dog.`,emoji:`🛁🐶`},{text:`Thud! Ben fell down.`,emoji:`😅`}],ee:[{text:`A bee in a tree.`,emoji:`🐝🌳`},{text:`Three green sheep.`,emoji:`🐑`},{text:`Beep beep! A red jeep!`,emoji:`🚙`}],oo:[{text:`Zoom to the moon!`,emoji:`🚀🌙`},{text:`Moo! Moo! Moo!`,emoji:`🐄`},{text:`Boo! I got you!`,emoji:`👻`}],ai:[{text:`A snail in the rain.`,emoji:`🐌🌧️`},{text:`Wait for the train!`,emoji:`🚂`},{text:`Where is my paint?`,emoji:`🎨`}],oa:[{text:`A goat in a boat!`,emoji:`🐐⛵`},{text:`A toad on the road.`,emoji:`🐸`},{text:`Toast and jam! Yum!`,emoji:`🍞`}]}},m=!1,h=`
  .bs { display: flex; flex-direction: column; align-items: center; gap: 22px; user-select: none; touch-action: none; }
  .bs-row { display: flex; gap: var(--bs-gap, 26px); transition: gap .35s cubic-bezier(.2,1.4,.4,1); }
  .bs-seg {
    min-width: 62px; padding: 6px 12px; border-radius: 18px; background: rgba(255,255,255,.85);
    font-size: var(--bs-font, 78px); font-weight: bold; color: #4a2a00; line-height: 1.1;
    text-align: center; box-shadow: 0 5px 14px rgba(0,0,0,.15);
    transition: transform .18s, background .18s, color .18s;
  }
  .bs-seg.lit { transform: scale(1.14) translateY(-8px); color: #fff; }
  .bs-blue .bs-seg.lit { background: #1e88e5; }
  .bs-orange .bs-seg.lit { background: #fb8c00; }
  .bs-track {
    position: relative; height: 34px; border-radius: 17px; width: var(--bs-width, 480px);
    background: rgba(255,255,255,.55); box-shadow: inset 0 3px 8px rgba(0,0,0,.15);
    cursor: grab;
  }
  .bs-blue .bs-track { border: 4px solid #1e88e5; }
  .bs-orange .bs-track { border: 4px solid #fb8c00; }
  .bs-fill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 17px; width: 0; opacity: .45; }
  .bs-blue .bs-fill { background: #64b5f6; }
  .bs-orange .bs-fill { background: #ffb74d; }
  .bs-knob {
    position: absolute; top: 50%; left: 0; width: 76px; height: 76px; margin: -38px 0 0 -38px;
    border-radius: 50%; background: #fff; display: flex; align-items: center; justify-content: center;
    font-size: 40px; box-shadow: 0 6px 16px rgba(0,0,0,.28); cursor: grab;
  }
  .bs-blue .bs-knob { border: 5px solid #1e88e5; }
  .bs-orange .bs-knob { border: 5px solid #fb8c00; }
  .bs-knob.gliding { transition: left .55s ease-in-out; }
  .bs.snapped .bs-row { --bs-gap: 0px; }
  .bs.snapped .bs-seg { background: rgba(255,255,255,.95); color: #4a2a00; transform: none; border-radius: 0; box-shadow: none; }
  .bs.snapped .bs-seg:first-child { border-radius: 18px 0 0 18px; }
  .bs.snapped .bs-seg:last-child { border-radius: 0 18px 18px 0; }
  .bs.snapped.keep-gaps .bs-row { --bs-gap: 26px; }
  .bs.snapped.keep-gaps .bs-seg { border-radius: 18px; }
  .bs.snapped .bs-row { animation: bs-bounce .5s cubic-bezier(.2,1.6,.4,1); }
  @keyframes bs-bounce { 0% { transform: scale(1); } 40% { transform: scale(1.12); } 100% { transform: scale(1); } }
  .bs.idle .bs-track, .bs.idle .bs-knob { cursor: default; }
`,g=.96;function _(e,{pieces:t,color:n=`blue`,snapTogether:r=!0,onEnter:i,onFinish:a}){if(!m){let e=document.createElement(`style`);e.textContent=h,document.head.appendChild(e),m=!0}let o=document.createElement(`div`);o.className=`bs bs-`+n+` idle`+(r?``:` keep-gaps`);let s=document.createElement(`div`);s.className=`bs-row`;let c=t.map(e=>{let t=document.createElement(`div`);return t.className=`bs-seg`,t.textContent=e,s.appendChild(t),t}),l=document.createElement(`div`);l.className=`bs-track`;let u=document.createElement(`div`);u.className=`bs-fill`;let d=document.createElement(`div`);d.className=`bs-knob`,d.textContent=`👉`,l.append(u,d),o.append(s,l),e.appendChild(o);let f=t.join(``).length;(t.length>4||f>12)&&o.style.setProperty(`--bs-font`,t.length>4?`40px`:`58px`);let p=Math.min(window.innerWidth*.9,Math.max(300,t.length*120));o.style.setProperty(`--bs-width`,p+`px`);let _=`idle`,v=0,y=-1;function b(e){return Math.min(t.length-1,Math.floor(e*t.length))}function x(e){e!==y&&(c.forEach((t,n)=>t.classList.toggle(`lit`,n===e)),y=e)}function S(e,t=!1){v=Math.max(0,Math.min(1,e)),d.classList.toggle(`gliding`,t),d.style.left=v*100+`%`,u.style.width=v*100+`%`}function C(){_=`done`,o.classList.remove(`idle`),S(1),c.forEach(e=>e.classList.remove(`lit`)),y=-1,o.classList.add(`snapped`)}let w=!1;function T(e){let t=l.getBoundingClientRect();S((e-t.left)/t.width);let n=b(v);n!==y&&(x(n),i&&i(n))}function E(){_===`turn`&&v>=g&&(w=!1,C(),a&&a())}l.addEventListener(`pointerdown`,e=>{if(_===`turn`){w=!0;try{l.setPointerCapture(e.pointerId)}catch{}T(e.clientX),E()}}),l.addEventListener(`pointermove`,e=>{!w||_!==`turn`||(T(e.clientX),E())});let D=()=>{w&&=!1};l.addEventListener(`pointerup`,D),l.addEventListener(`pointercancel`,D),l.addEventListener(`lostpointercapture`,D);let O=e=>new Promise(t=>setTimeout(t,e));return{root:o,pieces:t,async demo(e){_=`demo`,o.classList.remove(`snapped`,`idle`),S(0,!1),await O(150);for(let n=0;n<t.length;n++){if(_!==`demo`||(S((n+.5)/t.length,!0),x(n),await O(380),_!==`demo`))return;await e(n),await O(120)}_===`demo`&&(S(1,!0),await O(400),_===`demo`&&C())},async sweep(e){_=`demo`,o.classList.remove(`snapped`,`idle`),S(0,!1),await O(150),d.style.transition=`left 1.6s linear`,u.style.transition=`width 1.6s linear`,S(1),c.forEach(e=>e.classList.add(`lit`)),await e(),await O(300),d.style.transition=``,u.style.transition=``,_===`demo`&&C()},reset(){_=`turn`,o.classList.remove(`snapped`,`idle`),d.style.transition=``,u.style.transition=``,c.forEach(e=>e.classList.remove(`lit`)),y=-1,S(0,!1)},cancel(){_=`idle`,o.classList.add(`idle`)},get isDone(){return _===`done`}}}var v=`
  #lesson {
    position: fixed; inset: 0; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 26px;
    background: linear-gradient(#ef6c00, #ffe0b2); text-align: center;
    font-family: 'Comic Sans MS', 'Segoe UI', system-ui, sans-serif;
    user-select: none;
  }
  #ls-exit {
    position: fixed; left: 14px; top: 12px; font-size: 26px; padding: 8px 16px;
    background: rgba(255,255,255,.55); border-radius: 14px; cursor: pointer; color: #7a3c00;
  }
  #ls-dots { position: fixed; top: 18px; right: 18px; display: flex; gap: 8px; }
  .ls-dot { width: 16px; height: 16px; border-radius: 50%; background: rgba(255,255,255,.5); }
  .ls-dot.done { background: #43a047; }
  .ls-dot.now { background: #fff; transform: scale(1.3); }
  .ls-big { font-size: 38px; color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,.25); max-width: 700px; line-height: 1.35; }
  .ls-small { font-size: 26px; color: #7a3c00; }
  .ls-letter {
    font-size: 150px; font-weight: bold; color: #4a2a00; background: #fff; border-radius: 40px;
    padding: 10px 50px; cursor: pointer; box-shadow: 0 8px 24px rgba(0,0,0,.2); line-height: 1.1;
    transition: transform .1s;
  }
  .ls-letter:active { transform: scale(.96); }
  .ls-emoji { font-size: 96px; line-height: 1; }
  .ls-word { font-size: 84px; font-weight: bold; color: #4a2a00; background: rgba(255,255,255,.9); border-radius: 26px; padding: 10px 40px; }
  .ls-buttons { display: flex; gap: 26px; align-items: center; min-height: 96px; }
  .ls-btn {
    padding: 18px 44px; border-radius: 24px; font-size: 34px; cursor: pointer; color: #fff;
    background: #43a047; box-shadow: 0 5px 16px rgba(0,0,0,.25); transition: transform .1s, opacity .3s;
  }
  .ls-btn:active { transform: scale(.97); }
  .ls-btn.hidden { opacity: 0; pointer-events: none; }
  .ls-round {
    width: 84px; height: 84px; border-radius: 50%; background: #fff; font-size: 44px;
    display: flex; align-items: center; justify-content: center; cursor: pointer;
    box-shadow: 0 4px 12px rgba(0,0,0,.2);
  }
  .ls-pic {
    width: 190px; height: 190px; border-radius: 30px; background: #fff; font-size: 120px;
    display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 24px rgba(0,0,0,.2);
    transition: transform .5s cubic-bezier(.2,1.5,.4,1);
  }
  .ls-pic.hidden-pic { background: #ffcc80; color: #fff; font-size: 100px; }
  .ls-pic.reveal { transform: scale(1.15) rotate(-4deg); }
  .ls-star { position: fixed; font-size: 60px; pointer-events: none; transition: all .8s ease-out; }
`,y=e=>new Promise(t=>setTimeout(t,e)),b=n.sounds,x={};for(let e of b)x[e.show]=e.phoneme;var S=Object.keys(x).sort((e,t)=>t.length-e.length);function C(e){let t=e.toLowerCase(),n=[],r=0;for(;r<t.length;){let i=S.find(e=>t.startsWith(e,r));if(!i)return null;let a=e.slice(r,r+i.length);r+=i.length,i.length===1&&t[r]===i&&(a+=e[r],r++),n.push({text:a,clip:x[i]})}return t.length>2&&t.endsWith(`e`)&&!/[aeiou]e$/.test(t)?null:n}function w(e){let t=e.reading.placement&&e.reading.placement.level,n=f.startAt[t]||b[0].show,r=Math.max(0,b.findIndex(e=>e.show===n)),i=t=>e.reading.sounds[t.show]&&e.reading.sounds[t.show].learned;for(let e=r;e<b.length;e++)if(!i(b[e]))return e;for(let e=0;e<r;e++)if(!i(b[e]))return e;return Math.floor(Math.random()*b.length)}function T(e){let t=b[e],n=[{type:`sound`,entry:t}];for(let e of t.words.slice(0,4)){let t=f.listenOnly.includes(e.word)?null:C(e.word);n.push({type:`word`,word:e,pieces:t})}let r=f.sightWords[e%f.sightWords.length];r&&n.push({type:`sight`,word:r});let i=p.lines&&p.lines[t.show]||[];return i.length&&n.push({type:`book`,line:i[Math.floor(Math.random()*i.length)]}),n}async function E(){let e=await t(),n=e.reading.currentLesson;return n&&b[n.index]?{entry:b[n.index],resuming:!0}:{entry:b[w(e)],resuming:!1}}async function D(n){let i=await t(),a=i.reading.currentLesson,o=a&&b[a.index]?a.index:w(i),u=!!(a&&b[a.index]),d=u?Math.min(a.step,99):0,f=T(o);d>=f.length&&(d=0);let p=b[o],m=document.createElement(`style`);m.textContent=v,document.head.appendChild(m);let h=document.createElement(`div`);h.id=`lesson`,document.body.appendChild(h);let g=null,x=null;async function S(){await e(e=>{e.reading.currentLesson={index:o,step:d,when:new Date().toISOString()}})}function C(){l(),x&&x.cancel(),clearTimeout(g),h.remove(),m.remove(),n()}h.innerHTML=`
    <div class="ls-big">${u?`Let's keep going with`:`Today's sound is`}</div>
    <div class="ls-letter">${p.show}</div>
    <div class="ls-btn" id="ls-go">▶ Let's go!</div>`,h.querySelector(`#ls-go`).addEventListener(`click`,async()=>{await S(),O()});function E(e){let t=f.map((e,t)=>`<div class="ls-dot ${t<d?`done`:``} ${t===d?`now`:``}"></div>`).join(``);h.innerHTML=`<div id="ls-exit">⬅</div><div id="ls-dots">${t}</div>${e}`,h.querySelector(`#ls-exit`).addEventListener(`click`,C)}function D(e){let t=h.querySelector(`#ls-next`);e||(g=setTimeout(()=>t.classList.remove(`hidden`),25e3)),t.addEventListener(`click`,async()=>{if(l(),x&&x.cancel(),clearTimeout(g),d++,d>=f.length)return F();await S(),O()})}function O(){clearTimeout(g),x=null;let e=f[d];if(e.type===`sound`)return k(e);if(e.type===`word`)return e.pieces?j(e):M(e);if(e.type===`sight`)return N(e);if(e.type===`book`)return P(e)}async function k({entry:e}){E(`
      <div class="ls-big">This is the sound…</div>
      <div class="ls-letter" id="ls-tap">${e.show}</div>
      <div class="ls-small">Tap the letter to hear it again</div>
      <div class="ls-buttons">
        <div class="ls-round" id="ls-replay">🔊</div>
        <div class="ls-btn" id="ls-next">Next ➡</div>
      </div>`),h.querySelector(`#ls-tap`).addEventListener(`click`,()=>r(e.phoneme)),h.querySelector(`#ls-replay`).addEventListener(`click`,()=>r(e.lesson)),D(!0),await y(500),await r(e.lesson)}function A(e){return e.file?r(e.file):c(e.word||e)}async function j({word:e,pieces:t}){E(`
      ${e.emoji?`<div class="ls-emoji">${e.emoji}</div>`:``}
      <div class="ls-big" id="ls-say">Watch and listen…</div>
      <div id="ls-slider"></div>
      <div class="ls-buttons">
        <div class="ls-round" id="ls-replay">🔊</div>
        <div class="ls-btn hidden" id="ls-next">Next ➡</div>
      </div>`);let n=h.querySelector(`#ls-say`),i=_(h.querySelector(`#ls-slider`),{pieces:t.map(e=>e.text),color:`blue`,snapTogether:!0,onFinish:async()=>{n.textContent=e.word+`!`,I(i.root),await A(e),h.querySelector(`#ls-next`).classList.remove(`hidden`)}});x=i,D(!1);let a=async()=>{i.cancel(),l(),n.textContent=`Watch and listen…`,await i.demo(e=>r(t[e].clip)),i.isDone&&(await A(e),await y(600),i.reset(),n.textContent=`Your turn — slide it!`)};h.querySelector(`#ls-replay`).addEventListener(`click`,a),await y(400),a()}async function M({word:e}){E(`
      ${e.emoji?`<div class="ls-emoji">${e.emoji}</div>`:``}
      <div class="ls-big">A word with today's sound</div>
      <div class="ls-word" id="ls-tap">${e.word}</div>
      <div class="ls-small">Tap the word to hear it</div>
      <div class="ls-buttons">
        <div class="ls-round" id="ls-replay">🔊</div>
        <div class="ls-btn" id="ls-next">Next ➡</div>
      </div>`),h.querySelector(`#ls-tap`).addEventListener(`click`,()=>A(e)),h.querySelector(`#ls-replay`).addEventListener(`click`,()=>A(e)),D(!0),await y(400),await A(e)}async function N({word:e}){E(`
      <div class="ls-big" id="ls-say">🧡 A word to just know</div>
      <div id="ls-slider"></div>
      <div class="ls-buttons">
        <div class="ls-round" id="ls-replay">🔊</div>
        <div class="ls-btn hidden" id="ls-next">Next ➡</div>
      </div>`);let t=h.querySelector(`#ls-say`),n=_(h.querySelector(`#ls-slider`),{pieces:e.split(``),color:`orange`,snapTogether:!0,onFinish:async()=>{t.textContent=e+`!`,I(n.root),await c(e),h.querySelector(`#ls-next`).classList.remove(`hidden`)}});x=n,D(!1);let r=async()=>{n.cancel(),l(),t.textContent=`🧡 A word to just know`,await n.sweep(()=>c(e)),n.isDone&&(await y(600),n.reset(),t.textContent=`Your turn — slide it!`)};h.querySelector(`#ls-replay`).addEventListener(`click`,r),await y(400),r()}async function P({line:e}){let t=e.text.split(/\s+/);E(`
      <div class="ls-pic hidden-pic" id="ls-pic">?</div>
      <div class="ls-big" id="ls-say">Read the line to see the picture…</div>
      <div id="ls-slider"></div>
      <div class="ls-buttons">
        <div class="ls-round" id="ls-replay">🔊</div>
        <div class="ls-btn hidden" id="ls-next">Next ➡</div>
      </div>`);let n=h.querySelector(`#ls-say`),r=h.querySelector(`#ls-pic`),i=_(h.querySelector(`#ls-slider`),{pieces:t,color:`blue`,snapTogether:!1,onFinish:async()=>{r.textContent=e.emoji||`📖`,r.classList.remove(`hidden-pic`),r.classList.add(`reveal`),n.textContent=e.text,I(r),await c(e.text),h.querySelector(`#ls-next`).classList.remove(`hidden`)}});x=i,D(!1);let a=e=>e.replace(/[^\w']/g,``),o=async()=>{i.cancel(),l(),n.textContent=`Listen first…`,await i.demo(e=>c(a(t[e]))),i.isDone&&(await y(600),i.reset(),n.textContent=`Your turn — slide through the words!`)};h.querySelector(`#ls-replay`).addEventListener(`click`,o),await y(400),o()}async function F(){await e(e=>{let t=e.reading.sounds[p.show]||{};t.learned=!0,t.lessons=(t.lessons||0)+1,t.lastLesson=new Date().toISOString(),e.reading.sounds[p.show]=t,delete e.reading.currentLesson}),h.innerHTML=`
      <div style="font-size:110px">🌟</div>
      <div class="ls-big">All done! You read with <b>${p.show}</b> today.</div>
      <div class="ls-btn" id="ls-ok">▶ Okay!</div>`,s(`All done! Great reading!`),I(h.querySelector(`.ls-big`)),h.querySelector(`#ls-ok`).addEventListener(`click`,C)}function I(e){let t=e.getBoundingClientRect();for(let e=0;e<7;e++){let n=document.createElement(`div`);n.className=`ls-star`,n.textContent=[`⭐`,`🌟`,`✨`][e%3],n.style.left=t.left+t.width/2+`px`,n.style.top=t.top+t.height/2+`px`,document.body.appendChild(n),requestAnimationFrame(()=>{n.style.left=t.left+t.width/2+(Math.random()-.5)*420+`px`,n.style.top=t.top-100-Math.random()*160+`px`,n.style.opacity=`0`}),setTimeout(()=>n.remove(),900)}}}var O=`
  #read-home {
    position: fixed; inset: 0; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 24px;
    background: linear-gradient(#ef6c00, #ffe0b2);
    font-family: 'Comic Sans MS', 'Segoe UI', system-ui, sans-serif;
    text-align: center;
  }
  #read-home h1 { font-size: 48px; color: #fff; text-shadow: 0 3px 8px rgba(0,0,0,.25); margin: 0; }
  #read-home .note { font-size: 24px; color: #7a3c00; max-width: 520px; line-height: 1.5; }
  #read-home .visits { font-size: 20px; color: #9c5a1c; }
  #read-go {
    display: flex; align-items: center; gap: 22px; padding: 18px 40px 18px 24px;
    border-radius: 30px; background: #43a047; color: #fff; cursor: pointer; user-select: none;
    box-shadow: 0 6px 20px rgba(0,0,0,.25); transition: transform .1s;
  }
  #read-go:hover { transform: scale(1.03); }
  #read-go:active { transform: scale(.98); }
  #read-go .letter {
    font-size: 72px; font-weight: bold; background: #fff; color: #4a2a00;
    border-radius: 22px; padding: 4px 26px; line-height: 1.1;
  }
  #read-go .label { font-size: 34px; text-align: left; line-height: 1.25; }
  #read-go .label small { display: block; font-size: 20px; opacity: .9; }
  #read-back {
    padding: 18px 42px; border-radius: 22px; font-size: 30px; cursor: pointer;
    background: #fff; color: #ef6c00; user-select: none;
    box-shadow: 0 5px 16px rgba(0,0,0,.2);
  }
  #read-grownups {
    position: fixed; right: 14px; bottom: 12px; font-size: 15px; color: #b26a24;
    background: rgba(255,255,255,.5); border-radius: 12px; padding: 8px 12px;
    cursor: pointer; user-select: none;
  }
`;async function k(){if(!(await e(e=>{e.readVisits++})).reading.placementDone){d(()=>j());return}j()}var A=!1;async function j(){let e=await t();if(!A){let e=document.createElement(`style`);e.textContent=O,document.head.appendChild(e),A=!0}let n=document.createElement(`div`);n.id=`read-home`;let r=await E(),a=Object.values(e.reading.sounds).filter(e=>e.learned).length;n.innerHTML=`
    <h1>📖 The Reading Corner</h1>
    <div id="read-go">
      <div class="letter">${r.entry.show}</div>
      <div class="label">${r.resuming?`Keep reading!`:`Let's read!`}
        <small>${r.resuming?`We'll pick up where you left off`:`Today's sound`}</small></div>
    </div>
    <div class="visits">${a?`⭐ ${a} ${a===1?`sound`:`sounds`} met so far!`:`⭐ Your reading adventure starts here!`}</div>
    <div id="read-back">🏠 Back</div>
    <div id="read-grownups">👨‍👦 Grown-Ups — press and hold</div>
  `,document.body.appendChild(n),n.querySelector(`#read-go`).addEventListener(`click`,()=>{n.remove(),D(()=>j())}),n.querySelector(`#read-back`).addEventListener(`click`,()=>{location.hash=``,location.reload()});let o=n.querySelector(`#read-grownups`),s=null,c=()=>{s=setTimeout(()=>i(()=>{}),2e3)},l=()=>clearTimeout(s);o.addEventListener(`pointerdown`,c),o.addEventListener(`pointerup`,l),o.addEventListener(`pointerleave`,l)}export{k as startReading};