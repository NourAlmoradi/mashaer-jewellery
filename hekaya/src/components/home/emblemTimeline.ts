/** The part of the logo artwork that public/brand/emblem.webp covers, in artwork units. */
export const EMBLEM_VIEW = { x: 372, y: 108, width: 530, height: 640 } as const;

/** Centre of the pink stone, in artwork units. */
export const GEM_CENTRE = { x: 450, y: 271 } as const;

/** Seconds from the start of the scene until the first stroke begins and the last one ends. */
export const DRAW_FROM = 1.5;
export const DRAWN_AT = DRAW_FROM + 2.75;

/** Centre lines of the emblem in drawing order; `start` is relative to DRAW_FROM, in seconds. */
export const STROKES = [
  { start: 0, duration: 1.5, d: "M548 148C650 104 766 130 824 215C884 300 902 400 882 475C862 560 810 602 760 590C703 575 698 510 712 450C725 380 745 330 812 294" },
  { start: 0.9, duration: 0.9, d: "M812 292C740 315 690 380 655 440C630 485 610 515 598 552C572 480 588 400 605 350C620 290 650 248 700 246" },
  { start: 1.45, duration: 1.1, d: "M700 244C600 262 490 360 440 430C400 500 428 590 490 645C560 708 660 708 730 682C785 660 818 630 840 596" },
  { start: 1.5, duration: 0.6, d: "M438 316C392 360 378 430 390 500C402 560 430 600 470 640" },
  { start: 1.75, duration: 0.5, d: "M612 330C580 400 545 480 505 525C485 545 465 545 440 543" },
  { start: 1.9, duration: 0.6, d: "M631 602C610 550 552 546 548 600C548 640 600 672 645 696" },
  { start: 2.05, duration: 0.7, d: "M631 602C655 550 720 552 716 610C706 660 640 680 620 730V760" },
] as const;
