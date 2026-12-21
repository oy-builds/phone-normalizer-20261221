// Fastest Phone Normalizer: one pass over the input bytes, no per-line strings.
// Reads the only file in /input, writes /output/<id>.out, one answer per line:
// E.164 form or INVALID, following the seven steps and 46-code table exactly.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const name = readdirSync("/input")[0];
const buf = readFileSync("/input/" + name);
const len = buf.length;
// Worst case output: an empty input line (1 byte) becomes "INVALID\n" (8 bytes).
const out = Buffer.allocUnsafe(len * 8 + 64);
let o = 0;
const d = new Uint8Array(80); // digit values of the current line

const INV = [73, 78, 86, 65, 76, 73, 68, 10]; // "INVALID\n"

// Tail starting at i (first letter or #) must be: marker, blanks, 1-6 digits,
// blanks, end of line. Markers: x, ext, ext., extension, # (any letter case).
function tailOk(i, e) {
  const c = buf[i] | 32;
  if (buf[i] === 35) {
    i++;
  } else if (c === 120) { // x
    i++;
  } else if (c === 101) { // e: ext, ext. or extension
    if (i + 2 >= e || (buf[i + 1] | 32) !== 120 || (buf[i + 2] | 32) !== 116) return false;
    i += 3;
    if (i < e && buf[i] === 46) {
      i++; // ext.
    } else if (i < e && (buf[i] | 32) === 101) { // extension: "ension" must follow
      if (i + 5 >= e) return false;
      const w = "ension";
      for (let k = 0; k < 6; k++) if ((buf[i + k] | 32) !== w.charCodeAt(k)) return false;
      i += 6;
    }
  } else {
    return false;
  }
  while (i < e && (buf[i] === 32 || buf[i] === 9)) i++;
  let n = 0;
  while (i < e && buf[i] >= 48 && buf[i] <= 57) { i++; n++; }
  if (n < 1 || n > 6) return false;
  while (i < e && (buf[i] === 32 || buf[i] === 9)) i++;
  return i === e;
}

let pos = 0;
while (pos < len) {
  let nl = buf.indexOf(10, pos);
  if (nl === -1) nl = len;
  let e = nl;
  if (e > pos && buf[e - 1] === 13) e--; // CR of a CR LF line end

  let n = 0;      // digits collected
  let plus = 0;
  let bad = 0;
  for (let i = pos; i < e; i++) {
    const c = buf[i];
    if (c >= 48 && c <= 57) {
      d[n++] = c - 48;
    } else if (c === 43) { // +
      if (plus || n > 0) { bad = 1; break; }
      plus = 1;
    } else if (c === 32 || c === 9 || c === 45 || c === 46 || c === 47 || c === 40 || c === 41) {
      // noise: space tab - . / ( )
    } else if (c === 35 || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)) {
      if (!tailOk(i, e)) bad = 1;
      break; // rest of the line is the extension tail
    } else {
      bad = 1;
      break;
    }
  }

  if (!bad && n > 0) {
    // Step 3: international prefix.
    let s = 0; // start of calling code within d
    if (!plus) {
      if (d[0] === 0 && n > 1 && d[1] === 0) {
        s = 2; // 00
      } else if (d[0] === 0 && n > 2 && d[1] === 1 && d[2] === 1) {
        s = 3; // 011
      } else if (d[0] === 0) {
        bad = 1; // trunk 0, no country named
      } else if (n === 10 && d[0] >= 2) {
        // Ten digits, first 2-9: North American national number.
        out[o++] = 43;
        out[o++] = 49;
        for (let i = 0; i < 10; i++) out[o++] = d[i] + 48;
        out[o++] = 10;
        pos = nl + 1;
        continue;
      }
    }
    if (!bad) {
      // Step 4: calling code. info packs trunk flag and allowed-length mask.
      let clen = 0;
      let trunk = 0;
      let mask = 0;
      const rem = n - s;
      if (rem <= 0) {
        bad = 1; // nothing after the international prefix
      } else if (d[s] === 1) {
        clen = 1; mask = 1 << 10;
      } else if (rem >= 2) {
        const v2 = d[s] * 10 + d[s + 1];
        switch (v2) {
          case 20: case 60: case 64: case 82:
            clen = 2; trunk = 1; mask = (1 << 8) | (1 << 9) | (1 << 10); break;
          case 27: case 31: case 33: case 40: case 41: case 61:
            clen = 2; trunk = 1; mask = 1 << 9; break;
          case 90: case 91: // Turkey, India: ten-digit national numbers
            clen = 2; trunk = 1; mask = 1 << 10; break;
          case 30: case 52:
            clen = 2; mask = 1 << 10; break;
          case 32: case 66:
            clen = 2; trunk = 1; mask = (1 << 8) | (1 << 9); break;
          case 34: case 48: case 56:
            clen = 2; mask = 1 << 9; break;
          case 39:
            clen = 2; mask = 0xfc0; break; // Italy: 6-11, keeps leading 0
          case 44: case 81: case 84: case 92:
            clen = 2; trunk = 1; mask = (1 << 9) | (1 << 10); break;
          case 45: case 47: case 65:
            clen = 2; mask = 1 << 8; break;
          case 46:
            clen = 2; trunk = 1; mask = (1 << 7) | (1 << 8) | (1 << 9); break;
          case 49:
            clen = 2; trunk = 1; mask = 0xfc0; break; // Germany: 6-11
          case 51:
            clen = 2; trunk = 1; mask = (1 << 8) | (1 << 9); break;
          case 55: case 86: // Brazil, China
            clen = 2; trunk = 1; mask = (1 << 10) | (1 << 11); break;
          case 94:
            clen = 2; trunk = 1; mask = 1 << 9; break;
          default:
            if (rem >= 3) {
              const v3 = v2 * 10 + d[s + 2];
              switch (v3) {
                case 212: case 254: case 380: case 966:
                  clen = 3; trunk = 1; mask = 1 << 9; break;
                case 234:
                  clen = 3; trunk = 1; mask = (1 << 8) | (1 << 10); break;
                case 351: case 420:
                  clen = 3; mask = 1 << 9; break;
                case 353:
                  clen = 3; trunk = 1; mask = (1 << 7) | (1 << 8) | (1 << 9); break;
                case 852:
                  clen = 3; mask = 1 << 8; break;
                case 886: case 971: case 972:
                  clen = 3; trunk = 1; mask = (1 << 8) | (1 << 9); break;
              }
            }
        }
      }
      if (clen === 0) {
        bad = 1;
      } else {
        let ns = s + clen; // start of national number
        if (trunk && ns < n && d[ns] === 0) ns++; // step 5: drop one trunk 0
        const natLen = n - ns;
        if (!(mask & (1 << natLen))) {
          bad = 1;
        } else if (d[s] === 1 && clen === 1) {
          if (d[ns] < 2) bad = 1; // North American: first digit 2-9
        } else if (d[ns] === 0 && !(d[s] === 3 && d[s + 1] === 9)) {
          bad = 1; // national number begins with 0 (Italy excepted)
        }
        if (!bad) {
          out[o++] = 43; // +
          for (let i = s; i < s + clen; i++) out[o++] = d[i] + 48;
          for (let i = ns; i < n; i++) out[o++] = d[i] + 48;
          out[o++] = 10;
        }
      }
    }
  }
  if (bad || n === 0) {
    for (let i = 0; i < 8; i++) out[o++] = INV[i];
  }
  pos = nl + 1;
}

writeFileSync("/output/" + name.replace(/\.in$/, ".out"), out.subarray(0, o));
