// alp1ne characters: what someone looks like, shared by the game (index.html) and the model maker (maker.html).
// A look is plain data (colours, hair, body shape) applied to the stock mannequin. It never changes the skeleton, so a
// custom character moves, falls and gets shot exactly like everyone else. Saved looks live in this browser and travel as codes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const DRESS = {
  skin: ['#f1d3b8', '#e2b48f', '#c48b62', '#94603e', '#5e3b25'],
  top: ['#2f4a6d', '#8c2f2f', '#e6e2d8', '#3d5c3a', '#d4a03e', '#1f1f22', '#6b4f7a', '#c75b39', '#7d8a96'],
  bottom: ['#273149', '#1c1c1e', '#4a4a48', '#6b5a44', '#33402c', '#5b6f8c'],
  shoe: ['#141414', '#e4e4e2', '#5a3d2a', '#2a2a30'],
  hair: ['#17120e', '#3b2a1e', '#5a3c24', '#a8834f', '#8a8580', '#b4472c'],
};
export const HAIR = { none: 0, short: 0.6, medium: 1.1, long: 1.7 };                 // how far down the back of the head it comes
export const SHAPE = ['build', 'muscle', 'belly', 'hips', 'head'];
// scanned people (Renderpeople free models), refitted to the mannequin's bones: they wear their own clothes and hair
export const BODIES = { eric: 'Eric', carla: 'Carla', claudia: 'Claudia',
  marcus: 'Marcus', kenji: 'Kenji', walt: 'Walt', dana: 'Dana', amara: 'Amara', lena: 'Lena' };   // (these six: built in Blender from MakeHuman's CC0 library, each on a skeleton of their own)
export const OWN_SKELETON = new Set(['marcus', 'kenji', 'walt', 'dana', 'amara', 'lena']);
const isBody = b => typeof b === 'string' && Object.prototype.hasOwnProperty.call(BODIES, b);
// one scan from its base64 script (scan-<key>-model.js): its skin, with white vertex colours for blood to stain, and its photo texture
export function loadScan(key) {
  return new Promise((resolve, reject) => {
    const g = '__SCAN_' + key.toUpperCase() + '_GLB', sc = document.createElement('script');
    sc.src = 'scan-' + key + '-model.js';
    sc.onload = () => {
      try {
        const bin = atob(window[g]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); delete window[g];
        new GLTFLoader().parse(buf.buffer, '', gl => {
          let m = null; gl.scene.traverse(o => { if (o.isSkinnedMesh) m = o; });
          if (!m) return reject(new Error(sc.src + ' has no body'));
          const geo = m.geometry; geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
          // someone with their own skeleton: where their joints are, and a material for see-through hair and cloth relief
          const own = !!m.userData.own, B = own && Object.fromEntries(m.skeleton.bones.map(b => [b.name.replace(/^mixamorig:?/, ''), b.position.clone()]));
          resolve({ geo, map: m.material.map, bones: B || null, inv: own ? m.skeleton.boneInverses : null, opt: own ? { normalMap: m.material.normalMap, alphaTest: 0.5, side: THREE.DoubleSide } : {} });
        }, reject);
      } catch (e) { reject(e); }
    };
    sc.onerror = () => reject(new Error(sc.src + ' did not load'));
    document.head.appendChild(sc);
  });
}
// put a body on a skeleton: move its bones (byName) to where that person's joints are, and tell its skins. The bones keep their
// names, order and turn, so the same animations drive everyone
export function wearSkeleton(byName, meshes, bones, inv) {
  for (const n in bones) if (byName[n]) { byName[n].position.copy(bones[n]); byName[n].userData.p0 = null; }
  meshes.forEach((m, i) => { m.skeleton = new THREE.Skeleton(m.skeleton.bones, Array.isArray(inv[0]) ? inv[i] : inv); });
}
const KEY = 'alp1ne-characters', OLD_KEY = 'ragdoll-city-characters';   // (saved under the game's old name: moved over once)
try { const v = localStorage.getItem(OLD_KEY); if (v !== null) { if (localStorage.getItem(KEY) === null) localStorage.setItem(KEY, v); localStorage.removeItem(OLD_KEY); } } catch (e) { /* storage blocked */ }

const pick = a => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// someone off the street: a random outfit and a little variety in build
export function randomLook() {
  return { v: 1, name: '', skin: pick(DRESS.skin), hair: Math.random() < 0.9 ? pick(DRESS.hair) : null, hairLen: Math.random() < 0.5 ? HAIR.short : HAIR.medium + Math.random() * 0.6,
    top: pick(DRESS.top), sleeves: Math.random() < 0.45 ? 'short' : 'long', bottom: pick(DRESS.bottom), shoe: pick(DRESS.shoe),
    build: rnd(-0.35, 0.45), muscle: rnd(0, 0.35), belly: Math.random() < 0.25 ? rnd(0.1, 0.6) : 0, hips: rnd(-0.3, 0.3), head: rnd(-0.12, 0.12) };
}

