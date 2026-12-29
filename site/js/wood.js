/** Habillage en bois du plateau, pour le parc. */

const FRAME = "#6b4426";
const HOLE = "#3b2212";

// Couleur du bois de chaque tuile, de 2 à 8192.
const WOOD = [
  null, "#f0dcb0", "#e6c78c", "#dba962", "#cc8b41", "#b96f31", "#9d5729", "#7d4526",
  "#5c3421", "#8a2f22", "#b63d1f", "#e2a21d", "#241b18", "#1f5a52",
];
const FONT_SIZES = [0, 0.56, 0.52, 0.42, 0.32, 0.26, 0.22]; // selon le nombre de chiffres

export const wood = {
  margin: 0.08,

  drawBackground(context, size, cells, side) {
    drawPlank(context, 0, 0, size, size, size * 0.035, FRAME, 5, 3.4);
    context.lineWidth = size * 0.008;
    context.strokeStyle = "rgba(255,226,170,.35)";
    path(context, size * 0.004, size * 0.004, size * 0.992, size * 0.992, size * 0.033);
    context.stroke();

    for (const [x, y] of cells) {
      fill(context, "rgba(255,220,160,.22)", x, y + size * 0.004, side, side, side * 0.1);
      fill(context, HOLE, x, y, side, side, side * 0.1);
      fill(context, "rgba(0,0,0,.28)", x, y, side, side * 0.07, side * 0.06);
    }
  },

  drawTile(context, tile, side, margin) {
    const radius = side * 0.1;
    const color = WOOD[Math.min(tile, WOOD.length - 1)];

    // Ombre, tranche, puis planche
    fill(context, "rgba(20,8,2,.5)", margin, margin + side * 0.055, side, side, radius);
    fill(context, "#2b1609", margin, margin + side * 0.03, side, side, radius);
    drawPlank(context, margin, margin, side, side, radius, color, tile, 1);

    // Arête claire, et filet autour des tuiles 2048 et plus
    context.lineWidth = side * 0.022;
    context.strokeStyle = "rgba(255,244,214,.42)";
    path(context, margin + side * 0.02, margin + side * 0.02, side * 0.96, side * 0.96, radius * 0.85);
    context.stroke();
    if (tile >= 11) {
      context.lineWidth = side * 0.03;
      context.strokeStyle = tile === 11 ? "#6d3d08" : "#e9b93c";
      path(context, margin + side * 0.055, margin + side * 0.055, side * 0.89, side * 0.89, radius * 0.75);
      context.stroke();
    }

    // Nombre gravé : une ombre décalée, puis le nombre
    const text = String(2 ** tile);
    const isDark = tile > 4 && tile !== 11; // bois foncé, donc nombre clair
    context.font = `800 ${side * FONT_SIZES[text.length]}px "National Park", Overpass, sans-serif`;
    context.textAlign = "center";
    const box = context.measureText(text);
    const x = margin + side / 2;
    const y = x + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
    context.fillStyle = isDark ? "rgba(20,6,0,.55)" : "rgba(255,246,220,.6)";
    context.fillText(text, x, y + (isDark ? -1 : 1) * side * 0.016);
    context.fillStyle = tile === 12 ? "#f4c94e" : isDark ? "#fff1d2" : "#3a1f0d";
    context.fillText(text, x, y);
  },
};

function path(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function fill(context, color, x, y, width, height, radius) {
  context.fillStyle = color;
  path(context, x, y, width, height, radius);
  context.fill();
}

/** Planche avec ses veines et un nœud. `seed` fixe le motif, `density` le nombre de veines. */
function drawPlank(context, x, y, width, height, radius, color, seed, density) {
  let state = seed * 7919 + 13;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;

  context.save();
  path(context, x, y, width, height, radius);
  context.clip();
  context.fillStyle = color;
  context.fillRect(x, y, width, height);

  const count = Math.round(15 * density);
  const knotY = y + height * (0.25 + random() * 0.5);
  const knotX = x + width * (0.15 + random() * 0.7);
  for (let i = 0; i < count; i++) {
    const startY = y + (height * (i + random())) / count;
    const waviness = height * 0.035 * random();
    const frequency = 3 + random() * 3;
    const phase = random() * 6;
    context.strokeStyle =
      random() < 0.62
        ? `rgba(45,18,4,${0.1 + random() * 0.2})`
        : `rgba(255,236,196,${0.08 + random() * 0.14})`;
    context.lineWidth = (height * (0.006 + random() * 0.016)) / Math.sqrt(density);
    context.beginPath();
    for (let j = 0; j <= 14; j++) {
      const px = x + (width * j) / 14;
      const dx = (px - knotX) / (width * 0.16);
      const dy = (startY - knotY) / (height * 0.2);
      const bend = Math.sign(dy) * height * 0.045 * Math.exp(-dx * dx - dy * dy); // contourne le nœud
      context.lineTo(px, startY + Math.sin((j / 14) * frequency + phase) * waviness + bend);
    }
    context.stroke();
  }
  context.restore();
}
