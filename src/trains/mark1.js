// SkyTrain Mark I (UTDC, from 1985): short boxy cars in pairs, six to a train, with a front folded around an emergency door. The last ones run on the Expo Line, in the colours of the buses.
const GREY = '#3f454b', BLUE = '#1b5cb8', GOLD = '#e9b22f', BLACK = '#14181c', BELT = 1.22;

export default {
  section: [[1.2, 0.5], [1.24, 0.95], [1.25, 1.6], [1.19, 2.6], [1.15, 2.78], [1.05, 2.94], [0.88, 3.04], [0.5, 3.11], [0, 3.13]],
  nose: { rake: [[0.5, 0.05], [1.2, 0], [2.7, 0.16], [2.95, 0.24], [3.13, 0.6]], round: [[0, 0], [0.4, 0], [0.44, 0.02], [1.2, 0.52], [1.26, 0.6]] },
  paint: GREY, lid: '#7d858b', ends: '#33393e', open: false, gap: 0.45, coupled: 0.45, decks: [0.8], train: ['cab', '-cab', 'cab', '-cab', 'cab', '-cab'],
  cars: { cab: {
    long: 12.25, nose: true, wheels: [3.9, -3.9], wheel: 0.24, axles: 1.7,
    side(pen) {
      pen.box(pen.back, 0.5, pen.ahead, BELT, BLUE); pen.shape([[-5.9, 0.5], [-5.9, 0.72], [-1, 1.0, 3], [1.6, 1.16], [0.4, 0.85, 3], [-2.6, 0.5]], '#b9b7ab'); pen.box(pen.back, BELT - 0.03, pen.ahead, BELT + 0.03, GOLD);
      for (const [a, b] of [[3.75, 5.2], [-1.35, 1.35], [-5.55, -3.75]]) { pen.box(a, 1.42, b, 2.42, BLACK, 0.12); pen.box(a + 0.05, 1.47, b - 0.05, 2.37, 'glass', 0.08); if (b - a > 2) pen.box(-0.025, 1.45, 0.025, 2.4, BLACK); }
      for (const x of [2.6, -2.6]) { pen.box(x - 0.75, 0.5, x + 0.75, 2.66, BLACK); pen.box(x - 0.7, 0.55, x + 0.7, 2.62, GREY); pen.box(x - 0.7, 0.55, x + 0.7, BELT, BLUE); pen.box(x - 0.7, BELT - 0.03, x + 0.7, BELT + 0.03, GOLD); for (const s of [-1, 1]) pen.box(x + s * 0.1, 1.42, x + s * 0.62, 2.42, 'glass', 0.08); pen.box(x - 0.012, 0.5, x + 0.012, 2.64, BLACK); }
    },
    roof(pen) { for (const x of [-3.2, 0, 3.2]) pen.box(x - 1, -0.55, x + 1, 0.55, '#6d757b', 0.06); pen.both(() => pen.box(pen.back, 0.8, pen.ahead, 0.83, '#676f75')); },
    boxes: [[5.95, 0, 0.28, 0.5, 0.4, 0.24, '#4a4f53']],
  } },
  sign: { front: [0, 2.785, 1.4, 2] },
  front(pen) {
    pen.box(-1.3, 0.5, 1.3, BELT, BLUE); pen.box(-1.3, BELT - 0.03, 1.3, BELT + 0.03, GOLD); pen.box(-0.42, 0.72, 0.42, 2.86, '#262b30', 0.05); pen.box(-0.38, 0.76, 0.38, 2.82, GREY, 0.05); pen.box(-0.38, BELT - 0.03, 0.38, BELT + 0.03, GOLD);
    pen.box(-0.29, 1.4, 0.29, 2.53, BLACK, 0.12); pen.box(-0.25, 1.44, 0.25, 2.49, 'glass', 0.1); pen.box(-0.42, 0.62, 0.42, 0.74, GOLD);
    pen.both(() => {
      pen.box(0.5, 1.36, 1.14, 2.53, BLACK, 0.14); pen.box(0.54, 1.4, 1.1, 2.49, 'glass #252d33', 0.12); pen.box(0.35, 1.4, 0.38, 1.7, '#c9a45a');
      pen.disc(0.98, 0.9, 0.12, '#11151a'); pen.disc(0.98, 0.9, 0.095, 'head'); pen.disc(0.94, 2.82, 0.07, 'tail');
    });
    pen.box(-0.74, 2.58, 0.74, 2.99, '#07090b', 0.04); // the real one says nowhere where it goes, but here one should be able to read it
  },
};