// anything read back (storage, a pasted code) is checked field by field; what doesn't fit gets a sensible default
export function cleanLook(o) {
  if (!o || typeof o !== 'object') return null;
  const hex = (v, d) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d;
  const num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d;
  return {
    v: 1, id: typeof o.id === 'string' ? o.id.slice(0, 40) : 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name: typeof o.name === 'string' ? o.name.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 24) : '',
    skin: hex(o.skin, DRESS.skin[1]), hair: o.hair === null ? null : hex(o.hair, DRESS.hair[0]), hairLen: num(o.hairLen, 0.3, 2, HAIR.short),
    top: hex(o.top, DRESS.top[0]), sleeves: o.sleeves === 'short' ? 'short' : 'long', bottom: hex(o.bottom, DRESS.bottom[0]), shoe: hex(o.shoe, DRESS.shoe[0]),
    build: num(o.build, -1, 1, 0), muscle: num(o.muscle, 0, 1, 0), belly: num(o.belly, 0, 1, 0), hips: num(o.hips, -1, 1, 0), head: num(o.head, -1, 1, 0),
    body: isBody(o.body) ? o.body : '',
  };
}

// ---- saved characters (this browser) ----
export function loadLooks() {
  try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.map(cleanLook).filter(Boolean) : []; } catch (e) { return []; }
}
export function saveLooks(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
}
export const STORAGE_KEY = KEY;

// ---- codes: a character as one line of text, to copy between browsers and devices ----
export function encodeLook(l) { const { id, ...rest } = l; return 'ALP1:' + btoa(unescape(encodeURIComponent(JSON.stringify(rest)))); }
export function decodeLooks(text) {   // every code in a piece of text (one or many, any separators)
  const out = [];
  for (const m of String(text).matchAll(/(?:ALP1|RC1):([A-Za-z0-9+/=]+)/g)) {
    try { const l = cleanLook(JSON.parse(decodeURIComponent(escape(atob(m[1]))))); if (l) { l.id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); out.push(l); } } catch (e) { /* not a code */ }
  }
  return out;
}

// ---- putting a look on a mesh (its geometry must be its own copy) ----
const boneNames = mesh => mesh.skeleton.bones.map(b => b.name.replace(/^mixamorig:?/, ''));

// colour each vertex by the bones that move it
export function paintByBone(mesh, pickColour) {
  const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = boneNames(mesh);
  const n = si.count, col = new Float32Array(n * 3);
  const bc = bones.map(b => pickColour(b));                                      // (each bone's colour, worked out once)
  for (let i = 0; i < n; i++) {
    let r = 0, gg = 0, b = 0;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), c = w > 0 && bc[si.getComponent(i, k)]; if (c) { r += c.r * w; gg += c.g * w; b += c.b * w; } }
    col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

// the body's rest shape: which bone mostly moves each vertex, which way the face points, the head's extent
function restInfo(mesh) {
  const g = mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, names = boneNames(mesh);
  const main = i => { let bk = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bk = k; } } return names[si.getComponent(i, bk)]; };
  const head = [], toe = [], foot = [];
  for (let i = 0; i < pos.count; i++) { const n = main(i); if (n === 'Head' || n === 'HeadTop_End') head.push(i); else if (/ToeBase/.test(n)) toe.push(i); else if (/Foot$/.test(n)) foot.push(i); }
  const mz = l => l.reduce((a, i) => a + pos.getZ(i), 0) / Math.max(1, l.length);
  return { head, fwd: toe.length && foot.length ? Math.sign(mz(toe) - mz(foot)) || 1 : 1 };
}

// hair: the top and back of the head (the face is the side the toes point to)
export function paintHair(mesh, col, len, info = restInfo(mesh)) {
  const g = mesh.geometry, pos = g.attributes.position, C = g.attributes.color, { head, fwd } = info;
  if (head.length < 20) return;
  let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const i of head) { const y = pos.getY(i), z = pos.getZ(i) * fwd; y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const h = y1 - y0, d = z1 - z0;
  for (const i of head) {
    const y = (pos.getY(i) - y0) / h, z = (pos.getZ(i) * fwd - z0) / d;          // 0 = chin / back of head, 1 = crown / face
    const k = smooth((y - (0.69 - 0.25 * (1 - z) * len)) / 0.05);                // the hairline: high at the brow, lower round the back
    if (k > 0) C.setXYZ(i, C.getX(i) + (col.r - C.getX(i)) * k, C.getY(i) + (col.g - C.getY(i)) * k, C.getZ(i) + (col.b - C.getZ(i)) * k);
  }
}

