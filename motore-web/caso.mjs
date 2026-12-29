// Lo stesso generatore casuale di Godot (RandomNumberGenerator, PCG32): stesso seme, stessa partita sui due motori.
const M = (1n << 64n) - 1n, INC = 1442695040888963407n;
export class Caso {
  constructor(seme) { this.s = 0n; this.inc = ((INC << 1n) | 1n) & M; this.randi(); this.s = (this.s + BigInt.asUintN(64, BigInt(seme))) & M; this.randi(); }
  randi() {
    const v = this.s;
    this.s = (v * 6364136223846793005n + this.inc) & M;
    const x = Number((((v >> 18n) ^ v) >> 27n) & 0xffffffffn), r = Number(v >> 59n);
    return ((x >>> r) | (x << (-r & 31))) >>> 0;
  }
  randi_range(da, a) {
    if (da === a) return da;
    const n = a - da + 1, soglia = (2 ** 32 - n) % n;
    for (;;) { const r = this.randi(); if (r >= soglia) return da + (r % n); }
  }
}
export function mescola(a, caso) { for (let i = a.length - 1; i > 0; i--) { const j = caso.randi_range(0, i); [a[i], a[j]] = [a[j], a[i]]; } }
