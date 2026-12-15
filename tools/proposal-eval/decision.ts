// Scores proposals with a decision model (Gemini Decision 2 via OpenRouter's /api/v1/decisions).
// One request per project: the proposal is the shared `state`, each dimension is a question,
// and the model returns calibrated probabilities instead of text. ~$0.0005 per project.
//
//   bun tools/proposal-eval/decision.ts [--run-id d2-v1] [--project <slug>] [--limit N] [--concurrency 8]
//
// Resumable like run.ts: rows go to results/<run_id>.jsonl, projects already scored are skipped.
import fs from 'fs'
import path from 'path'
import { parseArgs } from 'util'
import { loadProjects, projectPrompt, RESULTS_DIR, type EvalProject } from './lib'

export const DECISION_MODEL = 'google/gemini-decision-2'
export const DECISION_PROMPT_VERSION = 'd1'

const CONTEXT = `The text below is a funding proposal posted on Manifund, a platform where individuals and small teams ask donors and regrantors for grants, mostly in AI safety, effective altruism, forecasting, and adjacent causes. A proposal receives money only if pledges reach its minimum funding amount. Judge substance over polish: fluent, well-formatted text with precise-sounding numbers is not by itself evidence of quality.`

const q = (instructions: string, criteria: string[]) => ({
  type: 'score' as const,
  instructions: `${CONTEXT}\n\n${instructions}`,
  criteria,
})
const yesNo = (instructions: string, yes: string, no: string) => ({
  type: 'noul' as const,
  instructions: `${CONTEXT}\n\n${instructions}`,
  criteria: { true_description: yes, false_description: no },
})

export const QUESTIONS = {
  creator: q(
    'How strong is the evidence that the people behind this proposal can execute it well? Consider relevant track record, credentials, prior output, and how specifically they describe what they have already done.',
    [
      'No evidence: anonymous or unverifiable, no relevant track record',
      'Weak: some background, but little that is relevant or checkable',
      'Moderate: relevant experience or prior work, but not yet a clear record of delivering',
      'Strong: a concrete, checkable record of relevant work delivered',
      'Exceptional: recognized experts or a team with outstanding relevant results',
    ]
  ),
  idea: q(
    'How good is the core idea: is it coherent, technically sound, and a sensible way to make progress on the problem it targets?',
    [
      'Incoherent, confused, or clearly unsound',
      'Weak: vague, or has a major flaw in its reasoning',
      'Reasonable: sensible but unremarkable',
      'Strong: well-reasoned, with a clear theory of change',
      'Excellent: an unusually insightful or well-targeted idea',
    ]
  ),
  impact: q(
    'If the project fully succeeds, how much good does it do for the world (its scale and importance, not its likelihood of success)?',
    [
      'Negligible or possibly harmful',
      'Small: benefits a few people or a narrow niche',
      'Moderate: a meaningful contribution within its field',
      'Large: could noticeably shift its field or help many people',
      'Very large: could matter at a civilizational or field-defining scale',
    ]
  ),
  tractability: q(
    'How likely is the project to achieve its stated goals with the money and time requested? Consider scope, plan concreteness, milestones, and budget realism.',
    [
      'Very unlikely: no workable plan, or wildly underfunded for its goals',
      'Unlikely: the plan has major gaps',
      'Plausible: a reasonable plan with real execution risk',
      'Likely: a concrete plan, appropriately scoped and budgeted',
      'Very likely: well-scoped deliverables that are clearly achievable',
    ]
  ),
  neglectedness: q(
    'How neglected is this work? Would it likely happen anyway, through other people, organizations, or funders, if this proposal went unfunded?',
    [
      'Not neglected: well-funded others are already doing essentially this',
      'Somewhat crowded: several similar efforts exist',
      'Moderately neglected: few others work on this specific angle',
      'Neglected: little comparable work exists',
      'Highly neglected: almost nobody else would do this',
    ]
  ),
  overall: q('Overall, how good a use of marginal philanthropic money is this proposal?', [
    'Not worth funding: incoherent, off-mission, spam-like, or very likely to fail',
    'Weak: doubtful merit, little sign the people can deliver, or low expected impact',
    'Reasonable: plausible idea and team, but nothing stands out',
    'Strong: sound idea, capable team, clear path to impact',
    'Exceptional: a donor would be making an unusually good bet',
  ]),
  reaches_min: yesNo(
    'Will this proposal reach its minimum funding on Manifund from the donors and regrantors there?',
    'It reaches its minimum funding on Manifund',
    'It closes without reaching its minimum funding'
  ),
  follow_on: yesNo(
    'Within two years, will this project or its team raise at least $250,000 in additional funding from other sources (for example Coefficient Giving, the Survival and Flourishing Fund, LTFF, venture investors, or government grants)?',
    'It raises at least $250,000 more from other funders within two years',
    'It does not raise $250,000 more from other funders within two years'
  ),
}

