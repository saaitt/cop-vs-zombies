// Generated soundtrack: ten songs, each in its own style with its own instruments.
// Songs are shuffled. Each one plays through once, then the next takes over, and none returns until all have played.
// An intensity value from 0 to 1 adds layers, brightness and speed.
//
// A song is a list of parts. `play` names an instrument from createMusic, and one of these says what it plays:
//   hits    drum steps. 'x' is a hit and 'o' a soft one.
//   notes   base 36 digits (0-9, then a-z) in semitones above the song's root, or above the bar's root with `follow`.
//   arp     digits that pick a note of the bar's chord, going up an octave after the last one.
//   strike  every 'x' plays the bar's whole chord.
// '.' is a rest and '-' holds the note before it. A list holds one pattern per bar and starts over when it runs out.
//
// `form` is the order of sections, 8 bars each: g groove, b breakdown, r rise, d drop, s solo. `in` limits a part to
// some of them, and `above` to a minimum intensity. `at` is the octave as a multiple of the root.
// `pump` is how far a kick pushes the synths down (1 is not at all), and `room` the amount of reverb.
const TRACKS = [
  {
    name: 'The Holding Cells',
    style: 'hard techno',
    bpm: [144, 158],
    root: 34.65,
    volume: 1,
    pump: 0.4,
    room: 0.1,
    form: 'gdrd',
    roots: [0, -4, 3, -2],
    chords: [
      [0, 3, 7, 12],
      [0, 3, 8, 12],
      [3, 7, 10, 15],
      [2, 5, 10, 14],
    ],
    parts: [
      { play: 'kick', hits: 'x...x...x...x...', in: 'gd' },
      { play: 'snare', hits: '....x.......x...', in: 'gd' },
      { play: 'hat', hits: 'x...x...x...x..x', in: 'gd' },
      { play: 'openHat', hits: '..x...x...x...x.', in: 'gd' },
      { play: 'ride', hits: 'x.x.x.x.x.x.x.x.', in: 'd' },
      { play: 'growl', notes: '.000.000.000.00c', in: 'g' },
      { play: 'growl', notes: '.000.000.000.00c', follow: true, in: 'd' },
      { play: 'acid', notes: '0.0c.0o.0c0.7.c0', at: 4, volume: 0.45, in: 'gr' },
      { play: 'guitars', notes: '..0-..0-..0-..0-', follow: true, in: 'd' },
      { play: 'stab', strike: '..x..x....x..x..', at: 8, volume: 0.14, in: 'd' },
      {
        play: 'keys',
        notes: ['c..7..f.e..c..7.', 'c..8..f.e..c..8.', 'a..7..f.e..a..7.', 'a..5..e.c..a..5.'],
        at: 8,
        volume: 0.24,
        echo: true,
        in: 'r',
      },
      { play: 'pad', strike: 'x---------------', at: 8, volume: 0.06, in: 'rd' },
      {
        play: 'brass',
        notes: [
          'j-----h-f---e-c-',
          'f---------c-e-f-',
          'j-----h-f---h-j-',
          'h-----e---------',
          'o-----m-j---h-f-',
          'k-----j-f-------',
          'm-----j-f---h-j-',
          'h---j-h-e---a---',
        ],
        at: 8,
        volume: 0.27,
        wide: true,
        echo: true,
        in: 'd',
      },
    ],
  },
  {
    name: 'The Drainage',
    style: 'dubstep',
    bpm: [138, 148],
    root: 30.87,
    volume: 0.95,
    pump: 0.6,
    room: 0.35,
    form: 'gdbd',
    roots: [0, 0, -4, -4, -2, -2, 0, 1],
    chords: [
      [0, 3, 7, 12],
      [0, 3, 7, 12],
      [0, 3, 8, 12],
      [0, 3, 8, 12],
      [2, 5, 10, 14],
      [2, 5, 10, 14],
      [0, 3, 7, 12],
      [1, 5, 8, 13],
    ],
    parts: [
      { play: 'boom', hits: ['x.....x.........', 'x.........x..x..'], in: 'gd' },
      { play: 'crack', hits: '........x.......', in: 'gd' },
      { play: 'hat', hits: ['x..x..x...x..x..', 'x..x..x...x.xxxx'], in: 'gd' },
      { play: 'rim', hits: '...x......x..x..', in: 'gb' },
      { play: 'sub', notes: ['0-------....0---', '0-----------....'], follow: true, in: 'gb' },
      // The wobble's speed changes from bar to bar. `rates` counts wobbles per beat.
      {
        play: 'wobble',
        notes: ['0-------..0-3---', '0---..0-0---c-a-', '0-------..0-7---', '0-0-0---c---..0-'],
        follow: true,
        rates: [1.5, 3, 2, 4],
        in: 'd',
      },
      { play: 'choir', strike: 'x---------------', at: 8, volume: 0.1, in: 'bd' },
      {
        play: 'bell',
        notes: [
          'c-----j---f-----',
          '....e-----c-----',
          'k-----j---f-----',
          '....h-----c-----',
          'm-----h---e-----',
          '....h-----a-----',
          'c-----f---j-----',
          'k-----h---d-----',
        ],
        at: 8,
        volume: 0.32,
        echo: true,
        in: 'gb',
      },
      {
        play: 'square',
        notes: [
          'c.......d.c.....',
          '......f...c.....',
          'c.......d.c.....',
          '......8...c.....',
          'a.......c.a.....',
          '......e...a.....',
          'c.......d.c.....',
          'd...h...k.......',
        ],
        at: 16,
        volume: 0.08,
        echo: true,
        in: 'd',
      },
    ],
  },
  {
    name: 'The Boiler Room',
    style: 'industrial metal',
    bpm: [122, 136],
    root: 32.7,
    volume: 1.2,
    pump: 0.9,
    room: 0.12,
    form: 'gdsd',
    roots: [0, 0, -4, -2, 0, 0, 5, 7],
    chords: [
      [0, 3, 7, 12],
      [0, 3, 7, 12],
      [0, 3, 8, 12],
      [2, 5, 10, 14],
      [0, 3, 7, 12],
      [0, 3, 7, 12],
      [0, 5, 8, 12],
      [2, 7, 11, 14],
    ],
    parts: [
      { play: 'thud', hits: ['x.xx..xx..xx..x.', 'x.xx..xx..xxxxxx'] },
      { play: 'crack', hits: '....x.......x...' },
      { play: 'clank', hits: 'x..x..x...x..x..', in: 'gs' },
      { play: 'openHat', hits: 'x...x...x...x...', in: 'gd' },
      { play: 'ride', hits: 'x.x.x.x.x.x.x.x.', in: 's' },
      { play: 'guitars', notes: ['0.00..00..00..3-', '0.00..00..00..1-'], follow: true, in: 'gd' },
      { play: 'guitars', notes: '0---------------', follow: true, in: 's' },
      { play: 'pick', notes: ['0.00..00..00..3-', '0.00..00..00..1-'], follow: true, at: 2, volume: 0.9 },
      { play: 'choir', strike: 'x-------x-------', at: 8, volume: 0.06, in: 'd' },
      {
        play: 'solo',
        notes: [
          'c---f-c-j-----h-',
          'f-e-c-7---------',
          'c-f-k-j-h-f-h-j-',
          'h---f-e-h---j---',
          'o---m-j-f-h-j-m-',
          'j-h-f-c-f-e-c---',
          'k-m-o-k-h-k-o-r-',
          'q-----n-j-n-q---',
        ],
        at: 8,
        in: 's',
      },
    ],
  },
  {
    name: 'Riot Line',
    style: 'big beat funk',
    bpm: [110, 122],
    root: 41.2,
    volume: 1.35,
    pump: 0.95,
    room: 0.08,
    form: 'gdbd',
    roots: [0, 0, 0, 0, 5, 5, 3, -2],
    chords: [
      [0, 3, 7, 10],
      [0, 3, 7, 10],
      [0, 3, 7, 10],
      [0, 3, 7, 10],
      [0, 3, 5, 9],
      [0, 3, 5, 9],
      [3, 7, 10, 14],
      [2, 5, 8, 10],
    ],
    parts: [
      { play: 'thud', hits: ['x.x...x...x..x..', 'x.x....x..x.....'], in: 'gd' },
      { play: 'crack', hits: ['....x..o.o..x..o', '....x..o.o.ox.oo'], in: 'gd' },
      { play: 'clap', hits: '....x.......x...', in: 'bd' },
      { play: 'shaker', hits: 'xoxoxoxoxoxoxoxo' },
      { play: 'openHat', hits: '......x.......x.', in: 'd' },
      { play: 'slap', notes: ['0..0..c..0.0a.c.', '0..0..c.a.7.5.3.'], follow: true, at: 2, volume: 0.42 },
      { play: 'organ', strike: ['..x..x....x..x..', '..x..x..x...x...'], at: 8, volume: 0.12, in: 'bd' },
      {
        play: 'brass',
        notes: [
          'c.c...f.e.c.....',
          '........7.a.c-..',
          'c.c...f.e.c.....',
          'j---i.h.f.c.....',
          'h.h...k.j.h.....',
          '........c.f.h-..',
          'j.j...m.j.h.f.c.',
          'h---....a.a.c...',
        ],
        at: 8,
        volume: 0.22,
        wide: true,
        in: 'd',
      },
      {
        play: 'organ',
        notes: [
          'c-------f---h---',
          'i-h-f-----c-----',
          'a---c-----------',
          '....f-h-j---h-f-',
          'h-------k---h---',
          'f-----c---------',
          'j---m---j---h---',
          'e---h---a-------',
        ],
        at: 8,
        volume: 0.17,
        echo: true,
        in: 'b',
      },
    ],
  },
  {
    name: 'Contraband',
    style: 'desert percussion',
    bpm: [98, 112],
    root: 46.25,
    volume: 1.15,
    pump: 1,
    room: 0.25,
    form: 'gdbd',
    roots: [0, 0, 1, 0, 0, 0, 1, -2],
    chords: [
      [0, 4, 7, 12],
      [0, 4, 7, 12],
      [1, 5, 8, 13],
      [0, 4, 7, 12],
      [0, 4, 7, 12],
      [0, 4, 7, 12],
      [1, 5, 8, 13],
      [1, 5, 10, 13],
    ],
    parts: [
      { play: 'dum', hits: 'x.......x.......', in: 'gd' },
      { play: 'tek', hits: ['..x.oox..o..x.oo', '..x.oox.oo.ox.xx'], in: 'gd' },
      { play: 'dum', hits: 'x.....x.........', in: 'b' },
      { play: 'shaker', hits: 'o.x.o.x.o.x.o.x.' },
      { play: 'boom', hits: 'x.....x...x.....', in: 'd' },
      { play: 'clap', hits: '....x.......x...', in: 'd' },
      { play: 'upright', notes: ['0---..0-0---7---', '0---..0-0---c---'], follow: true, at: 2, volume: 0.9 },
      { play: 'strings', notes: '0---------------', at: 4, volume: 0.1, in: 'gb' },
      {
        play: 'pluck',
        notes: [
          'g.ghg.d.c...7.8.',
          'c.cdc.8.7-------',
          'd.dhd.c.8...d.h.',
          'g.d.c.d.c-------',
          'j.jkj.h.g...h.j.',
          'o.k.j.h.g-------',
          'k.jkh.d.h...k.h.',
          'm.k.h.d.a...d...',
        ],
        at: 8,
        volume: 1.2,
        echo: true,
        in: 'gd',
      },
      {
        play: 'flute',
        notes: [
          'j-------k-j-h-g-',
          'h---g-----------',
          'k-----m-k-h-----',
          'g-h-g-d-c-------',
          'o-------m-k-j---',
          'k-j-h-g---------',
          'h---k---m---k-h-',
          'm---k-h-d-------',
        ],
        at: 8,
        volume: 0.22,
        echo: true,
        in: 'b',
      },
      {
        play: 'strings',
        notes: [
          'g-------d-c-----',
          'c-------7-------',
          'd-------8---d---',
          'g---d---c-------',
          'j-------g---h---',
          'o-------j-------',
          'k-------h-------',
          'm-------h---d---',
        ],
        at: 8,
        volume: 0.14,
        wide: true,
        in: 'd',
      },
    ],
  },
  {
    name: 'First Light',
    style: 'uplifting trance',
    bpm: [134, 146],
    root: 36.71,
    volume: 1,
    pump: 0.35,
    room: 0.3,
    form: 'gbrd',
    roots: [-4, -2, 0, 0, -4, -2, 3, 7],
    chords: [
      [0, 3, 8, 12],
      [2, 5, 10, 14],
      [0, 3, 7, 12],
      [0, 3, 7, 12],
      [0, 3, 8, 12],
      [2, 5, 10, 14],
      [3, 7, 10, 15],
      [2, 7, 11, 14],
    ],
    parts: [
      { play: 'kick', hits: 'x...x...x...x...', in: 'gd' },
      { play: 'clap', hits: '....x.......x...', in: 'gd' },
      { play: 'openHat', hits: '..x...x...x...x.', in: 'gd' },
      { play: 'shaker', hits: 'xoxoxoxoxoxoxoxo', in: 'd' },
      { play: 'synthBass', notes: '..00..00..00..0c', follow: true, at: 2, volume: 0.5, in: 'gd' },
      { play: 'sub', notes: '0---------------', follow: true, in: 'b' },
      { play: 'keys', arp: ['0246420246420246', '0123456543210123'], at: 8, volume: 0.17, echo: true },
      { play: 'strings', strike: 'x---------------', at: 8, volume: 0.1, in: 'br' },
      { play: 'supersaw', strike: '..x-..x-..x-..x-', at: 8, volume: 0.085, in: 'd' },
      {
        play: 'keys',
        notes: [
          'f-------k---j---',
          'h-------e-------',
          'j-----h-f-------',
          'c---e---f-------',
          'f-------k---o---',
          'm-------h-------',
          'j-----m-j-------',
          'n-------q-------',
        ],
        at: 16,
        volume: 0.32,
        echo: true,
        in: 'b',
      },
      {
        play: 'supersaw',
        notes: [
          'f---k---j-h-f---',
          'e---h---m---h---',
          'j-----h-f---c---',
          'c-e-f---j-------',
          'o---m-k-f---k---',
          'm---k-h-e---h---',
          'j---m---f---j---',
          'j---n---q---n---',
        ],
        at: 8,
        volume: 0.17,
        wide: true,
        echo: true,
        in: 'rd',
      },
    ],
  },
  {
    name: 'Night Stick',
    style: 'electro swing',
    bpm: [116, 128],
    swing: 0.32,
    root: 49,
    volume: 1.2,
    pump: 0.85,
    room: 0.12,
    form: 'gdsd',
    roots: [0, 0, 5, 0, -4, 7, 0, 7],
    chords: [
      [0, 3, 7, 9],
      [0, 3, 7, 9],
      [0, 3, 5, 8],
      [0, 3, 7, 9],
      [0, 3, 6, 8],
      [2, 5, 7, 11],
      [0, 3, 7, 9],
      [2, 5, 7, 11],
    ],
    parts: [
      { play: 'thud', hits: 'x...x...x...x...' },
      { play: 'clap', hits: '....x.......x...', in: 'gd' },
      { play: 'brush', hits: 'x..ox..ox..ox..o' },
      { play: 'openHat', hits: '..x...x...x...x.', in: 'd' },
      { play: 'rim', hits: '...x..x....x..x.', in: 's' },
      {
        play: 'upright',
        notes: [
          '0---3---5---6---',
          '7---6---5---3---',
          '0---3---5---7---',
          '0---7---5---3---',
          '0---4---7---a---',
          '0---4---7---a---',
          '0---3---7---c---',
          '0---4---7---a---',
        ],
        follow: true,
        at: 2,
        volume: 1,
      },
      { play: 'piano', strike: '..x...x...x...x.', at: 8, volume: 0.2 },
      {
        play: 'brass',
        notes: [
          'c-.f-.j-i-h-f-c-',
          'f-.c--..a.b.c-..',
          'h-.k-.o-n-m-k-h-',
          'j-----..c.d.e.f.',
          'k-.j-.i-j-f-c---',
          'j-.h-.e-b---....',
          'c.f.j.o---j.l.j.',
          'n---j---h-e-b---',
        ],
        at: 8,
        volume: 0.26,
        in: 'd',
      },
      {
        play: 'bell',
        notes: [
          'o.l.j.f.h.i.j...',
          '....j.i.h.f.c...',
          'k.h.f.c.f.h.k...',
          '....l.j.f.c.9...',
          'c.f.i.k.i.f.c...',
          'b.e.h.j.n...j...',
          'o...l.j...f.h.i.',
          'j.h.e.b.7.......',
        ],
        at: 8,
        volume: 0.24,
        echo: true,
        in: 's',
      },
      { play: 'brass', strike: ['..........x.x-..', '................'], at: 8, volume: 0.13, in: 'd' },
    ],
  },
  {
    name: 'Code Three',
    style: 'drum and bass',
    bpm: [168, 178],
    root: 43.65,
    volume: 0.95,
    pump: 0.75,
    room: 0.25,
    form: 'bdgd',
    roots: [0, 0, -4, -4, 5, 5, -2, 7],
    chords: [
      [3, 7, 10, 14],
      [3, 7, 10, 14],
      [0, 3, 7, 8],
      [0, 3, 7, 8],
      [0, 3, 5, 8],
      [0, 3, 5, 8],
      [2, 5, 8, 10],
      [2, 5, 7, 11],
    ],
    parts: [
      { play: 'thud', hits: ['x.........x.....', 'x.x.......x..x..'], in: 'gd' },
      { play: 'crack', hits: ['....x..o.o..x...', '....x..o.o..x.oo'], in: 'gd' },
      { play: 'hat', hits: 'x.x.x.x.x.x.x.x.' },
      { play: 'shaker', hits: '.o.o.o.o.o.o.o.o', in: 'gd' },
      { play: 'rim', hits: '....x.......x...', in: 'b' },
      { play: 'sub', notes: '0-------0-----0-', follow: true, in: 'b' },
      { play: 'reese', notes: ['0-------..0-0---', '0-----0-..c---7-'], follow: true, at: 2, volume: 0.3, in: 'gd' },
      { play: 'epiano', strike: ['x-----x---------', '..x-----..x-----'], at: 8, volume: 0.13, echo: true },
      {
        play: 'flute',
        notes: [
          'c-------f---j---',
          'h-----f-c-------',
          'k-------j---f---',
          'c-----f-k-------',
          'h-------k---o---',
          'k-----h-c-------',
          'm-------h---e---',
          'n-------q---j---',
        ],
        at: 8,
        volume: 0.24,
        wide: true,
        echo: true,
        in: 'd',
      },
      {
        play: 'square',
        arp: ['0.2.4.2.', '0.2.4.6.'].map((bar) => bar + bar),
        at: 16,
        volume: 0.06,
        echo: true,
        in: 'g',
      },
    ],
  },
  {
    name: 'Lockdown',
    style: 'synthwave',
    bpm: [98, 110],
    root: 38.89,
    volume: 1,
    pump: 0.7,
    room: 0.3,
    form: 'gdbd',
    roots: [0, 0, -4, -4, 3, 3, -2, -2],
    chords: [
      [0, 3, 7, 12],
      [0, 3, 7, 12],
      [0, 3, 8, 12],
      [0, 3, 8, 12],
      [3, 7, 10, 15],
      [3, 7, 10, 15],
      [2, 5, 10, 14],
      [2, 5, 10, 14],
    ],
    parts: [
      { play: 'thud', hits: 'x...x...x...x...', in: 'gd' },
      { play: 'gated', hits: '....x.......x...', in: 'gd' },
      { play: 'hat', hits: 'x.x.x.x.x.x.x.x.', in: 'gd' },
      { play: 'tom', hits: ['................', '..........x..x.x'], in: 'gd' },
      { play: 'synthBass', notes: '0.0c0.0c0.0c0.0c', follow: true, at: 2, volume: 0.55 },
      { play: 'square', arp: '0123432101234321', at: 16, volume: 0.05, echo: true, in: 'gb' },
      { play: 'strings', strike: 'x---------------', at: 8, volume: 0.08, in: 'bd' },
      {
        play: 'supersaw',
        notes: [
          'j-----h-f-------',
          'h---f-e---c-----',
          'k-----j-f-------',
          'h---j---f-------',
          'm-----j-h-------',
          'j---h-f---c-----',
          'h-----e-a-------',
          'e---f---h-------',
        ],
        at: 8,
        volume: 0.17,
        wide: true,
        echo: true,
        in: 'd',
      },
      {
        play: 'bell',
        notes: [
          'c-------j-------',
          'h-------f-------',
          'k-------f-------',
          'c---------------',
          'm-------j-------',
          'h-------f-------',
          'e-------h-------',
          'm---------------',
        ],
        at: 8,
        volume: 0.3,
        echo: true,
        in: 'b',
      },
    ],
  },
  {
    // 12 steps a bar give this one its rolling waltz.
    name: 'Last Rites',
    style: 'gothic waltz',
    bpm: [94, 110],
    steps: 12,
    root: 29.14,
    volume: 1.25,
    pump: 1,
    room: 0.5,
    form: 'gdbd',
    roots: [0, 5, 7, 0, -4, 5, 7, 7],
    chords: [
      [0, 3, 7, 12],
      [0, 5, 8, 12],
      [2, 7, 11, 14],
      [0, 3, 7, 12],
      [0, 3, 8, 12],
      [0, 5, 8, 12],
      [2, 7, 11, 14],
      [2, 7, 11, 14],
    ],
    parts: [
      { play: 'thud', hits: 'x.....x.....', in: 'd' },
      { play: 'crack', hits: ['...x.....x..', '...x.....xoo'], in: 'd' },
      { play: 'tom', hits: ['x...........', 'x.....x.x.x.'], in: 'gbd' },
      { play: 'ride', hits: 'x.xx.xx.xx.x', in: 'd' },
      { play: 'organ', notes: '0-----0-----', follow: true, at: 2, volume: 0.24 },
      { play: 'organ', arp: ['012321012321', '012343210123'], at: 8, volume: 0.17, in: 'gd' },
      { play: 'guitars', notes: '0.0.000.0.00', follow: true, in: 'd', above: 0.3 },
      { play: 'choir', strike: 'x-----------', at: 8, volume: 0.08, in: 'bd' },
      {
        play: 'bell',
        notes: [
          'j-----------',
          'k-----------',
          'n-----------',
          'j-----------',
          'o-----------',
          'k-----------',
          'n-----------',
          'q-----n-----',
        ],
        at: 8,
        volume: 0.32,
        echo: true,
        in: 'gb',
      },
      {
        play: 'strings',
        notes: [
          'j-----h-f-e-',
          'k--h--k-----',
          'j-----h-f-e-',
          'f--e--c-----',
          'o-----m-k-j-',
          'k--m--o-----',
          'n--j--e--j--',
          'q-----n--j--',
        ],
        at: 8,
        volume: 0.2,
        wide: true,
        echo: true,
        in: 'bd',
      },
    ],
  },
];

