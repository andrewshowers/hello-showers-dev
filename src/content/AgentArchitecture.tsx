import { useContext, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { guideId, ReaderMode } from '../home/guidePreview'
import { CopyAnchor, GuideHeading } from '../home/GuideHeading'
import { GuideLink } from '../home/ProjectGuide'
import { sources } from './agentSources'

export function Sources() {
  return (
    <>
      <div className="text-[11px] uppercase tracking-widest text-dim">[ Source ]</div>
      <GuideLink href={sources.docs}>Workflow docs</GuideLink>
      <GuideLink source href={sources.runner}>agent-runner</GuideLink>
      <GuideLink source href={sources.issue}>agent-issue</GuideLink>
      <GuideLink source href={sources.role}>Ansible role</GuideLink>
    </>
  )
}

function Reference({ name, task, children }: { name: string; task: string; children: ReactNode }) {
  const { pathname } = useLocation()
  const anchor = name.toLowerCase().replaceAll(' ', '-')
  if (useContext(ReaderMode)) {
    return <div><GuideHeading anchor={anchor} label={name} />{children}</div>
  }
  return (
    <details className="group scroll-mb-3 border border-line bg-panel open:border-dim"
      onToggle={({ currentTarget }) => {
        if (currentTarget.open) currentTarget.scrollIntoView({ block: 'nearest' })
      }}>
      <summary data-anchor={anchor} className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-3 py-2 hover:bg-paper">
        <span aria-hidden="true" className="text-dim group-open:hidden">+</span>
        <span aria-hidden="true" className="hidden text-dim group-open:inline">−</span>
        <span className="flex min-w-0 grow flex-wrap items-center justify-between gap-x-2">
          <span data-reference={name}>{name}</span>
          <span className="text-xs text-dim">{task}</span>
        </span>
      </summary>
      <div className="border-t border-line p-3">
        {children}
        {pathname === '/projects/' + guideId && (
          <span className="ml-3"><CopyAnchor path={pathname} anchor={anchor} label={name} /></span>
        )}
      </div>
    </details>
  )
}

const steps = [
  {
    name: 'agent-runner.timer', task: 'Schedule', url: sources.timer,
    text: 'Every couple of minutes this systemd user timer activates the service. My laptop doesn’t need to be online.',
  },
  {
    name: 'agent-runner.service', task: 'Start one scan', url: sources.service,
    text: 'This one-shot systemd service runs agent-runner tick. It exits after the scan, while any jobs it started keep running independently.',
  },
  {
    name: 'agent-runner', task: 'Queue & dispatch', url: sources.runner,
    text: 'This script checks for work, manages labels, detects abandoned jobs and updates stale PR branches. Each job runs in a separate, time-limited systemd user service. I can run agent-runner status to see running and queued work.',
  },
  {
    name: 'agent-issue', task: 'Manage one run', url: sources.issue,
    text: 'This script checks for an open PR linked to the issue. It sets up the worktree, gathers the relevant discussion and launches the selected CLI without an interactive terminal. An existing PR gets a refinement run on its branch.',
  },
]

function Diagram() {
  return (
    <figure className="my-5 bg-paper p-3 sm:p-5">
      <figcaption className="mb-4 text-xs text-dim">Open a component to read its description and source.</figcaption>
      <div className="text-center">My laptop · Claude Code + gh</div>
      <div className="py-1 text-center text-xs text-dim">↓ My personal account</div>
      <div className="border border-dim p-2 text-center">GitHub · Issues, labels, comments &amp; PRs</div>
      <div className="py-2 text-center text-xs text-dim">↓ Poll for work</div>
      <div className="border border-line p-2 sm:p-4">
        <div className="mb-3 text-xs uppercase tracking-widest text-dim">[ Devbox ]</div>
        {steps.map(step => (
          <div key={step.name}>
            <Reference name={step.name} task={step.task}>
              <p>{step.text}</p>
              <GuideLink source href={step.url}>View {step.name} on GitHub</GuideLink>
            </Reference>
            <div aria-hidden="true" className="text-center text-dim">↓</div>
          </div>
        ))}
        <div className="grid grid-cols-2 gap-2 text-center text-xs sm:text-sm">
          <div className="border border-line py-2">Claude Code</div>
          <div className="border border-line py-2">Codex</div>
        </div>
        <div aria-hidden="true" className="text-center text-dim">↓</div>
        <div className="text-center">gh · @showers-bot</div>
      </div>
      <div className="mt-3 text-center text-xs">↩ Back to GitHub for my review</div>
    </figure>
  )
}

function ParallelDiagram() {
  return (
    <figure className="my-6 border-y border-line bg-paper p-3 sm:p-5">
      <figcaption className="mb-4 flex flex-wrap justify-between gap-2 text-xs">
        <span className="uppercase tracking-wider">[ Inside the devbox ]</span>
        <span className="text-dim">Open a step for source &amp; details</span>
      </figcaption>
      <div className="mb-3 text-center text-xs" data-skip-md="">My devbox checks GitHub every couple of minutes</div>
      {steps.map(step => (
        <div key={step.name}>
          <Reference name={step.name} task={step.task}>
            <p>{step.text}</p>
            <GuideLink source href={step.url}>View {step.name} on GitHub</GuideLink>
          </Reference>
          {step.url !== sources.issue && <div className="signal" aria-hidden="true">↓</div>}
        </div>
      ))}
      <div data-markdown="One agent per job. Claude Code and Codex can run in parallel, each in its own Git worktree. The bot requests my review on GitHub.">
        <div className="mt-3 text-center text-xs text-dim">One agent per job · two jobs can run in parallel</div>
        <div className="mx-auto mt-3 h-3 w-1/2 border-x border-t border-dim" />
        <div className="grid grid-cols-2 gap-2 text-center text-xs">
          {['Claude Code', 'Codex'].map(cli => (
            <div key={cli} className="border border-dim bg-panel px-1 py-3">
              <span aria-hidden="true" className="activity">● </span>{cli}
              <div className="mt-2 text-dim">1 slot · 1 worktree</div>
            </div>
          ))}
        </div>
        <div className="mx-auto h-3 w-1/2 border-x border-b border-dim" />
        <div className="signal" aria-hidden="true">↓</div>
        <div className="text-center text-xs" data-skip-md="">gh · @showers-bot → review request</div>
      </div>
    </figure>
  )
}

const labels = [
  ['agent:go', 'Queued', 'I can apply this directly. The scheduler also adds it when it picks up an assignment or a leading mention.'],
  ['agent:running', 'In progress', 'The job has a slot. The scheduler clears this label when the run finishes.'],
  ['agent:failed', 'Failed or timed out', 'I check the comment on the issue or PR before I queue another attempt.'],
  ['needs-rebase', 'Conflict', 'The PR can’t be rebased cleanly. I need to resolve the conflict.'],
  ['agent:claude', 'Claude Code', 'I request Claude Code for this job. It waits for a Claude slot.'],
  ['agent:codex', 'Codex', 'I request Codex for this job. It waits for a Codex slot.'],
  ['model:<alias>', 'Model selection', 'I substitute a configured model alias. It selects both the model and its CLI, taking priority over the agent label.'],
  ['effort:high', 'High reasoning effort', 'I override the default reasoning effort for the run with high.'],
  ['effort:xhigh', 'Extra-high reasoning effort', 'I request the xhigh reasoning setting for a model that supports it.'],
]

function LabelKey() {
  const reading = useContext(ReaderMode)
  const [selected, setSelected] = useState(labels[0])
  return (
    <div className="mt-4 text-xs leading-5">
      <div role="group" aria-label="Workflow labels" className="flex flex-wrap gap-1" data-skip-md="">
        {labels.map(label => (
          <button type="button" key={label[0]} aria-pressed={selected === label}
            className="min-h-8 border border-line px-2 hover:border-ink aria-pressed:bg-ink aria-pressed:text-paper pointer-coarse:min-h-11"
            onClick={() => setSelected(label)}>
            {label[0]}
          </button>
        ))}
      </div>
      <div className="my-3 bg-paper p-3" aria-live="polite" data-skip-md="">
        <strong>{selected[1]}.</strong> {selected[2]}
      </div>
      <dl hidden={!reading} data-all-options="">
        {labels.map(([name, task, text]) => (
          <div key={name}>
            <dt><code>{name}</code> · {task}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function Architecture({ personal = false, combined = false }: { personal?: boolean; combined?: boolean }) {
  return (
    <>
      {combined ? (
        <>
          <p>So what does it actually take to get all of this working?</p>
          <p>Well, that depends on how many of the things I already had running in my house we’re counting.</p>
          <p>
            GitHub already handles accounts, permissions, issues, assignments, notifications and code reviews.
            Claude Code and Codex can both run without an interactive terminal.
          </p>
          <p>I already have a computer sitting in my house that runs 24/7.</p>
          <p>I just needed to figure out how to get all three talking to each other.</p>
          <p>
            That’s where the two Python scripts come in. Like most things in my homelab,
            I manage their installation and configuration with <GuideLink href="https://docs.ansible.com/">Ansible</GuideLink>.
            You can follow along in my <GuideLink source href={sources.homelab}>public homelab repository</GuideLink>.
            The <code>.j2</code> files are templates Ansible fills in when it installs the scripts.
          </p>
        </>
      ) : (
        <p>
          Two Python scripts, a systemd timer and a few GitHub conventions handle most of the work.
          I configure the devbox with <GuideLink href="https://docs.ansible.com/">Ansible</GuideLink>.
          The files in my <GuideLink source href={sources.homelab}>public homelab repository</GuideLink>{' '}
          ending in <code>.j2</code> are templates that Ansible fills in when it installs them.
        </p>
      )}
      {personal ? <ParallelDiagram /> : <Diagram />}
      <div className="grid gap-1">
        <Reference name="commit-msg" task="Agent attribution">
          <p>
            On the devbox, my <GuideLink href="https://git-scm.com/docs/githooks#_commit_msg">Git hook</GuideLink> leaves
            me as the commit author and adds <code>Co-authored-by</code> and <code>Agent</code> trailers
            recording the bot, CLI and model during an automated run. It leaves my manual commits alone.
          </p>
          <GuideLink source href={sources.hook}>View commit-msg on GitHub</GuideLink>
        </Reference>
        <Reference name="Devbox Ansible role" task="Installation & configuration">
          <p>I configure the scripts, model aliases, concurrency limits and schedule in one place.</p>
          <GuideLink source href={sources.role}>View the Ansible role</GuideLink>
        </Reference>
        <Reference name="Workflow documentation" task="Operating instructions">
          <p>These are the rules, triggers and commands I use to inspect the queue, read the logs or stop a run.</p>
          <GuideLink href={sources.docs}>Read the workflow docs</GuideLink>
        </Reference>
      </div>

      <GuideHeading anchor="labels" label="Labels" />
      <p className="text-sm">
        A PR keeps its last agent and model unless I override them. New issues use my defaults.
        <span data-skip-md=""> Pick a label to see what it does.</span>
      </p>
      {combined ? <LabelKey /> : (
        <div className="mt-4 grid gap-1">
          {labels.map(([name, task, text]) => (
            <Reference key={name} name={name} task={task}>{text}</Reference>
          ))}
        </div>
      )}

      <GuideHeading anchor="permissions" label="Permissions and trust" />
      <p>I’ve set a few rules for unattended coding agents.</p>
      <ul className="my-4 list-[square] space-y-1 pl-5 marker:text-dim">
        <li>Never merge a pull request.</li>
        <li>Never push directly to the default branch.</li>
        <li>Never modify issues or their labels.</li>
        <li>Never mark a draft pull request as ready for review.</li>
        <li>Never resolve a reviewer’s threads.</li>
      </ul>
      <p>
        Branch protection enforces the first two rules. The others rely on agent settings and
        instructions. The scheduler, <code>agent-runner</code>, manages the workflow labels separately.
      </p>
      <p>
        For assignments and comments, <code>agent-runner</code> checks that the person who assigned
        the issue or mentioned the bot has write access. It also picks up anything I’ve queued
        with <code>agent:go</code>, so it matters who can apply labels.
      </p>
      <p>
        <code>agent-issue</code> checks write access when it collects feedback. Other text, like
        the issue title and PR description, can still end up in the prompt.
      </p>
      <p>
        Both agents run as the same Unix user on the same machine. A worktree keeps their edits
        in separate directories. It isn’t a sandbox.
      </p>
    </>
  )
}