export type DecisionRow = {
  run_id: string
  model_requested: string
  model_served: string | null
  prompt_version: string
  project_id: string
  slug: string
  title: string
  answers: Record<string, any> | null
  error: string | null
  cost_usd: number
  input_tokens: number
  latency_ms: number
  scored_at: string
}

export async function decide(p: EvalProject) {
  const started = Date.now()
  const res = await fetch('https://openrouter.ai/api/v1/decisions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model: DECISION_MODEL, state: projectPrompt(p), questions: QUESTIONS }),
  })
  const body = (await res.json()) as any
  if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(body).slice(0, 500)}`)
  return { body, latency_ms: Date.now() - started }
}

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: {
      'run-id': { type: 'string', default: `d2-${DECISION_PROMPT_VERSION}` },
      project: { type: 'string', multiple: true },
      limit: { type: 'string' },
      concurrency: { type: 'string', default: '8' },
    },
  })
  const runId = args['run-id']!
  fs.mkdirSync(RESULTS_DIR, { recursive: true })
  const file = path.join(RESULTS_DIR, `${runId}.jsonl`)
  const done = new Set(
    fs.existsSync(file)
      ? fs
          .readFileSync(file, 'utf8')
          .split('\n')
          .filter(Boolean)
          .map((l) => JSON.parse(l) as DecisionRow)
          .filter((r) => r.answers)
          .map((r) => r.project_id)
      : []
  )
  let projects = (await loadProjects()).filter((p) => !done.has(p.id))
  if (args.project) projects = projects.filter((p) => args.project!.includes(p.slug))
  if (args.limit) projects = projects.slice(0, Number(args.limit))
  console.log(`${projects.length} to score (${done.size} done) -> ${file}`)

  let i = 0
  let cost = 0
  const worker = async () => {
    while (i < projects.length) {
      const p = projects[i++]
      const row: DecisionRow = {
        run_id: runId,
        model_requested: DECISION_MODEL,
        model_served: null,
        prompt_version: DECISION_PROMPT_VERSION,
        project_id: p.id,
        slug: p.slug,
        title: p.title,
        answers: null,
        error: null,
        cost_usd: 0,
        input_tokens: 0,
        latency_ms: 0,
        scored_at: new Date().toISOString(),
      }
      try {
        const { body, latency_ms } = await decide(p)
        row.answers = body.answers
        row.model_served = body.model ?? null
        row.cost_usd = body.usage?.cost ?? 0
        row.input_tokens = body.usage?.input_tokens ?? 0
        row.latency_ms = latency_ms
        cost += row.cost_usd
      } catch (e) {
        row.error = String(e)
        console.error(p.slug, row.error)
      }
      fs.appendFileSync(file, JSON.stringify(row) + '\n')
    }
  }
  await Promise.all(Array.from({ length: Number(args['concurrency']) }, worker))
  console.log(`done, $${cost.toFixed(4)}`)
}