// FM voices. `ratio` is the modulator's pitch over the note, `index` its depth at the attack and `body` its depth
// once `decay` seconds have passed. `sustain` is the loudness kept after the attack, and 0 makes a plucked note that
// rings for `ring` seconds.
const PATCHES = {
  growl: { ratio: 1, index: 4, body: 1.1, decay: 0.09, sustain: 0.6 },
  brass: { ratio: 1, index: 2.6, body: 1.5, decay: 0.16, sustain: 0.75 },
  stab: { ratio: 2, index: 2.4, body: 0.5, decay: 0.07, sustain: 0, ring: 0.3 },
  pad: { ratio: 2, index: 0.6, body: 0.9, decay: 0.8, sustain: 0.9 },
  keys: { ratio: 2, index: 1.5, body: 0.25, decay: 0.12, sustain: 0, ring: 0.45 },
  piano: { ratio: 1, index: 2.2, body: 0.4, decay: 0.05, sustain: 0, ring: 0.35 },
  epiano: { ratio: 1, index: 1.1, body: 0.25, decay: 0.3, sustain: 0, ring: 1.4 },
  bell: { ratio: 3.5, index: 1.1, body: 0.12, decay: 0.35, sustain: 0, ring: 1.8 },
  slap: { ratio: 2, index: 4.5, body: 0.4, decay: 0.05, sustain: 0.5 },
};