// body shape: each bone's flesh is pushed out from (or drawn in to) the line of the bone, blended by the skin weights so
// the joints stay smooth; a belly comes out at the front only; the head is scaled about its middle
export function shapeBody(mesh, L, info = restInfo(mesh)) {
  const B = L.build, M = L.muscle, H = L.hips, BE = L.belly, HD = L.head;
  if (!B && !M && !H && !BE && !HD) return;
  const g = mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, sk = mesh.skeleton, names = boneNames(mesh);
  const at = sk.boneInverses.map(m => new THREE.Vector3().setFromMatrixPosition(m.clone().invert()));   // each bone's joint, in the rest shape
  const index = new Map(sk.bones.map((b, i) => [b, i]));
  const tip = sk.bones.map(b => { const c = b.children.find(o => index.has(o)); return c ? at[index.get(c)] : null; });
  const out = names.map(n =>
    /^Spine2$/.test(n) ? 1 + 0.22 * B + 0.1 * M : /^Spine1?$/.test(n) ? 1 + 0.24 * B : /^Hips$/.test(n) ? 1 + 0.2 * B + 0.16 * H
    : /UpLeg$/.test(n) ? 1 + 0.22 * B + 0.12 * H + 0.08 * M : /Leg$/.test(n) ? 1 + 0.15 * B + 0.06 * M
    : /Shoulder$/.test(n) ? 1 + 0.1 * B + 0.18 * M : /ForeArm$/.test(n) ? 1 + 0.12 * B + 0.22 * M : /Arm$/.test(n) ? 1 + 0.18 * B + 0.32 * M
    : /Neck$/.test(n) ? 1 + 0.15 * B + 0.12 * M : 1);
  const belly = names.map(n => /^Spine1?$/.test(n) ? 0.75 * BE : /^Hips$/.test(n) ? 0.35 * BE : 0);
  const isHead = names.map(n => n === 'Head' || n === 'HeadTop_End');
  const hc = new THREE.Vector3();
  for (const i of info.head) hc.x += pos.getX(i), hc.y += pos.getY(i), hc.z += pos.getZ(i);
  hc.multiplyScalar(1 / Math.max(1, info.head.length));
  const hs = 1 + 0.18 * HD, v = new THREE.Vector3(), p = new THREE.Vector3(), acc = new THREE.Vector3(), ax = new THREE.Vector3(), r = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); acc.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k); if (w <= 0) continue;
      const b = si.getComponent(i, k);
      if (isHead[b]) p.copy(v).sub(hc).multiplyScalar(hs).add(hc);
      else if (tip[b] && out[b] !== 1 || belly[b]) {
        const a = at[b], t = tip[b] || a;
        ax.subVectors(t, a); const L2 = ax.lengthSq();
        const s = L2 > 1e-12 ? r.subVectors(v, a).dot(ax) / L2 : 0;
        const base = ax.multiplyScalar(s).add(a);                              // the nearest point on the bone's line
        r.subVectors(v, base);
        const front = r.z * info.fwd;
        p.copy(base).addScaledVector(r, out[b]);
        if (belly[b] && front > 0) p.z += info.fwd * front * belly[b];
      } else p.copy(v);
      acc.addScaledVector(p, w);
    }
    pos.setXYZ(i, acc.x, acc.y, acc.z);
  }
  pos.needsUpdate = true; g.computeBoundingSphere();
}

// the whole look: colours, hair, then shape (the hair is found on the unshaped head)
export function dressMesh(mesh, look) {
  if (look.body && mesh.userData.own) return;                                                // (built to their own shape already)
  if (look.body && mesh.userData.scan) { shapeBody(mesh, look, restInfo(mesh)); return; }    // (a scan keeps its own colours)
  const C = h => new THREE.Color(h);
  const skin = C(look.skin), top = C(look.top), bottom = C(look.bottom), shoe = C(look.shoe), short = look.sleeves === 'short';
  paintByBone(mesh, n => /Head|Neck|Hand|Thumb|Index|Middle|Ring|Pinky/.test(n) || (short && /ForeArm/.test(n)) ? skin : /Foot|Toe/.test(n) ? shoe : /UpLeg|Leg|Hips/.test(n) ? bottom : top);
  const info = restInfo(mesh);
  if (look.hair) paintHair(mesh, C(look.hair), look.hairLen, info);
  shapeBody(mesh, look, info);
}
