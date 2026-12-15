// Compares a decision-model run (decision.ts) with real outcomes and the production Claude judge.
//   bun tools/proposal-eval/decision-analyze.ts [--run d2-d1]
import fs from 'fs'
import path from 'path'
import { parseArgs } from 'util'
import { createAdminClient } from '@/db/edge'
import { loadProjects, mentionsGrantmakingAi, reachedMin, RESULTS_DIR } from './lib'
import type { DecisionRow } from './decision'

const { values: args } = parseArgs({ options: { run: { type: 'string', default: 'd2-d1' } } })
const rows = new Map<string, DecisionRow>()
for (const l of fs.readFileSync(path.join(RESULTS_DIR, `${args.run}.jsonl`), 'utf8').split('\n')) {
  if (!l) continue
  const r: DecisionRow = JSON.parse(l)
  if (r.answers) rows.set(r.project_id, r)
}
const projects = await loadProjects()
const { data: evals } = await createAdminClient()
  .from('project_ai_evals')
  .select('project_id, score, p_min_funding, created_at')
  .order('created_at')
  .throwOnError()
const claude = new Map<string, { score: number; p: number }>()
for (const e of evals ?? [])
  if (e.score !== null && e.p_min_funding !== null)
    claude.set(e.project_id, { score: e.score, p: e.p_min_funding })

function auc(xs: number[], ys: boolean[]) {
  const pos = xs.filter((_, i) => ys[i]),
    neg = xs.filter((_, i) => !ys[i])
  let s = 0
  for (const a of pos) for (const b of neg) s += a > b ? 1 : a === b ? 0.5 : 0
  return s / (pos.length * neg.length)
}
function brierSkill(ps: number[], ys: boolean[]) {
  const base = ys.filter(Boolean).length / ys.length
  const b = ps.reduce((s, p, i) => s + (p - +ys[i]) ** 2, 0) / ps.length
  const b0 = ys.reduce((s, y) => s + (base - +y) ** 2, 0) / ys.length
  return 1 - b / b0
}
function corr(a: number[], b: number[]) {
  const m = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length
  const ma = m(a),
    mb = m(b)
  let n = 0,
    da = 0,
    db = 0
  for (let i = 0; i < a.length; i++) {
    n += (a[i] - ma) * (b[i] - mb)
    da += (a[i] - ma) ** 2
    db += (b[i] - mb) ** 2
  }
  return n / Math.sqrt(da * db)
}

const closed = projects.filter(
  (p) =>
    rows.has(p.id) && claude.has(p.id) && reachedMin(p.stage) !== null && !mentionsGrantmakingAi(p)
)
const y = closed.map((p) => reachedMin(p.stage)!)
const A = (k: string, f = 'score') => closed.map((p) => rows.get(p.id)!.answers![k][f] as number)
const out: Record<string, any> = {
  n_closed: closed.length,
  n_funded: y.filter(Boolean).length,
  base_rate: y.filter(Boolean).length / y.length,
  auc: {} as Record<string, number>,
}
for (const k of ['creator', 'idea', 'impact', 'tractability', 'neglectedness', 'overall'])
  out.auc[`d2_${k}`] = auc(A(k), y)
const d2p = A('reaches_min', 'noul'),
  fo = A('follow_on', 'noul')
out.auc.d2_reaches_min = auc(d2p, y)
out.auc.d2_follow_on = auc(fo, y)
out.auc.claude_p = auc(
  closed.map((p) => claude.get(p.id)!.p),
  y
)
out.auc.claude_score = auc(
  closed.map((p) => claude.get(p.id)!.score),
  y
)
out.d2_mean_p = d2p.reduce((s, v) => s + v, 0) / d2p.length
out.claude_mean_p = closed.reduce((s, p) => s + claude.get(p.id)!.p, 0) / closed.length
out.brier_skill = {
  d2_reaches_min: brierSkill(d2p, y),
  claude_p: brierSkill(
    closed.map((p) => claude.get(p.id)!.p),
    y
  ),
}
const both = projects.filter((p) => rows.has(p.id) && claude.has(p.id))
out.corr_overall_vs_claude_score = corr(
  both.map((p) => rows.get(p.id)!.answers!.overall.score),
  both.map((p) => claude.get(p.id)!.score)
)
out.corr_p = corr(
  both.map((p) => rows.get(p.id)!.answers!.reaches_min.noul),
  both.map((p) => claude.get(p.id)!.p)
)
// dimension intercorrelations
const dims = ['creator', 'idea', 'impact', 'tractability', 'neglectedness', 'overall']
const all = projects.filter((p) => rows.has(p.id))
out.dim_corr = Object.fromEntries(
  dims.map((a) => [
    a,
    Object.fromEntries(
      dims.map((b) => [
        b,
        +corr(
          all.map((p) => rows.get(p.id)!.answers![a].score),
          all.map((p) => rows.get(p.id)!.answers![b].score)
        ).toFixed(2),
      ])
    ),
  ])
)
out.mean_confidence = Object.fromEntries(
  [...dims, 'reaches_min', 'follow_on'].map((k) => [
    k,
    all.reduce((s, p) => s + rows.get(p.id)!.answers![k].confidence, 0) / all.length,
  ])
)
// calibration bins for d2 p
const bins = [0, 0.05, 0.1, 0.2, 0.4, 1.01]
out.calibration = bins.slice(0, -1).map((lo, i) => {
  const idx = d2p
    .map((p, j) => [p, j] as const)
    .filter(([p]) => p >= lo && p < bins[i + 1])
    .map(([, j]) => j)
  return {
    bin: `${lo}-${bins[i + 1]}`,
    n: idx.length,
    mean_p: idx.reduce((s, j) => s + d2p[j], 0) / (idx.length || 1),
    funded: idx.filter((j) => y[j]).length / (idx.length || 1),
  }
})
console.log(JSON.stringify(out, null, 2))
fs.writeFileSync(path.join(RESULTS_DIR, `${args.run}-analysis.json`), JSON.stringify(out, null, 2))