function createMusic(audio, output, noiseBuffer) {
  const LOOKAHEAD = 0.12;
  let track = null,
    queue = [],
    lastTrack = null,
    startSong = false,
    step = 0,
    nextTime = 0,
    stepLength = 0.1,
    intensity = 0,
    section = 'g',
    bar = 0;

  // Synths share a bus that ducks on every kick, which gives the mix its pumping feel.
  const drums = audio.createGain(),
    synths = audio.createGain(),
    subs = audio.createGain(),
    growl = audio.createGain(),
    drive = audio.createWaveShaper(),
    echo = audio.createDelay(1),
    echoReturn = audio.createGain(),
    echoTone = audio.createBiquadFilter();
  // Every song has its own loudness and amount of reverb.
  const songVolume = audio.createGain(),
    room = audio.createGain(),
    reverb = audio.createConvolver();
  songVolume.connect(output);
  drums.gain.value = 0.85;
  drums.connect(songVolume);
  synths.connect(songVolume);
  const tail = audio.createBuffer(2, audio.sampleRate * 1.8, audio.sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = tail.getChannelData(side);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
  }
  reverb.buffer = tail;
  synths.connect(room);
  room.connect(reverb);
  reverb.connect(songVolume);
  // Bass has two parts: a clean sub for headphones and big speakers, and a distorted growl whose overtones
  // keep the bass line audible on phones and laptops.
  drive.curve = Float32Array.from({ length: 1025 }, (_, i) => 0.22 * Math.tanh((i / 512 - 1) * 3));
  growl.connect(drive);
  drive.connect(subs);
  subs.connect(songVolume);
  echoTone.type = 'lowpass';
  echoTone.frequency.value = 2600;
  echoReturn.gain.value = 0.36;
  echo.connect(echoTone);
  echoTone.connect(echoReturn);
  echoReturn.connect(echo);
  echoReturn.connect(synths);

  function panned(pan, wet) {
    const node = audio.createStereoPanner();
    node.pan.value = pan;
    node.connect(synths);
    if (wet) node.connect(echo);
    return node;
  }
  const dry = { center: panned(0), left: panned(-0.45), right: panned(0.45) },
    wet = { center: panned(0, true), left: panned(-0.45, true), right: panned(0.45, true) };

  // Electric guitar: a plucked string is simulated once (Karplus-Strong) and played back at other speeds for other
  // notes. Distortion comes after the strings are mixed, as in a real amp, so power chords growl together.
  function pluckString(frequency) {
    const period = Math.round(audio.sampleRate / frequency),
      buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate),
      data = buffer.getChannelData(0);
    let pick = 0;
    for (let i = 0; i < data.length; i++) {
      // Mostly a fixed shape, so the low end is equally heavy on every load. The noise is the pick's scrape.
      if (i <= period) {
        pick += (Math.random() * 2 - 1 - pick) * 0.6;
        data[i] = 0.35 * (1 - (2 * i) / period) + 0.65 * pick;
      } else data[i] = 0.4985 * (data[i - period] + data[i - period - 1]);
    }
    return { buffer, frequency: audio.sampleRate / (period + 0.5) };
  }
  function eq(type, frequency, gain = 0) {
    const filter = audio.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.gain.value = gain;
    return filter;
  }
  function distort(amount, oversample) {
    const shaper = audio.createWaveShaper();
    shaper.curve = Float32Array.from({ length: 4097 }, (_, i) => Math.tanh((i / 2048 - 1) * amount));
    shaper.oversample = oversample;
    return shaper;
  }
  // A warm, dark amp and speaker. The guitars sit behind the synths and duck with them on every kick.
  function guitarist(pan, tone = 2200, loudness = 0.2) {
    const input = audio.createGain(),
      side = audio.createStereoPanner(),
      volume = audio.createGain();
    side.pan.value = pan;
    volume.gain.value = loudness;
    [
      input,
      eq('highpass', 120),
      distort(4, '2x'),
      eq('lowshelf', 300, 2),
      eq('peaking', 3000, -6),
      eq('lowpass', tone),
      eq('lowpass', tone * 1.3),
      volume,
      side,
      synths,
    ].reduce((from, to) => from.connect(to));
    return { input, string: pluckString(65), volume };
  }
  const guitarists = [guitarist(-0.85), guitarist(0.85)],
    soloist = guitarist(0.1, 3600, 0.45);
  soloist.volume.connect(echo);

  // A choir is a buzz sent through the resonances of an open mouth, which all singers share.
  const mouth = audio.createGain();
  for (const [frequency, loudness] of [
    [650, 1],
    [1080, 0.6],
    [2650, 0.25],
  ]) {
    const formant = eq('bandpass', frequency),
      gain = audio.createGain();
    formant.Q.value = 6;
    gain.gain.value = loudness * 3;
    mouth.connect(formant);
    formant.connect(gain);
    gain.connect(synths);
  }
  // Organ pipes, from the deepest to the highest.
  const pipes = audio.createPeriodicWave(
    new Float32Array(9),
    new Float32Array([0, 1, 0.8, 0.55, 0.5, 0, 0.25, 0, 0.3]),
  );

  // The kick is overdriven until its tail rumbles. The acid line gets a lighter squeeze.
  const kickAmp = audio.createGain(),
    acidAmp = audio.createGain(),
    kickVolume = audio.createGain(),
    acidVolume = audio.createGain();
  kickVolume.gain.value = 0.85;
  acidVolume.gain.value = 0.32;
  [kickAmp, distort(3.5, '2x'), eq('lowpass', 5000), kickVolume, drums].reduce((from, to) => from.connect(to));
  [acidAmp, distort(2.5, 'none'), eq('highpass', 180), acidVolume, synths].reduce((from, to) => from.connect(to));
  acidVolume.connect(echo);

  function level(volume, time, length, out = drums) {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + length);
    gain.connect(out);
    return gain;
  }
  function pitched(semitones, octave) {
    return track.root * octave * Math.pow(2, semitones / 12);
  }
  function fm(name, frequency, time, length, volume, out) {
    const patch = PATCHES[name],
      end = time + (patch.ring || length) + 0.05,
      carrier = audio.createOscillator(),
      modulator = audio.createOscillator(),
      depth = audio.createGain(),
      gain = audio.createGain(),
      bright = (0.75 + intensity * 0.6) * frequency * patch.ratio;
    carrier.frequency.value = frequency;
    modulator.frequency.value = frequency * patch.ratio;
    depth.gain.setValueAtTime(patch.index * bright, time);
    depth.gain.setTargetAtTime(patch.body * bright, time, patch.decay);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.004);
    if (patch.sustain) {
      gain.gain.setTargetAtTime(volume * patch.sustain, time + 0.004, patch.decay);
      gain.gain.setTargetAtTime(0, time + length - 0.01, 0.012);
    } else gain.gain.setTargetAtTime(0, time + 0.004, patch.ring / 4);
    modulator.connect(depth);
    depth.connect(carrier.frequency);
    carrier.connect(gain);
    gain.connect(out);
    // Long notes gain vibrato, like a held brass note.
    if (name === 'brass' && length > 0.25) {
      const vibrato = audio.createOscillator(),
        amount = audio.createGain();
      vibrato.frequency.value = 6;
      amount.gain.setValueAtTime(0, time + 0.12);
      amount.gain.linearRampToValueAtTime(14, time + 0.3);
      vibrato.connect(amount);
      amount.connect(carrier.detune);
      amount.connect(modulator.detune);
      vibrato.start(time);
      vibrato.stop(end);
    }
    carrier.start(time);
    modulator.start(time);
    carrier.stop(end);
    modulator.stop(end);
  }
  function hit(type, cutoff, time, length, volume) {
    const source = audio.createBufferSource(),
      filter = audio.createBiquadFilter();
    source.buffer = noiseBuffer;
    source.loop = true;
    filter.type = type;
    filter.frequency.value = cutoff;
    source.connect(filter);
    filter.connect(level(volume, time, length));
    source.start(time, Math.random() * 0.5);
    source.stop(time + length);
  }
  function drop(wave, from, to, fall, time, length, volume, out) {
    const osc = audio.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, time);
    osc.frequency.exponentialRampToValueAtTime(to, time + fall);
    osc.connect(level(volume, time, length, out));
    osc.start(time);
    osc.stop(time + length);
  }
  function kick(time) {
    drop('sine', 280, 48, 0.08, time, 0.34, 1, kickAmp);
    hit('highpass', 3000, time, 0.012, 0.25);
    duck(time);
  }
  // The bass gets right out of the way, so kick and sub hit one after the other instead of blurring.
  function duck(time) {
    synths.gain.setValueAtTime(track.pump, time);
    synths.gain.linearRampToValueAtTime(1, time + stepLength * 1.8);
    subs.gain.setValueAtTime(track.pump * 0.4, time);
    subs.gain.linearRampToValueAtTime(1, time + stepLength * 1.6);
  }
  function snare(time, volume) {
    drop('triangle', 260, 170, 0.05, time, 0.12, 0.5 * volume);
    hit('bandpass', 1900, time, 0.2, 1.3 * volume);
    hit('highpass', 5000, time, 0.13, 0.5 * volume);
  }
  // Oscillators through one filter: the base of most synths here. The filter falls from `open` to `close` in `fall`
  // seconds, and each detune adds an oscillator.
  function synth(
    { wave, detunes, open, close = open, fall = 0.2, q = 1, attack = 0.005, release = 0.012, vibrato = 0 },
    frequency,
    time,
    length,
    volume,
    out,
  ) {
    const gain = audio.createGain(),
      filter = eq('lowpass', open),
      end = time + length + release * 5;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(open, time);
    if (close !== open) filter.frequency.exponentialRampToValueAtTime(close, time + fall);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + Math.min(attack, length));
    gain.gain.setTargetAtTime(0, time + length, release);
    filter.connect(gain);
    gain.connect(out);
    let depth = null;
    if (vibrato && length > 0.25) {
      const lfo = audio.createOscillator();
      depth = audio.createGain();
      lfo.frequency.value = 5.5;
      depth.gain.setValueAtTime(0, time + 0.12);
      depth.gain.linearRampToValueAtTime(vibrato, time + 0.35);
      lfo.connect(depth);
      lfo.start(time);
      lfo.stop(end);
    }
    for (const detune of detunes) {
      const osc = audio.createOscillator();
      if (typeof wave === 'string') osc.type = wave;
      else osc.setPeriodicWave(wave);
      osc.frequency.value = frequency;
      osc.detune.value = detune;
      depth?.connect(osc.detune);
      osc.connect(filter);
      osc.start(time);
      osc.stop(end);
    }
    return filter;
  }
  function playString(string, frequency, time, length, volume, out) {
    const source = audio.createBufferSource(),
      gain = audio.createGain();
    source.buffer = string.buffer;
    source.playbackRate.value = frequency / string.frequency;
    gain.gain.setValueAtTime(volume, time);
    gain.gain.setTargetAtTime(0, time + length, 0.03);
    source.connect(gain);
    gain.connect(out);
    source.start(time);
    source.stop(time + length + 0.2);
  }
  // Keep the sub between 36 and 72 Hz: lower is not heard, higher is not felt.
  function playSub(frequency, time, length, volume) {
    const end = time + length + 0.05;
    let low = frequency;
    while (low > 72) low /= 2;
    while (low < 36) low *= 2;
    const sub = audio.createOscillator(),
      subGain = audio.createGain();
    sub.frequency.value = low;
    subGain.gain.setValueAtTime(0, time);
    subGain.gain.linearRampToValueAtTime(volume, time + 0.008);
    subGain.gain.setTargetAtTime(0, time + length - 0.01, 0.015);
    sub.connect(subGain);
    subGain.connect(subs);
    sub.start(time);
    sub.stop(end + 0.03);
  }
  // Both guitarists play the same part on their own strings and a hair apart, for the wide double-tracked sound.
  function playGuitars(frequency, time, length) {
    guitarists.forEach(({ input, string }, k) => {
      const start = time + k * 0.007,
        filter = eq('lowpass', 3000),
        gain = audio.createGain();
      gain.gain.setValueAtTime(0.5, start);
      gain.gain.setTargetAtTime(0, start + length - 0.015, 0.006);
      filter.connect(gain);
      gain.connect(input);
      // Root, pure fifth and octave. A pure fifth stays tight under this much distortion.
      for (const ratio of [1, 1.5, 2]) {
        const source = audio.createBufferSource();
        source.buffer = string.buffer;
        source.playbackRate.value = (frequency * ratio * (k ? 1.002 : 0.999)) / string.frequency;
        source.connect(filter);
        source.start(start);
        source.stop(start + length + 0.05);
      }
    });
  }
  // A squelching 303-style line. Its filter opens over the 8 bars, and danger opens it further.
  function playAcid(frequency, time, volume, accent) {
    const osc = audio.createOscillator(),
      filter = eq('lowpass', 300),
      gain = audio.createGain(),
      open = (500 + bar * 170 + intensity * 1500) * (accent ? 1.6 : 1);
    osc.type = 'sawtooth';
    osc.frequency.value = frequency;
    filter.Q.value = 13;
    filter.frequency.setValueAtTime(open, time);
    filter.frequency.exponentialRampToValueAtTime(220, time + stepLength * 1.1);
    gain.gain.setValueAtTime(volume * (accent ? 1.1 : 0.8), time);
    gain.gain.setTargetAtTime(0, time + stepLength * 0.8, 0.012);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(acidAmp);
    osc.start(time);
    osc.stop(time + stepLength * 1.5);
  }
  // Steps the note at i lasts, counting the holds after it.
  function held(pattern, i) {
    let length = 1;
    while (pattern[i + length] === '-') length++;
    return length;
  }
  function noteAt(pattern, i) {
    return /[0-9a-z]/.test(pattern[i]) ? parseInt(pattern[i], 36) : null;
  }

  // Drums take a time and a loudness.
  const DRUMS = {
    kick,
    snare: (time, volume) => snare(time, 0.9 * volume),
    // A long, round 808 kick.
    boom(time, volume) {
      drop('sine', 150, 42, 0.09, time, 0.65, volume);
      hit('highpass', 2500, time, 0.01, 0.2 * volume);
      duck(time);
    },
    // A dry kick from a real drum kit.
    thud(time, volume) {
      drop('sine', 170, 52, 0.06, time, 0.2, volume);
      drop('triangle', 900, 120, 0.02, time, 0.04, 0.5 * volume);
      duck(time);
    },
    crack(time, volume) {
      drop('triangle', 330, 190, 0.04, time, 0.16, 0.8 * volume);
      hit('bandpass', 2600, time, 0.17, 1.1 * volume);
      hit('highpass', 6000, time, 0.1, 0.45 * volume);
    },
    // Several hands never land at exactly the same time.
    clap(time, volume) {
      for (const late of [0, 0.011, 0.022]) hit('bandpass', 1400, time + late, 0.025, 2 * volume);
      hit('bandpass', 1500, time + 0.03, 0.2, 1.8 * volume);
    },
    // The big snare of the eighties: a long echo that is cut off at once.
    gated(time, volume) {
      const gate = audio.createGain(),
        source = audio.createBufferSource(),
        filter = eq('bandpass', 1500);
      drop('triangle', 240, 150, 0.06, time, 0.18, 0.7 * volume);
      source.buffer = noiseBuffer;
      filter.Q.value = 0.5;
      gate.gain.setValueAtTime(0.65 * volume, time);
      gate.gain.linearRampToValueAtTime(0.3 * volume, time + 0.24);
      gate.gain.linearRampToValueAtTime(0, time + 0.26);
      source.connect(filter);
      filter.connect(gate);
      gate.connect(drums);
      source.start(time, Math.random() * 0.5);
      source.stop(time + 0.27);
    },
    rim(time, volume) {
      drop('triangle', 1750, 1600, 0.02, time, 0.04, 0.7 * volume);
    },
    tom(time, volume) {
      drop('sine', 190, 75, 0.2, time, 0.38, 0.8 * volume);
      hit('lowpass', 900, time, 0.05, 0.3 * volume);
    },
    // The low and the sharp stroke of a hand drum.
    dum(time, volume) {
      drop('sine', 165, 82, 0.05, time, 0.34, 0.9 * volume);
      hit('lowpass', 1200, time, 0.02, 0.4 * volume);
    },
    tek(time, volume) {
      drop('triangle', 1050, 760, 0.02, time, 0.06, 0.4 * volume);
      hit('bandpass', 3400, time, 0.05, 0.9 * volume);
    },
    hat: (time, volume) => hit('highpass', 8500, time, 0.035, 0.28 * volume),
    openHat: (time, volume) => hit('highpass', 7000, time, 0.12, 0.5 * volume),
    ride: (time, volume) => hit('bandpass', 6200, time, 0.09, 0.28 * volume),
    shaker: (time, volume) => hit('bandpass', 7500, time, 0.045, 0.3 * volume),
    brush: (time, volume) => hit('bandpass', 4200, time, 0.14, 0.32 * volume),
    clank(time, volume) {
      drop('square', 311, 308, 0.09, time, 0.09, 0.07 * volume);
      drop('square', 467, 462, 0.06, time, 0.06, 0.055 * volume);
    },
  };

  const fmVoice = (name) => (note) => fm(name, note.frequency, note.time, note.length, note.volume, note.out);
  // `shape` returns the synth settings, so they can follow the intensity.
  const synthVoice = (shape) => (note) =>
    synth(shape(note), note.frequency, note.time, note.length, note.volume, note.out);
  const cleanString = pluckString(130);

  // Instruments with a pitch take a note: frequency, time, length, volume, out, the part and the step.
  const VOICES = {
    brass: fmVoice('brass'),
    stab: fmVoice('stab'),
    pad: fmVoice('pad'),
    keys: fmVoice('keys'),
    piano: fmVoice('piano'),
    epiano: fmVoice('epiano'),
    bell: fmVoice('bell'),
    slap(note) {
      fm('slap', note.frequency, note.time, note.length, note.volume, note.out);
      playSub(note.frequency, note.time, note.length, 0.3);
    },
    // A saw and FM growl over a sub. Danger opens its filter.
    growl({ frequency, time, length }) {
      fm('growl', frequency, time, length, 0.3, growl);
      synth(
        {
          wave: 'sawtooth',
          detunes: [-14, 14],
          open: 500 + intensity * 2200,
          close: 160,
          fall: Math.max(0.12, length),
          q: 7,
        },
        frequency,
        time,
        length,
        0.2,
        growl,
      );
      playSub(frequency, time, length, 0.4);
    },
    sub: ({ frequency, time, length }) => playSub(frequency, time, length, 0.42),
    // A filter that opens and closes in time with the beat.
    wobble({ frequency, time, length, part }) {
      const middle = 700 + intensity * 500,
        filter = synth(
          { wave: 'sawtooth', detunes: [-12, 0, 1207], open: middle, q: 8 },
          frequency,
          time,
          length,
          0.3,
          growl,
        ),
        lfo = audio.createOscillator(),
        depth = audio.createGain();
      lfo.frequency.value = part.rates[bar % part.rates.length] / (stepLength * 4);
      depth.gain.value = -(middle - 150);
      lfo.connect(depth);
      depth.connect(filter.frequency);
      lfo.start(time);
      lfo.stop(time + length + 0.05);
      playSub(frequency, time, length, 0.45);
    },
    // Two saws drifting against each other, the sound of drum and bass.
    reese({ frequency, time, length, volume }) {
      synth(
        { wave: 'sawtooth', detunes: [-22, 22, 5], open: 420 + intensity * 900, q: 2, release: 0.02 },
        frequency,
        time,
        length,
        volume,
        growl,
      );
      playSub(frequency, time, length, 0.45);
    },
    synthBass({ frequency, time, length, volume }) {
      synth(
        { wave: 'sawtooth', detunes: [-6, 6], open: 900 + intensity * 1800, close: 220, fall: 0.16, q: 4 },
        frequency,
        time,
        length,
        volume * 0.5,
        subs,
      );
      playSub(frequency, time, length, 0.3);
    },
    upright({ frequency, time, length, volume }) {
      playString(cleanString, frequency, time, length, volume * 0.6, subs);
      playSub(frequency, time, Math.min(length, 0.3), 0.35);
    },
    pick({ frequency, time, length, volume }) {
      playString(cleanString, frequency, time, length, volume, growl);
      playSub(frequency, time, length, 0.35);
    },
    // Two strings per note, a touch apart, as on a santur or an oud.
    pluck({ frequency, time, length, volume, out }) {
      const ring = Math.max(length, 0.5);
      playString(cleanString, frequency, time, ring, volume * 0.6, out);
      playString(cleanString, frequency * 1.004, time + 0.012, ring, volume * 0.45, out);
    },
    guitars: ({ frequency, time, length }) => playGuitars(frequency, time, length),
    solo({ frequency, time, length }) {
      playString(soloist.string, frequency, time, length, 0.9, soloist.input);
      playString(soloist.string, frequency * 1.003, time, length, 0.6, soloist.input);
    },
    acid: ({ frequency, time, volume, i }) => playAcid(frequency, time, volume, i % 8 === 3 || i % 8 === 6),
    square: synthVoice(() => ({ wave: 'square', detunes: [0], open: 2500 + intensity * 3000, release: 0.03 })),
    supersaw: synthVoice(() => ({
      wave: 'sawtooth',
      detunes: [-13, 0, 11],
      open: 2600 + intensity * 4000,
      release: 0.05,
    })),
    strings: synthVoice(() => ({
      wave: 'sawtooth',
      detunes: [-8, 8],
      open: 1500 + intensity * 1200,
      attack: 0.09,
      release: 0.12,
      vibrato: 9,
    })),
    organ: synthVoice(() => ({ wave: pipes, detunes: [0], open: 4500, attack: 0.008, release: 0.025, vibrato: 6 })),
    flute: synthVoice(() => ({ wave: 'triangle', detunes: [0], open: 2200, attack: 0.05, release: 0.05, vibrato: 16 })),
    choir({ frequency, time, length, volume }) {
      synth(
        { wave: 'sawtooth', detunes: [-10, 9], open: 5000, attack: 0.25, release: 0.2, vibrato: 10 },
        frequency,
        time,
        length,
        volume,
        mouth,
      );
    },
  };

  function playDrums(time, i, steps) {
    // The last beat of a section announces the next one.
    const fill = bar === 7 && i >= steps - 4;
    if (section === 'r') {
      // A riser and a snare roll wind up, then a beat of silence before the drop.
      const progress = (bar * steps + i) / (steps * 8);
      if (fill) return;
      hit('bandpass', 400 + 7000 * progress * progress, time, stepLength * 1.3, 0.04 + 0.3 * progress);
      if (bar >= 4 && bar < 7 && i % 4 === 0) kick(time);
      if (bar >= 2 && i % (bar < 4 ? 4 : bar < 6 ? 2 : 1) === 0) snare(time, 0.15 + progress * 0.6);
      return;
    }
    if (i === 0 && (bar === 0 || (bar === 4 && section === 'd'))) hit('highpass', 4500, time, 1.3, bar ? 0.2 : 0.4);
    if (fill && section !== 'b') {
      DRUMS.tom(time, 0.6 + (i - steps + 4) * 0.12);
      snare(time, 0.3 + (i - steps + 4) * 0.12);
    }
    // Danger adds a steady hat to every song.
    if (intensity > 0.5) DRUMS.hat(time, 0.7);
  }
  function playParts(time, i, steps) {
    const ending = bar === 7 && i >= steps - 4;
    if (section === 'r' && ending) return;
    for (const part of track.parts) {
      if ((part.in && !part.in.includes(section)) || intensity < (part.above || 0)) continue;
      const lines = part.hits || part.notes || part.arp || part.strike,
        line = typeof lines === 'string' ? lines : lines[bar % lines.length];
      if (line[i] === '.' || line[i] === '-') continue;
      if (part.hits) {
        if (!ending || section === 'b') DRUMS[part.play](time, line[i] === 'o' ? 0.35 : 1);
        continue;
      }
      const chord = track.chords[bar % track.chords.length],
        digit = noteAt(line, i),
        length = stepLength * held(line, i) * 0.95,
        sides = part.echo ? wet : dry;
      let pitches;
      if (part.strike) pitches = chord;
      else if (part.arp) pitches = [chord[digit % chord.length] + 12 * Math.floor(digit / chord.length)];
      else pitches = [digit + (part.follow ? track.roots[bar % track.roots.length] : 0)];
      pitches.forEach((semitones, k) => {
        // Notes below a guitar's or bass guitar's lowest string move up an octave.
        if (part.follow && semitones < 0) semitones += 12;
        const note = { frequency: pitched(semitones, part.at || 2), time, length, volume: part.volume || 1, part, i };
        if (part.wide) {
          VOICES[part.play]({ ...note, out: sides.left });
          VOICES[part.play]({ ...note, frequency: note.frequency * 1.006, out: sides.right });
        } else
          VOICES[part.play]({ ...note, out: pitches.length > 1 ? (k % 2 ? sides.left : sides.right) : sides.center });
      });
    }
  }
  function nextTrack() {
    if (!queue.length) {
      queue = [...TRACKS];
      for (let i = queue.length - 1; i > 0; i--) {
        const k = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[k]] = [queue[k], queue[i]];
      }
      // Songs are taken from the end. A new shuffle must not open with the song that just played.
      if (queue.at(-1) === lastTrack) queue.reverse();
    }
    track = lastTrack = queue.pop();
    step = 0;
    startSong = true;
  }
  function playStep(time) {
    if (step === track.form.length * 8 * (track.steps || 16)) nextTrack();
    const steps = track.steps || 16,
      i = step % steps;
    // Speed and section change only on a bar line, so the beat stays solid.
    if (i === 0) {
      bar = (step / steps) % 8;
      stepLength = 15 / (track.bpm[0] + (track.bpm[1] - track.bpm[0]) * intensity);
      echo.delayTime.setTargetAtTime(stepLength * 3, time, 0.05);
      // Danger skips the quiet parts and goes straight to another drop.
      section = track.form[Math.floor(step / steps / 8)];
      if ('br'.includes(section) && intensity > 0.55) section = 'd';
    }
    if (startSong) {
      startSong = false;
      songVolume.gain.setTargetAtTime(track.volume, time, 0.01);
      room.gain.setTargetAtTime(track.room, time, 0.01);
    }
    const swung = time + (i % 2 ? (track.swing || 0) * stepLength : 0);
    playDrums(swung, i, steps);
    playParts(swung, i, steps);
  }
  return {
    get intensity() {
      return intensity;
    },
    start() {
      nextTrack();
      intensity = 0.2;
      nextTime = audio.currentTime + 0.1;
    },
    stop() {
      track = null;
    },
    // Call every frame. Notes are scheduled slightly ahead, so a slow frame never breaks the rhythm.
    update(target, dt) {
      if (!track) return;
      // Danger is felt at once but fades slowly.
      intensity += (target - intensity) * Math.min(1, dt * (target > intensity ? 2.5 : 0.7));
      if (nextTime < audio.currentTime) nextTime = audio.currentTime + 0.03;
      while (nextTime < audio.currentTime + LOOKAHEAD) {
        playStep(nextTime);
        nextTime += stepLength;
        step++;
      }
    },
  };
}
