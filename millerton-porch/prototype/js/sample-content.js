/*
  sample-content.js — PROTOTYPE ONLY. Sample words and pictures so the prototype has
  something to show: today's sample Pollyanna Press edition, three earlier sample editions,
  two sample earlier letters, and three small illustrated "sample pictures" (SVG, not photos
  of anyone). The real build replaces all of this with what the family sends and curates.
*/
(function () {
  'use strict';
  var MP = window.MP = window.MP || {};

  function svgUrl(svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }

  var head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">';
  var skyDefs = '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fbfdc"/><stop offset="1" stop-color="#e8eef2"/></linearGradient></defs>';

  var snowman = svgUrl(head + skyDefs +
    '<rect width="800" height="600" fill="url(#s)"/>' +
    '<path d="M0,330 C200,300 380,320 800,290 L800,600 L0,600Z" fill="#f4f7fa"/>' +
    '<path d="M0,250 L60,180 L120,250Z M90,260 L150,170 L210,260Z M640,250 L700,160 L760,250Z" fill="#2f4a3a"/>' +
    '<path d="M60,330 h680 M60,350 h680" stroke="#7a5a3a" stroke-width="6"/>' +
    '<path d="M100,320v60 M220,320v60 M340,320v60 M460,320v60 M580,320v60 M700,320v60" stroke="#7a5a3a" stroke-width="10"/>' +
    '<circle cx="400" cy="470" r="110" fill="#fbfcfe" stroke="#d5dde6" stroke-width="4"/>' +
    '<circle cx="400" cy="320" r="78" fill="#fbfcfe" stroke="#d5dde6" stroke-width="4"/>' +
    '<circle cx="400" cy="200" r="58" fill="#fbfcfe" stroke="#d5dde6" stroke-width="4"/>' +
    '<path d="M342,180 C350,120 450,120 458,180Z" fill="#2c5aa0"/><circle cx="400" cy="118" r="18" fill="#2c5aa0"/>' +
    '<rect x="338" y="172" width="124" height="18" rx="6" fill="#3f6fb8"/>' +
    '<circle cx="380" cy="198" r="6" fill="#222"/><circle cx="420" cy="198" r="6" fill="#222"/>' +
    '<path d="M400,212 L446,222 L400,226Z" fill="#e8742c"/>' +
    '<path d="M352,262 C380,276 420,276 448,262 L452,286 C420,298 380,298 348,286Z" fill="#b8282e"/>' +
    '<path d="M430,280 l14,60 l-22,2Z" fill="#b8282e"/>' +
    '<path d="M330,310 L230,250 M246,262 l-20,-4 M470,310 L570,240 M552,252 l22,-6" stroke="#5a3a26" stroke-width="7" stroke-linecap="round"/>' +
    '<circle cx="400" cy="300" r="6" fill="#222"/><circle cx="400" cy="330" r="6" fill="#222"/><circle cx="400" cy="360" r="6" fill="#222"/>' +
    '</svg>');

  var dog = svgUrl(head + skyDefs +
    '<rect width="800" height="600" fill="url(#s)"/>' +
    '<path d="M0,360 C260,330 520,350 800,320 L800,600 L0,600Z" fill="#f4f7fa"/>' +
    '<path d="M560,330 L620,220 L680,330Z M620,330 L700,200 L780,330Z" fill="#2f4a3a"/>' +
    '<ellipse cx="380" cy="520" rx="230" ry="30" fill="#d9e1ea"/>' +
    '<path d="M220,520 C200,420 230,330 320,300 C380,280 440,300 470,350 C500,400 520,470 500,520Z" fill="#fbf8f1" stroke="#ddd4c4" stroke-width="4"/>' +
    '<path d="M450,330 C440,250 470,190 530,180 C590,172 630,210 640,250 C650,290 620,320 580,330 C540,340 480,350 450,330Z" fill="#fbf8f1" stroke="#ddd4c4" stroke-width="4"/>' +
    '<path d="M500,200 C480,220 478,260 492,290 C510,270 520,230 516,198Z" fill="#e6d6b8"/>' +
    '<circle cx="560" cy="240" r="7" fill="#2a1a10"/><path d="M628,250 q12,-2 16,8 q-4,12 -16,8 q-8,-8 0,-16z" fill="#1b1714"/>' +
    '<path d="M600,290 q20,10 40,-6" stroke="#2f241d" stroke-width="5" fill="none"/>' +
    '<path d="M400,520 v-70 M460,520 v-80" stroke="#ddd4c4" stroke-width="5"/>' +
    '<path d="M200,470 C150,440 150,380 190,360" stroke="#fbf8f1" stroke-width="40" fill="none" stroke-linecap="round"/>' +
    '<g fill="#fff"><circle cx="120" cy="120" r="5"/><circle cx="300" cy="80" r="4"/><circle cx="700" cy="140" r="5"/><circle cx="520" cy="60" r="4"/><circle cx="60" cy="260" r="4"/></g>' +
    '</svg>');

  var sled = svgUrl(head + skyDefs +
    '<rect width="800" height="600" fill="url(#s)"/>' +
    '<path d="M0,250 C200,230 500,300 800,420 L800,600 L0,600Z" fill="#f4f7fa"/>' +
    '<path d="M0,420 C300,400 600,470 800,560 L800,600 L0,600Z" fill="#e6edf4"/>' +
    '<path d="M60,250 L100,170 L140,250Z M120,252 L170,150 L220,252Z M680,380 L720,300 L760,380Z" fill="#2f4a3a"/>' +
    '<path d="M300,330 L520,400" stroke="#9fb4c8" stroke-width="3" stroke-dasharray="10 12"/>' +
    '<g transform="rotate(16 470 420)"><rect x="390" y="390" width="190" height="26" rx="6" fill="#b8282e"/>' +
    '<path d="M380,432 h210 q20,0 20,-20" stroke="#5a3a26" stroke-width="8" fill="none" stroke-linecap="round"/>' +
    '<path d="M410,416 v16 M560,416 v16" stroke="#5a3a26" stroke-width="6"/></g>' +
    '<circle cx="250" cy="120" r="44" fill="#f6e4a8" opacity="0.8"/>' +
    '</svg>');

  MP.samples = {
    pictures: [
      { url: snowman, label: 'Snowman' },
      { url: dog, label: 'Yeti in the snow' },
      { url: sled, label: 'Sled on the hill' }
    ],
    press: function (dateText) {
      return {
        sample: true,
        edition: 'Millerton edition',
        date: dateText,
        headline: 'Counting the birds, every winter since 1900',
        body: [
          'Every winter since 1900, on a single day between mid-December and early January, volunteers across the Americas set out with binoculars, notebooks and thermoses to count birds.',
          'The Christmas Bird Count began as a quiet alternative. A holiday custom of the time, the side hunt, had teams competing to shoot the most birds. The ornithologist Frank Chapman proposed counting them instead.',
          'Each count takes place inside a circle drawn on the map, and the same circles are walked year after year, sometimes by the children and grandchildren of those who walked them before. Beginners are welcome; someone experienced is usually glad to explain the difference between a junco and a sparrow.',
          'Because the records reach back so far, scientists use them to see how bird populations shift with a changing climate and landscape. It has become one of the longest-running community science projects in the world.',
          'In New York the northern cardinal is a regular on the tally sheets: a spot of red against the snow, counted, like every bird, one at a time.'
        ],
        note: 'You taught us to notice things. Somebody near Millerton will be out counting cardinals this week, and I thought of yours.',
        signed: 'Ellie'
      };
    },
    editions: [
      {
        sample: true, edition: 'Millerton edition', date: 'Saturday, December 19', headline: 'The readers who built a dictionary',
        body: ['The first Oxford English Dictionary was not written by its editors alone. For decades, volunteer readers around the world copied out sentences that showed how words were used, and mailed them in on slips of paper.',
          'Some of the most faithful readers never met the editors at all. The dictionary that resulted remains a record of a language assembled by people who simply loved words.'],
        note: 'This one is for the teacher who made us look things up.', signed: 'Sam'
      },
      {
        sample: true, edition: 'Millerton edition', date: 'Friday, December 18', headline: 'A migration no single butterfly completes',
        body: ['Monarch butterflies from the eastern United States spend the winter in the mountain forests of central Mexico.',
          'The journey north in spring takes several generations. The butterflies that return south in autumn have never made the trip before, yet they find their way to the same forests.'],
        note: 'Some journeys take more than one of us.', signed: 'Mom'
      },
      {
        sample: true, edition: 'Millerton edition', date: 'Thursday, December 17', headline: 'The oldest trees keep their own counsel',
        body: ['High in the White Mountains of California, Great Basin bristlecone pines grow slowly in thin air and poor soil.',
          'Some are among the oldest living things known. Scientists who study their rings can read centuries of weather in a single core of wood.'],
        note: 'Patience, written in wood.', signed: 'Ellie'
      }
    ],
    letters: function () {
      var now = Date.now(), day = 86400000;
      return [
        { id: 'past1', from: 'Sam', body: 'We saw a fox cross the road on the way home from school. It looked right at us and then trotted off like it had somewhere important to be.', photos: [], voice: null, seconds: 0, sentAt: new Date(now - 6 * day) },
        { id: 'past2', from: 'Mom', body: 'The first real snow.', photos: [sled, dog], voice: null, seconds: 18, sentAt: new Date(now - 11 * day) }
      ];
    }
  };
})();
