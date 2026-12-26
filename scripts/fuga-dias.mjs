/* Escolhe a fuga de cada dia: para cada noite, vai experimentando sorteios até um se fazer com as três estrelas e não ser de caras, e escreve js/data/fuga-dias.js.
   node scripts/fuga-dias.mjs   (usa todos os processadores; correr sempre que js/logic/fuga.js ou js/logic/fuga-dia.js mudem as regras ou as salas) */
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { cpus } from "node:os";
import { writeFileSync } from "node:fs";
import { serve } from "../testes/ajuda-fuga.mjs";
const D = globalThis.SalaLogica.fugaDia;

if (isMainThread) {
  const total = +process.argv[2] || D.CICLO, n = cpus().length, r = Array(total), porque = {}; let falta = n, prox = 0;
  for (let i = 0; i < n; i++) { const w = new Worker(new URL(import.meta.url)); const da = () => prox < total ? w.postMessage(prox++) : w.terminate(); w.on("message", m => { r[m.n] = m; for (const k of m.nao) porque[k] = (porque[k] || 0) + 1; da(); }); w.on("error", e => { console.error(e); process.exit(1); }); w.on("exit", () => { if (!--falta) fim(); }); da(); }
  const fim = () => {
    const mau = r.filter(m => m.s == null); if (mau.length) { console.error("Sem saída: " + mau.map(m => m.n)); process.exit(1); }
    const t = r.map(m => m.casa).sort((a, b) => a - b); console.log("recusadas", porque, "tempos", t[0], t[t.length >> 1], t[t.length - 1], "mais sorteios", Math.max(...r.map(m => m.s)));
    if (total !== D.CICLO) return; const txt = r.map(m => m.s.toString(36) + Math.ceil(m.casa / 100).toString(36).padStart(2, "0")).join("");
    writeFileSync(new URL("../js/data/fuga-dias.js", import.meta.url), "/* Feito por scripts/fuga-dias.mjs, não se mexe à mão. Por cada noite da Fuga do dia, três caracteres: o sorteio que vale e o tempo a bater, em décimos de segundo (base 36). */\n(typeof globalThis !== \"undefined\" ? globalThis : self).SALA_FUGA_DIAS = \"" + txt + "\";\n");
  };
} else parentPort.on("message", n => { const nao = []; for (let s = 0; s < 36; s++) { const q = serve(D.monta(n, s)); if (!q.nao) return parentPort.postMessage({ n, s, casa: q.casa, nao }); nao.push(q.nao); } parentPort.postMessage({ n, s: null, nao }); });
