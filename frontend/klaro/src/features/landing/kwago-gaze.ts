type Box = [left: number, top: number, width: number, height: number];
type Point = { x: number; y: number };

// Eye whites and pupil bounds measured from the last tile of peeking-sprite.png.
const restingEyes = [
  { white: [1020, 1066, 97, 97], pupil: [1076, 1091, 33, 48] },
  { white: [1127, 1069, 70, 82], pupil: [1136, 1096, 23, 38] },
] as const;

// Cardinal poses in eye-sprite.png, with the pupil search area and eye-white bounds.
const gazePoses: { white: Box; pupil: Box }[][] = [
  [{ white: [615, 614, 51, 57], pupil: [636, 631, 14, 20] }, { white: [670, 616, 43, 51], pupil: [678, 631, 13, 20] }],
  [{ white: [66, 613, 55, 58], pupil: [68, 627, 14, 22] }, { white: [127, 616, 46, 52], pupil: [124, 628, 14, 21] }],
  [{ white: [1126, 616, 52, 55], pupil: [1164, 629, 14, 19] }, { white: [1183, 617, 42, 49], pupil: [1213, 629, 13, 19] }],
  [{ white: [613, 73, 49, 60], pupil: [635, 72, 13, 18] }, { white: [667, 75, 41, 53], pupil: [675, 74, 13, 16] }],
  [{ white: [615, 1139, 52, 56], pupil: [636, 1180, 14, 15] }, { white: [671, 1142, 44, 52], pupil: [679, 1179, 14, 16] }],
];

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d", { willReadFrequently: true })!;
}

function gazeOffset(ctx: CanvasRenderingContext2D, { white, pupil }: { white: Box; pupil: Box }): Point {
  const [left, top, width, height] = pupil;
  const pixels = ctx.getImageData(left, top, width, height).data;
  let total = 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] >= 70 || pixels[i + 1] >= 57 || pixels[i + 2] >= 48 || pixels[i + 3] <= 160) continue;
    const pixel = i / 4;
    total++;
    sumX += pixel % width;
    sumY += Math.floor(pixel / width);
  }
  if (!total) return { x: 0, y: 0 };
  return {
    x: (left + sumX / total - white[0]) / white[2] - 0.5,
    y: (top + sumY / total - white[1]) / white[3] - 0.5,
  };
}

export function prepareGaze(peek: HTMLImageElement, gaze: HTMLImageElement, crop: Box) {
  const [left, top, width, height] = crop;
  const face = surface(width, height);
  face.drawImage(peek, left, top, width, height, 0, 0, width, height);
  const poses = surface(gaze.width, gaze.height);
  poses.drawImage(gaze, 0, 0);

  const eyes = restingEyes.map(({ white, pupil }, index) => {
    const [x, y, w, h] = pupil;
    const target = surface(w, h);
    const patch = face.getImageData(x - left, y - top, w, h);
    const outline = target.createImageData(w, h);
    const paper = [patch.data[0], patch.data[1], patch.data[2]];
    for (let i = 0; i < patch.data.length; i += 4) {
      const red = patch.data[i];
      const alpha = Math.min(1, (paper[0] - red) / (paper[0] - 38));
      if (alpha < 0.04 || red < patch.data[i + 1] || patch.data[i + 3] < 160) continue;
      for (let channel = 0; channel < 3; channel++) {
        outline.data[i + channel] = (patch.data[i + channel] - paper[channel] * (1 - alpha)) / alpha;
        patch.data[i + channel] = paper[channel];
      }
      outline.data[i + 3] = alpha * 255;
    }
    target.putImageData(outline, 0, 0);
    face.putImageData(patch, x - left, y - top);
    const [center, farLeft, farRight, up, down] = gazePoses.map((pose) => gazeOffset(poses, pose[index]));
    return {
      image: target.canvas,
      origin: { x: x - left, y: y - top },
      pupilCenter: { x: x + w / 2, y: y + h / 2 },
      whiteCenter: { x: white[0] + white[2] / 2, y: white[1] + white[3] / 2 },
      radius: { x: (white[2] - w) / 2 - 1, y: (white[3] - h) / 2 - 1 },
      size: { x: white[2], y: white[3] },
      center, farLeft, farRight, up, down,
    };
  });

  function targets(x: number, y: number): Point[] {
    return eyes.map((eye) => {
      const horizontal = eye.center.x + Math.abs(x) * ((x < 0 ? eye.farLeft : eye.farRight).x - eye.center.x);
      const vertical = eye.center.y + Math.abs(y) * ((y < 0 ? eye.up : eye.down).y - eye.center.y);
      const dx = horizontal * eye.size.x;
      const dy = vertical * eye.size.y;
      const scale = Math.max(1, Math.hypot(dx / eye.radius.x, dy / eye.radius.y));
      return {
        x: eye.whiteCenter.x + dx / scale - eye.pupilCenter.x,
        y: eye.whiteCenter.y + dy / scale - eye.pupilCenter.y,
      };
    });
  }

  function draw(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, offsets: Point[]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w / width, h / height);
    ctx.drawImage(face.canvas, 0, 0);
    eyes.forEach((eye, i) => ctx.drawImage(eye.image, eye.origin.x + offsets[i].x, eye.origin.y + offsets[i].y));
    ctx.restore();
  }

  return { targets, draw };
}
