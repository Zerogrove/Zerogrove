export type Paint = (c: CanvasRenderingContext2D, w: number, h: number, font: string) => void;

const box = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill = true) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) c.fill();
  else c.stroke();
};

const disc = (c: CanvasRenderingContext2D, x: number, y: number, r: number, fill = true) => {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) c.fill();
  else c.stroke();
};

export const word =
  (text: string): Paint =>
  (c, w, h, font) => {
    let size = 300;
    c.font = `700 ${size}px ${font}`;
    size = Math.min(size, (size * w * 0.96) / c.measureText(text).width);
    c.font = `700 ${size}px ${font}`;
    c.fillText(text, w / 2, h / 2 + size * 0.04);
  };

const chat: Paint = (c) => {
  c.lineWidth = 12;
  box(c, 60, 40, 480, 230, 46, false);
  c.beginPath();
  c.moveTo(130, 264);
  c.lineTo(120, 330);
  c.lineTo(205, 268);
  c.fill();
  disc(c, 135, 120, 30);
  box(c, 190, 96, 130, 17, 8);
  box(c, 190, 134, 270, 17, 8);
  box(c, 190, 172, 210, 17, 8);
};

const windowed: Paint = (c) => {
  c.lineWidth = 12;
  box(c, 90, 30, 420, 300, 22, false);
  box(c, 90, 30, 420, 50, 18);
  box(c, 130, 122, 190, 16, 6);
  box(c, 130, 162, 270, 16, 6);
  box(c, 130, 202, 120, 16, 6);
  box(c, 130, 252, 34, 34, 4);
};

const chip: Paint = (c) => {
  c.lineWidth = 14;
  box(c, 200, 80, 200, 200, 20, false);
  box(c, 250, 130, 100, 100, 10);
  for (let i = 0; i < 4; i++) {
    const o = 108 + i * 42;
    box(c, 150, o, 40, 14, 6);
    box(c, 410, o, 40, 14, 6);
    box(c, 120 + o, 30, 14, 40, 6);
    box(c, 120 + o, 290, 14, 40, 6);
  }
};

const cake: Paint = (c) => {
  box(c, 140, 230, 320, 90, 14);
  box(c, 190, 148, 220, 70, 12);
  for (const x of [230, 292, 354]) {
    box(c, x, 88, 16, 52, 5);
    c.beginPath();
    c.ellipse(x + 8, 62, 11, 19, 0, 0, Math.PI * 2);
    c.fill();
  }
};

const gift: Paint = (c) => {
  c.lineWidth = 14;
  box(c, 180, 160, 240, 170, 12, false);
  box(c, 160, 116, 280, 48, 10);
  box(c, 286, 160, 28, 170, 2);
  c.beginPath();
  c.ellipse(248, 76, 48, 26, 0.5, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.ellipse(352, 76, 48, 26, -0.5, 0, Math.PI * 2);
  c.stroke();
};

const vinyl: Paint = (c) => {
  c.lineWidth = 9;
  for (const r of [160, 136, 112, 88]) disc(c, 300, 180, r, false);
  c.lineWidth = 34;
  disc(c, 300, 180, 44, false);
};

const bars: Paint = (c) => {
  [90, 170, 250, 140, 300, 220, 120, 190, 80].forEach((h, i) => box(c, 78 + i * 50, 330 - h, 32, h, 10));
};

const embed: Paint = (c) => {
  c.lineWidth = 10;
  box(c, 80, 40, 440, 280, 20, false);
  box(c, 80, 40, 24, 280, 10);
  box(c, 140, 82, 190, 20, 8);
  box(c, 140, 126, 330, 15, 6);
  box(c, 140, 158, 280, 15, 6);
  box(c, 140, 204, 330, 82, 12);
};

const sets: Record<string, { glyphs: string[]; shapes: Paint[] }> = {
  zbr: { glyphs: ["Z", "{", "}", ";", "#", "/", "=", "."], shapes: [word("Z{ }"), chat] },
  zos: { glyphs: ["0", "1", "0", "1", "■", "▪", ":", "_"], shapes: [windowed, chip] },
  "track-birthdays": { glyphs: ["*", "+", "o", "•", "*", "'", "~", "+"], shapes: [cake, gift] },
  scrobbler: { glyphs: ["♪", "•", "♪", "|", "♫", "o", "•", "|"], shapes: [vinyl, bars] },
  bdtools: { glyphs: ["<", ">", "{", "}", "/", "$", "[", "]"], shapes: [word("</>"), embed] },
};

export const shapesFor = (slug: string, name: string) => {
  const set = sets[slug] ?? { glyphs: ["*", "+", "•", "o", "*", "+", "•", "."], shapes: [vinyl, word(name)] };
  return { glyphs: set.glyphs, paints: [word(name), ...set.shapes] as [Paint, Paint, Paint] };
};