// Cross-validated recalibration: logistic regression on logit(p) (+ amounts), 10 x 5-fold.
function fitLogit(X: number[][], y: boolean[], iters = 50) {
  const k = X[0].length
  let w = new Array(k).fill(0)
  for (let it = 0; it < iters; it++) {
    const g = new Array(k).fill(0),
      H = Array.from({ length: k }, () => new Array(k).fill(0))
    X.forEach((x, i) => {
      const p = 1 / (1 + Math.exp(-x.reduce((s, v, j) => s + v * w[j], 0)))
      for (let a = 0; a < k; a++) {
        g[a] += (p - +y[i]) * x[a]
        for (let b = 0; b < k; b++) H[a][b] += p * (1 - p) * x[a] * x[b]
      }
    })
    for (let a = 0; a < k; a++) H[a][a] += 1e-3
    // solve H d = g (Gaussian elimination)
    const M = H.map((r, i) => [...r, g[i]])
    for (let c = 0; c < k; c++) {
      let piv = c
      for (let r = c + 1; r < k; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r
      ;[M[c], M[piv]] = [M[piv], M[c]]
      for (let r = 0; r < k; r++)
        if (r !== c) {
          const f = M[r][c] / M[c][c]
          for (let j = c; j <= k; j++) M[r][j] -= f * M[c][j]
        }
    }
    w = w.map((v, i) => v - M[i][k] / M[i][i])
  }
  return w
}
const lg = (p: number) =>
  Math.log(Math.max(1e-4, Math.min(1 - 1e-4, p)) / (1 - Math.max(1e-4, Math.min(1 - 1e-4, p))))
function cv(feats: number[][]) {
  const preds = new Array(y.length).fill(0)
  let seed = 1
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const R = 10
  for (let r = 0; r < R; r++) {
    const fold = y.map(() => Math.floor(rnd() * 5))
    for (let f = 0; f < 5; f++) {
      const tr = y.map((_, i) => i).filter((i) => fold[i] !== f)
      const w = fitLogit(
        tr.map((i) => feats[i]),
        tr.map((i) => y[i])
      )
      y.forEach((_, i) => {
        if (fold[i] === f)
          preds[i] += 1 / (1 + Math.exp(-feats[i].reduce((s, v, j) => s + v * w[j], 0))) / R
      })
    }
  }
  return {
    auc: auc(preds, y),
    brier_skill: brierSkill(preds, y),
    mean_p: preds.reduce((s, v) => s + v, 0) / preds.length,
  }
}
const amt = closed.map((p) => [
  Math.log(p.min_funding + 1),
  Math.log((p.funding_goal + 1) / (p.min_funding + 1)),
])
out.recalibrated = {
  d2: cv(d2p.map((p) => [1, lg(p)])),
  d2_plus_amounts: cv(d2p.map((p, i) => [1, lg(p), ...amt[i]])),
  d2_all_answers_plus_amounts: cv(
    closed.map((p, i) => [
      1,
      lg(d2p[i]),
      lg(fo[i]),
      ...['creator', 'idea', 'impact', 'tractability', 'neglectedness', 'overall'].map(
        (k) => rows.get(p.id)!.answers![k].score
      ),
      ...amt[i],
    ])
  ),
  claude: cv(closed.map((p) => [1, lg(claude.get(p.id)!.p)])),
  claude_plus_amounts: cv(closed.map((p, i) => [1, lg(claude.get(p.id)!.p), ...amt[i]])),
  claude_plus_d2_plus_amounts: cv(
    closed.map((p, i) => [1, lg(claude.get(p.id)!.p), lg(d2p[i]), ...amt[i]])
  ),
}
console.log(JSON.stringify(out.recalibrated, null, 2))
fs.writeFileSync(path.join(RESULTS_DIR, `${args.run}-analysis.json`), JSON.stringify(out, null, 2))
