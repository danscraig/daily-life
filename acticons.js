/* Filled icons for the daily activities, in the app's colours. Picked from the activity's name (then its emoji); what is saved does not change. */
(function () {
  var W = '#761F28', S = '#7F8F5E', R = '#B9767C';
  var I = {
    water: [S, '<path d="M12 2.5S5 10.3 5 14.8a7 7 0 0 0 14 0C19 10.3 12 2.5 12 2.5z"/>'],
    pill: [R, '<g transform="rotate(45 12 12)"><path d="M8 11.2V7a4 4 0 0 1 8 0v4.2z"/><path opacity=".55" d="M8 12.8h8V17a4 4 0 0 1-8 0z"/></g>'],
    book: [W, '<path d="M2.5 5.4C6 4 9 4.4 11.2 6.2v13.3C9 18 6 17.7 2.5 19zM21.5 5.4C18 4 15 4.4 12.8 6.2v13.3C15 18 18 17.7 21.5 19z"/>'],
    gym: [W, '<rect x="1.5" y="9" width="3" height="6" rx="1.2"/><rect x="5" y="6" width="3.6" height="12" rx="1.4"/><rect x="8.6" y="10.6" width="6.8" height="2.8"/><rect x="15.4" y="6" width="3.6" height="12" rx="1.4"/><rect x="19.5" y="9" width="3" height="6" rx="1.2"/>'],
    sun: [R, '<path d="M6 16a6 6 0 0 1 12 0z"/><rect x="2" y="17.5" width="20" height="2.6" rx="1.3"/><rect x="10.8" y="4" width="2.4" height="4.2" rx="1.2"/><rect x="10.8" y="4" width="2.4" height="4.2" rx="1.2" transform="rotate(-52 12 16)"/><rect x="10.8" y="4" width="2.4" height="4.2" rx="1.2" transform="rotate(52 12 16)"/>'],
    moon: [W, '<path d="M20.5 14.6A8.8 8.8 0 0 1 9.4 3.5a8.8 8.8 0 1 0 11.1 11.1z"/>'],
    jar: [S, '<rect x="6" y="2.5" width="12" height="4" rx="1.4"/><path fill-rule="evenodd" d="M7.5 7.8h9c1.5 0 2.5 1 2.5 2.5v8.7c0 1.5-1 2.5-2.5 2.5h-9C6 21.5 5 20.500 5 19v-8.700c0-1.500 1-2.500 2.500-2.500zM7.500 12.500v4.500h9v-4.500z"/>'],
    croissant: [R, '<path d="M2.5 17.5C3 11 7 6.8 12 6.8s9 4.2 9.5 10.7c-1.6 1.1-3.4 1-4.6-.4-1-1.8-2.8-2.9-4.9-2.9s-3.9 1.100-4.900 2.900c-1.200 1.400-3 1.500-4.600.400z"/>'],
    shampoo: [S, '<path d="M8 2.5h7v2h-2.2V7h-2.6V4.5H8z"/><rect x="9" y="6.6" width="6" height="2.4" rx=".8"/><path fill-rule="evenodd" d="M9 9.8h6c2 .6 3 2 3 4V19c0 1.5-1 2.5-2.5 2.5h-7C7 21.5 6 20.5 6 19v-5.200c0-2 1-3.400 3-4zm3 4.200s-2.200 2.500-2.200 3.900a2.200 2.200 0 0 0 4.400 0c0-1.400-2.200-3.900-2.200-3.900z"/>'],
    dropper: [W, '<rect x="9.8" y="1.8" width="4.4" height="6" rx="2.2"/><rect x="8" y="8.4" width="8" height="2.8" rx=".8"/><path d="M8.5 12h7c2 .8 3 2.2 3 4v3.200c0 1.400-1 2.300-2.400 2.300H7.900c-1.4 0-2.4-.9-2.4-2.300V16c0-1.800 1-3.200 3-4z"/>'],
    sock: [R, '<rect x="8.5" y="2.5" width="9" height="3.4" rx="1"/><path d="M8.5 7.2h9v6.300c0 1.200-.5 2.1-1.4 2.900l-5 4.100a4.300 4.300 0 0 1-6-.5 4.200 4.200 0 0 1 .6-6l2.8-2.300z"/>'],
    cream: [R, '<rect x="5" y="5" width="14" height="4.6" rx="1.6"/><path d="M4 11h16v6.500c0 2-1.300 3.300-3.300 3.300H7.300c-2 0-3.300-1.300-3.300-3.300z"/>'],
    tooth: [S, '<path d="M7.6 2.8c1.8 0 2.700 1 4.400 1s2.600-1 4.400-1c2.700 0 4.300 2.100 4.300 4.900 0 2.600-1.200 4.100-1.900 6.200-.6 2.200-.8 7.300-2.800 7.300-1.900 0-1.500-6-4-6s-2.100 6-4 6c-2 0-2.200-5.100-2.800-7.300-.7-2.100-1.900-3.600-1.900-6.200 0-2.800 1.600-4.900 4.3-4.900z"/>'],
    sponge: [S, '<path fill-rule="evenodd" d="M5.5 9h13A2.5 2.5 0 0 1 21 11.5v7a2.5 2.5 0 0 1-2.500 2.500h-13A2.5 2.5 0 0 1 3 18.500v-7A2.5 2.5 0 0 1 5.500 9zM8 12.200a1.6 1.600 0 1 0 0 3.200 1.6 1.6 0 0 0 0-3.200zm7.500 3.300a1.5 1.5 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm.5-3.700a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/><circle cx="7" cy="5" r="2"/><circle cx="12.5" cy="4" r="1.4"/>'],
    comb: [W, '<path d="M4 4.5h16A1.500 1.500 0 0 1 21.500 6v5h-19V6A1.500 1.500 0 0 1 4 4.5z"/><path d="M3 11h2v8.500H3zm4 0h2v8.500H7zm4 0h2v8.500h-2zm4 0h2v8.500h-2zm4 0h2v8.500h-2z"/>'],
    heart: [R, '<path d="M12 21s-8.5-5.200-8.500-11.500A4.800 4.800 0 0 1 12 6.700a4.800 4.800 0 0 1 8.500 2.800C20.500 15.800 12 21 12 21z"/>']
  };
  var BY_NAME = [[/skincare.*\bpm\b|noite|night/, 'moon'], [/skincare|\bam\b|manh/, 'sun'], [/agua|water/, 'water'], [/vitamin|suplement|comprimido|medic/, 'pill'], [/\bler\b|read|livro|estud|journal/, 'book'], [/treino|gym|ginas|exerc|workout|correr|\brun|yoga|pilates/, 'gym'], [/creatin|protein/, 'jar'], [/franc|french|lingua|duolingo/, 'croissant'], [/mascara/, 'comb'], [/lavar|shampoo|champo/, 'shampoo'], [/minoxidil|serum|gotas/, 'dropper'], [/sock|meia|compress/, 'sock'], [/esfoli|exfoli|scrub/, 'sponge'], [/cream|creme|locao|lotion/, 'cream'], [/dent|floss|dentes/, 'tooth'], [/cabelo|hair/, 'comb']];
  var BY_EMOJI = { '💧': 'water', '💊': 'pill', '📖': 'book', '📚': 'book', '🏋': 'gym', '🏃': 'gym', '🌅': 'sun', '🌇': 'moon', '🌙': 'moon', '💉': 'jar', '🥐': 'croissant', '💈': 'shampoo', '🧦': 'sock', '🧴': 'cream', '🦷': 'tooth', '🧽': 'sponge', '🪮': 'comb' };
  window.actIcon = function (a) {
    var n = String(a.n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), key = null;
    for (var i = 0; i < BY_NAME.length && !key; i++) if (BY_NAME[i][0].test(n)) key = BY_NAME[i][1];
    var ic = I[key || BY_EMOJI[String(a.e || '').replace(/️/g, '')] || 'heart'];
    return '<svg class="aic" viewBox="0 0 24 24" aria-hidden="true" style="--ic:' + ic[0] + '">' + ic[1] + '</svg>';
  };
})();
