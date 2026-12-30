function convolve(x, w, h, c, n, weights, bias, pool) {
  let stride = pool ? 2 : 1,
    W = (w - 2) / stride,
    H = (h - 2) / stride;
  let result = new Float32Array(n * H * W);
  for (let o = 0; o < n; o++)
    for (let y = 0; y < h - 2; y++)
      for (let col = 0; col < w - 2; col++) {
        let s = bias[o],
          p = o * c * 9;
        for (let d = 0; d < c; d++)
          for (let r = 0; r < 3; r++) {
            let j = (d * h + y + r) * w + col;
            s +=
              x[j] * weights[p++] +
              x[j + 1] * weights[p++] +
              x[j + 2] * weights[p++];
          }
        let k = (o * H + Math.floor(y / stride)) * W + Math.floor(col / stride);
        if (s > result[k]) result[k] = s;
      }
  return result;
}
// CPU inference for train_faces.py. Rotate the seat before bilinear sampling.
function normalizedFace(f, z) {
  const v = new Float32Array(432),
    mean = [0, 0, 0],
    angle = z <= 2 ? 0 : z - 2;
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 12; x++) {
      let a = x,
        b = y;
      for (let r = 0; r < angle; r++) [a, b] = [11 - b, a];
      let h = ((b + 0.5) * 14) / 12 - 0.5,
        low = Math.floor(h),
        w = h - low,
        j = 3 * (low * 12 + a);
      for (let c = 0; c < 3; c++) {
        let val = f[j + c] * (1 - w) + f[j + c + 36] * w;
        v[c * 144 + y * 12 + x] = val;
        mean[c] += val / 144;
      }
    }
  let sq = 0;
  for (let n = 0; n < 432; n++) {
    v[n] -= mean[(n / 144) | 0];
    sq += v[n] * v[n];
  }
  let scale = Math.sqrt(sq / 432 + 100);
  for (let n = 0; n < 432; n++) v[n] = Math.min(3, Math.max(-3, v[n] / scale));
  return v;
}
function faceScores(f, z) {
  let W = faceNet,
    x = normalizedFace(f, z);
  let h = convolve(x, 12, 12, 3, 14, W[0], W[1], true);
  let feat = convolve(h, 5, 5, 14, 24, W[2], W[3], false);
  let scores = W[5].slice();
  for (let i = 0; i < 35; i++)
    for (let j = 0; j < 216; j++) scores[i] += feat[j] * W[4][i * 216 + j];
  let max = Math.max(...scores),
    id = scores.indexOf(max),
    total = 0;
  for (let s of scores) total += Math.exp(s - max);
  return [id === 34 ? -1 : id, 1 / total];
}
function classifyFace(f, z) {
  if (f.length !== 504) return -2;
  let [id, conf] = faceScores(f, z);
  if (id === -1) return -2;
  if (id === 31 || conf < 0.95) return -2;
  return id;
}
