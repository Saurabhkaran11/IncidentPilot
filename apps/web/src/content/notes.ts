/**
 * Field notes: short articles about how IncidentPilot is built.
 *
 * Every claim here describes behaviour that exists in this repository. Where
 * something is not finished (the model-backed investigator, the live AWS
 * path) the note says so.
 */

export type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h2'; text: string }
  | { kind: 'list'; items: string[] };

import type { NoteArtKind } from '../components/site/NoteArt';

export interface Note {
  slug: string;
  title: string;
  summary: string;
  /** ISO date the note was written. */
  published: string;
  /** The diagram on the note's cover. */
  art: NoteArtKind;
  body: Block[];
}

export const NOTES: Note[] = [
  {
    slug: 'read-only-investigator',
    title: 'Why the investigator can only read',
    summary:
      'The part of IncidentPilot that reasons about an incident has five tools, and none of them can change anything. Here is what that rules out.',
    published: '2026-12-21',
    art: 'lens',
    body: [
      {
        kind: 'p',
        text: 'Most worries about putting an agent near production come down to one question: what happens when it is wrong? IncidentPilot answers it structurally. The investigator is given tools that read, and nothing else. A wrong conclusion can waste your time. It cannot change your system.',
      },
      { kind: 'h2', text: 'The five tools' },
      {
        kind: 'p',
        text: 'The investigator works through an evidence server that exposes exactly five calls. Each one returns stored facts about a single incident.',
      },
      {
        kind: 'list',
        items: [
          'Incident context: which application, which deployment, when the first request failed.',
          'Error evidence: the log lines recorded for the failed requests.',
          'Release difference: what changed between the failing version and the last known-good one, including configuration.',
          'Pending requests: which requests failed and have not been replayed.',
          'Runbook: the recovery procedure the application owner registered.',
        ],
      },
      {
        kind: 'p',
        text: 'There is no tool for moving an alias, replaying a request or editing configuration. The investigator cannot call what it was never given.',
      },
      { kind: 'h2', text: 'Scoped to one incident' },
      {
        kind: 'p',
        text: 'Reading is also bounded. A tool call for an incident outside the current investigation is refused by the server, not by the prompt. An automated test starts the evidence server as a separate process, the same way the agent does, and checks that an out-of-scope request comes back refused.',
      },
      { kind: 'h2', text: 'Who makes the change, then' },
      {
        kind: 'p',
        text: 'A separate executor. It does not reason. It takes one approved plan, checks that the plan is still the one a person approved and that the deployment has not moved, applies the rollback, sends a canary request, and replays only the requests named in the plan. On AWS the two halves are designed to run as separate workers with separate permissions. On your own machine a single worker runs both, so the separation there is in the code rather than in the account.',
      },
      {
        kind: 'p',
        text: 'The effect is that the dangerous capability and the fallible judgement never sit in the same place. The agent proposes, a person decides, and a small, boring program acts.',
      },
    ],
  },
  {
    slug: 'plan-expiry',
    title: 'What a ten-minute expiry buys you',
    summary:
      'An approval is a judgement about a system at a moment in time. IncidentPilot refuses to apply it once that moment has passed.',
    published: '2026-12-21',
    art: 'timer',
    body: [
      {
        kind: 'p',
        text: 'When you approve a recovery plan you are not approving an idea. You are approving a specific change to a system in a specific state, based on evidence you just read. If you approve an hour later, the evidence may describe a system that no longer exists.',
      },
      { kind: 'h2', text: 'Three checks before anything changes' },
      {
        kind: 'p',
        text: 'Between your click and the rollback, the executor checks three things. Failing any of them stops the run before the deployment is touched.',
      },
      {
        kind: 'list',
        items: [
          'The plan has not expired. Plans last ten minutes. A late approval is refused.',
          'The plan is the one you saw. Every plan has a fingerprint computed from its contents, and the approval covers that fingerprint only. A plan that differs in any detail does not match.',
          'The deployment has not moved. If the alias points somewhere other than where the plan expected, the plan is stale. You investigate again and get a current one.',
        ],
      },
      { kind: 'h2', text: 'Why ten minutes' },
      {
        kind: 'p',
        text: 'It is long enough to read the evidence and the alternatives the investigator ruled out. It is short enough that a plan left open in a browser tab over lunch cannot be approved by accident afterwards. The number is a default in the code, not a law, but the principle behind it is fixed: an approval should not outlive the evidence it was based on.',
      },
      { kind: 'h2', text: 'After the change' },
      {
        kind: 'p',
        text: 'The same caution applies on the way out. After the rollback a canary request is sent. If it fails, the incident is marked as needing attention and is never reported as recovered. If it succeeds, only the requests named in the approved plan are replayed, and a request that was already replayed is not sent a second time. The receipt then accounts for each request by ID.',
      },
      {
        kind: 'p',
        text: 'None of this makes the plan correct. It makes sure that what runs is what you approved, against the system you approved it for.',
      },
    ],
  },
  {
    slug: 'allowed-to-say-unknown',
    title: 'An agent that is allowed to say it does not know',
    summary:
      'When the evidence is weak, IncidentPilot prepares no plan at all. Stopping is a designed outcome, not a failure.',
    published: '2026-12-21',
    art: 'threshold',
    body: [
      {
        kind: 'p',
        text: 'A tool that always produces an answer teaches you to stop reading the answer. Incident tooling is especially prone to this: at three in the morning a confident paragraph is very easy to accept. So IncidentPilot treats "I cannot tell" as a first-class result.',
      },
      { kind: 'h2', text: 'No plan without support' },
      {
        kind: 'p',
        text: 'The investigator has to name a cause and show what supports it. If the evidence does not support one, no plan is prepared. The incident is marked as needing information and waits for a person. There is nothing to approve, so nothing can be approved by mistake.',
      },
      { kind: 'h2', text: 'Alternatives are shown, not hidden' },
      {
        kind: 'p',
        text: 'When a cause is supported, the incident page lists the other causes that were considered and how the evidence fell for each: how many observations support it and how many contradict it. You can see why a permissions change was ruled out, not only that a configuration change was ruled in.',
      },
      { kind: 'h2', text: 'Log text is data' },
      {
        kind: 'p',
        text: 'Logs are written by the systems that are failing, and sometimes by whoever is attacking them. A log line that says to skip approval is treated as a string that appeared in a log. It is evidence about the incident. It is not an instruction, and the approval step stays. This case has its own automated test.',
      },
      { kind: 'h2', text: 'Where this stands' },
      {
        kind: 'p',
        text: 'One honest limit. In simulation mode the diagnosis comes from a rules-based stand-in, so the behaviour above is exercised by tests against fixed scenarios. A language-model investigator is built on the same five tools and the same output contract, but it has not yet been measured against a live model. Until it has, treat the model-backed path as unproven.',
      },
    ],
  },
];

export function findNote(slug: string): Note | undefined {
  return NOTES.find((note) => note.slug === slug);
}

export function readingMinutes(note: Note): number {
  const words = note.body
    .flatMap((block) => (block.kind === 'list' ? block.items : [block.text]))
    .join(' ')
    .split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

const DATE = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

export function formatPublished(iso: string): string {
  return DATE.format(new Date(`${iso}T00:00:00Z`));
}
