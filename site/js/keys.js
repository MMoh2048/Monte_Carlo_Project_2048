/** Habillage du plateau pour la salle de contrôle : des touches rétroéclairées. */

// [face, tranche, nombre] de chaque touche, de 2 à 8192 : une teinte par valeur.
const KEYS = [
  null,
  ["#40545f", "#263640", "#eef6f7"],
  ["#3f6fd8", "#254694", "#ffffff"],
  ["#17b3d1", "#0d7489", "#04232b"],
  ["#2fc07c", "#1b7a4d", "#04281a"],
  ["#b4de4a", "#769629", "#202c06"],
  ["#ffe45c", "#b89f25", "#332b04"],
  ["#ffb52e", "#b57912", "#331f02"],
  ["#ff8438", "#b0521a", "#331504"],
  ["#e8403a", "#96231f", "#ffffff"],
  ["#8f5cff", "#5835b0", "#ffffff"],
  ["#ff4fa8", "#a8266a", "#ffffff"],
  ["#ffffff", "#9fb8c0", "#0b1f25"],
  ["#0b1f25", "#000000", "#ffd24a"],
];
const FONT_SIZES = [0, 0.54, 0.5, 0.41, 0.3, 0.25, 0.22]; // selon le nombre de chiffres

// Le socle des touches, dans la salle de contrôle et dans la salle du champion
const BASES = {
  control: { frame: "#1b4350", well: "#071519", cell: "#0f2a32", edge: "#1d4552", dot: "#24525f" },
  steam: { frame: "#7a3f22", well: "#120706", cell: "#2c1512", edge: "#5a2c20", dot: "#6b3626" },
};

/** `accent` : couleur du cadre, celle de l'agent. */
export function keys(accent, base = "control") {
  const { frame, well, cell, edge: cellEdge, dot } = BASES[base];
  return {
    margin: 0.16,

    drawBackground(context, size, cells, side) {
      fill(context, frame, 0, 0, size, size, size * 0.045);
      fill(context, well, size * 0.012, size * 0.012, size * 0.976, size * 0.976, size * 0.036);
      stroke(context, accent, size * 0.006);

      for (const [x, y] of cells) {
        fill(context, cell, x, y, side, side, side * 0.16);
        stroke(context, cellEdge, Math.max(1, size * 0.003));
        context.fillStyle = dot;
        context.beginPath();
        context.arc(x + side / 2, y + side / 2, side * 0.045, 0, 2 * Math.PI);
        context.fill();
      }
    },

    drawTile(context, tile, side, margin) {
      const [face, edge, ink] = KEYS[Math.min(tile, KEYS.length - 1)];
      const radius = side * 0.16;

      // Halo à partir de 128, tranche, puis face
      if (tile > 6) {
        context.save();
        context.shadowColor = face;
        context.shadowBlur = margin * (tile > 9 ? 0.95 : 0.6);
        fill(context, edge, margin, margin, side, side, radius);
        context.restore();
      }
      fill(context, edge, margin, margin, side, side, radius);
      fill(context, face, margin, margin, side, side * 0.93, radius);
      path(context, margin + side * 0.022, margin + side * 0.022, side * 0.956, side * 0.886, radius * 0.86);
      stroke(context, "rgba(255,255,255,.38)", Math.max(1, side * 0.016));
      if (tile === 11) {
        path(context, margin + side * 0.06, margin + side * 0.06, side * 0.88, side * 0.81, radius * 0.7);
        stroke(context, "#ffffff", side * 0.028);
      }

      const text = String(2 ** tile);
      context.font = `800 ${side * FONT_SIZES[text.length]}px "National Park", Overpass, sans-serif`;
      context.textAlign = "center";
      const box = context.measureText(text);
      const y = margin + side * 0.465 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
      context.fillStyle = ink;
      context.fillText(text, margin + side / 2, y);
    },
  };
}

function path(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function fill(context, color, x, y, width, height, radius) {
  context.fillStyle = color;
  path(context, x, y, width, height, radius);
  context.fill();
}

/** Trace le contour de la dernière forme. */
function stroke(context, color, width) {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}
