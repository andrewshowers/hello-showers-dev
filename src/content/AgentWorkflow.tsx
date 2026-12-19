import { useContext, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { comparisonPath, ReaderMode } from '../home/guidePreview'
import { GuideHeading } from '../home/GuideHeading'
import { GuideLink, ProjectGuide } from '../home/ProjectGuide'
import type { Project } from './projects'
import { site } from './site'
import { Architecture, Sources } from './AgentArchitecture'
import { sources } from './agentSources'

function Overview({ project }: { project: Project }) {
  return (
    <>
      <p>{project.summary}</p>
      <p>
        We explore the codebase, compare approaches and break the work into manageable pieces.
        Once I’m happy with the plan, Claude creates{' '}
        <GuideLink href="https://docs.github.com/en/issues/tracking-your-work-with-issues/about-issues">GitHub issues</GuideLink>{' '}
        on my behalf. I assign an issue to @showers-bot and an agent in my homelab picks it up.
      </p>
      <p className="font-medium">At that point, I can close my laptop.</p>
      <p>
        The agent writes code, runs tests and opens a{' '}
        <GuideLink href="https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests">pull request</GuideLink>{' '}
        (PR). I can review the changes, leave feedback and merge the work from my phone.
        I’m using this workflow to build the site you’re looking at.
      </p>
      <WorkflowMap />
      <h4 className="mb-4 flex items-center gap-3 text-lg font-medium">
        <img src="/showers-bot.png" alt="" width="48" height="48" />
        <span>Meet <GuideLink href="https://github.com/showers-bot">@showers-bot</GuideLink></span>
      </h4>
      <p>
        How do I assign a GitHub issue to an AI? I created a second GitHub account
        called <code>showers-bot</code> exclusively for automation. GitHub calls this a <strong>machine account</strong>.
      </p>
      <p>
        <GuideLink href="https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#3-account-requirements">
          Section B.3 of GitHub’s Terms of Service
        </GuideLink> explicitly allows this.
      </p>
      <blockquote className="my-4 border-l-2 border-dim pl-4">
        You may maintain no more than one free machine account in addition to your free Personal Account.
      </blockquote>
      <p>A human has to create the account and accept the terms. I’m responsible for what it does.</p>
      <p>
        I added showers-bot as a collaborator with write access to the repositories I want it to work on.
        That lets me assign it issues, get review requests from it and apply{' '}
        <GuideLink href="https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches">
          branch protection rules
        </GuideLink> to its work. The bot can’t bypass those rules.
      </p>
    </>
  )
}

// The overview and the walkthrough share a single ordered list of steps.
const stages = [
  {
    id: 'plan', place: 'Laptop', action: 'Plan with Claude', title: 'Planning',
    body: (
      <>
        <p>
          I start a local <GuideLink href="https://code.claude.com/docs/en/overview">Claude Code</GuideLink> session
          in the repository. Claude can read the code and use the{' '}
          <GuideLink href="https://cli.github.com/">GitHub CLI</GuideLink> (<code>gh</code>),
          authenticated with my personal GitHub account.
        </p>
        <p>
          We look at what’s already there, identify dependencies and agree on acceptance criteria.
          What should a visitor be able to do? How will we know it works? What can wait?
        </p>
      </>
    ),
  },
  {
    id: 'queue', place: 'GitHub', action: 'File & assign', title: 'Creating and assigning issues',
    body: (
      <>
        <p>
          I ask Claude to file one or more issues with{' '}
          <GuideLink href="https://cli.github.com/manual/gh_issue_create"><code>gh issue create</code></GuideLink>.
          Someone who missed our entire conversation should be able to pick up the issue and understand it.
        </p>
        <ul className="mb-4 list-[square] space-y-1 pl-5 marker:text-dim">
          <li>What I want to accomplish and why</li>
          <li>What we already know and anything we need to work around</li>
          <li>Acceptance criteria and what I want tested</li>
          <li>Anything explicitly outside the scope of this change</li>
        </ul>
        <p>Filing the issue puts it on the list. When I’m ready to start, I do one of three things.</p>
        <ul className="my-4 divide-y divide-line border-y border-line">
          <li className="py-2">Assign the issue to <code>@showers-bot</code>.</li>
          <li className="py-2">Start a comment with <code>@showers-bot</code>.</li>
          <li className="py-2">Apply the <code>agent:go</code> label.</li>
        </ul>
        <p>
          I can do any of these in the same Claude session, in my browser or on my phone.
          I also use <GuideLink href="https://docs.github.com/en/issues/using-labels-and-milestones-to-track-work/managing-labels">GitHub labels</GuideLink>{' '}
          to choose the agent, model and reasoning effort.
        </p>
      </>
    ),
  },
  {
    id: 'pickup', place: 'Devbox', action: 'Pick up work', title: 'Picking up work',
    body: (
      <>
        <p>
          Every couple of minutes, a{' '}
          <GuideLink href="https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html">systemd timer</GuideLink>{' '}
          starts a Python script I wrote called <GuideLink source href={sources.runner}>agent-runner</GuideLink> on my devbox.
        </p>
        <p>
          It checks each repository I’ve configured for assignments, comments and queued work.
          If there’s a slot available for the requested agent, it can start a job. I currently allow one Claude Code run
          and one <GuideLink href="https://developers.openai.com/codex/cli/">Codex</GuideLink> run at a time.
        </p>
        <p>I can see what’s queued, running or failed on GitHub without logging into the devbox.</p>
      </>
    ),
  },
  {
    id: 'run', place: 'Devbox', action: 'Build & test', title: 'Implementation',
    body: (
      <>
        <p>
          <code>agent-runner</code> calls another Python script, <GuideLink source href={sources.issue}>agent-issue</GuideLink>,
          to manage one run. For a new issue it does the following.
        </p>
        <ol className="my-4 list-decimal space-y-2 pl-6 marker:text-dim">
          <li>Fetch the issue and relevant discussion from GitHub.</li>
          <li>Create a new branch from the repository’s default branch.</li>
          <li>Check it out in a dedicated <GuideLink href="https://git-scm.com/docs/git-worktree">Git worktree</GuideLink>.</li>
          <li>Prepare the prompt and execution environment, including a range of ports for test servers.</li>
          <li>Start Claude Code or Codex to implement and test the change.</li>
        </ol>
        <p>
          Worktrees let me check out multiple branches of one repository in separate directories.
          Two agents can edit the same file on different branches without overwriting each other’s uncommitted work.
        </p>
        <p>
          Even if I picked Claude again, it starts a fresh session. It has no memory of our conversation
          on my laptop. That’s why I spend time getting the issue right.
        </p>
      </>
    ),
  },
  {
    id: 'pr', place: 'GitHub', action: 'Open a PR', title: 'Opening a pull request',
    body: (
      <>
        <p>
          After testing, the agent commits its work, pushes the branch and opens a PR as showers-bot.
          The description covers what changed, how it was tested, decisions the agent made and any
          open questions. For visual changes to this site, I also ask for screenshots taken with{' '}
          <GuideLink href="https://playwright.dev/">Playwright</GuideLink>.
        </p>
        <p>
          The bot <GuideLink href="https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue">links the PR to the issue</GuideLink>{' '}
          and requests my review. Meanwhile, <GuideLink href="https://docs.github.com/en/actions/about-github-actions/understanding-github-actions">GitHub Actions</GuideLink>{' '}
          runs the <GuideLink source href={`${site.links.source}/blob/main/.github/workflows/checks.yml`}>continuous integration (CI) checks</GuideLink>.
        </p>
      </>
    ),
  },
  {
    id: 'review', place: 'Me', action: 'Review & refine', title: 'Reviewing and refining',
    body: (
      <>
        <p>
          I read the diff, check the test results and try the change myself where appropriate.
          I can leave a comment on the PR or an{' '}
          <GuideLink href="https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/about-pull-request-reviews">inline review comment</GuideLink>{' '}
          on a specific line.
        </p>
        <blockquote className="my-4 border-l-2 border-dim pl-4">
          @showers-bot Can you extract this into a reusable component and add a test covering the empty state?
        </blockquote>
        <p>
          The mention has to start the comment. A passing mention or the summary of a review won’t trigger
          a run. When <code>agent-runner</code> picks up the comment, the bot reacts with 👀.
        </p>
        <p>
          For a refinement run, <code>agent-issue</code> tries to{' '}
          <GuideLink href="https://git-scm.com/docs/git-rebase">rebase</GuideLink> the existing PR branch
          onto its base branch. It gathers feedback since the last summary and any unresolved review threads.
        </p>
        <p>
          The agent pushes new commits, explains what it addressed or skipped and reports how it tested.
          The bot requests my review again. We can repeat this as often as necessary. I resolve the threads.
        </p>
      </>
    ),
  },
  {
    id: 'ship', place: 'Me → CI', action: 'Merge & deploy', title: 'Merging and deploying',
    body: (
      <>
        <p>
          Once I’m happy with the changes and the required checks have passed, I handle
          any manual steps like a database migration and merge the PR myself. GitHub closes the linked issue.
        </p>
        <p>
          For this site, the merge triggers a{' '}
          <GuideLink source href={`${site.links.source}/blob/main/.github/workflows/deploy.yml`}>deployment workflow</GuideLink>{' '}
          that runs the checks again before deploying to <GuideLink href="https://developers.cloudflare.com/workers/">Cloudflare Workers</GuideLink>.
          I decide what ships.
        </p>
      </>
    ),
  },
]

function WorkflowMap() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  return (
    <figure className="my-6 border-y border-line bg-paper px-2 py-4 sm:px-5">
      <figcaption className="mb-4 text-xs text-dim">Pick a step to jump into the workflow ↓</figcaption>
      <ol className="workflow-map grid grid-cols-2 gap-x-6 gap-y-6 sm:gap-x-12">
        {stages.map((stage, i) => (
          <li key={stage.id} className="relative min-w-0">
            <button
              type="button"
              className="group h-full w-full border border-line bg-panel px-2 py-2 text-left hover:border-ink hover:bg-ink hover:text-paper sm:px-4"
              onClick={() => {
                if (pathname === comparisonPath) {
                  navigate('#' + stage.id)
                  return
                }
                const target = document.getElementById(stage.id)!
                target.focus({ preventScroll: true })
                target.scrollIntoView({ block: 'start' })
              }}
            >
              <span className="block text-[11px] uppercase tracking-wider text-dim group-hover:text-inherit">
                0{i + 1} / {stage.place}
              </span>
              <span className="block text-xs sm:text-sm">{stage.action}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-4 text-center text-xs">↺ Review feedback sends the same PR back to step 04.</div>
    </figure>
  )
}

type StageEdit = { title: string; body?: ReactNode }

type WorkflowProps = { edits?: Record<string, StageEdit>; headings?: Record<string, string> }

export function Workflow({ edits, headings }: WorkflowProps) {
  return (
    <ol data-workflow="">
      {stages.map((stage, i) => (
        <li key={stage.id} className="relative ml-2 border-l border-line pb-5 pl-6 last:border-0 last:pb-0">
          {headings ? (
            <>
              <GuideHeading anchor={stage.id} label={headings[stage.id]} number={i + 1} />
              <p className="mb-2! italic text-[#bcbcb9]">{edits?.[stage.id]?.title}</p>
            </>
          ) : (
            <h4 id={edits ? 'personal-' + stage.id : stage.id} data-anchor={stage.id} tabIndex={-1} className="mb-2 font-medium">
              <span aria-hidden="true" className="absolute -left-2.5 bg-panel text-xs leading-6 text-dim">0{i + 1}</span>
              {edits?.[stage.id]?.title ?? stage.title}
            </h4>
          )}
          {edits?.[stage.id]?.body ?? stage.body}
        </li>
      ))}
    </ol>
  )
}

const decisions = [
  {
    action: 'Ask for changes', outcome: 'Same issue → same PR',
    text: 'I might comment “@showers-bot add a test for the empty case.” agent-runner queues a refinement run on the existing branch. I get another review request when it’s done.',
  },
  {
    action: 'Start over', outcome: 'Same issue → new PR',
    text: 'If the approach is wrong, I close the PR and explain why on the issue. I queue it again. The next run starts from the default branch and can read why I closed the earlier attempt.',
  },
  {
    action: 'Change the request', outcome: 'Update the issue → revisit the PR',
    text: 'If I described the wrong behavior, I add a comment on the issue so the original request stays visible. I can then queue another pass on the open PR or close it and start over.',
  },
  {
    action: 'Add a feature', outcome: 'New scope → new issue',
    text: 'I ask local Claude to file a follow-up issue that links back here. I can decide when to assign it without holding up the original change.',
  },
  {
    action: 'A test fails', outcome: 'Read the failure → reproduce it',
    text: 'I check which step failed. If the change broke something, I point the agent at the failing check in a PR comment starting with @showers-bot and ask for a regression test. I check the next run before merging.',
  },
  {
    action: 'The run times out', outcome: 'agent:failed → inspect and retry',
    text: 'agent-runner marks the job as failed and leaves a comment. I check the logs, narrow the task if needed and add agent:go when I’m ready. An open PR gets a refinement pass. Otherwise agent-issue starts a new attempt.',
  },
  {
    action: 'The base changes', outcome: 'Clean rebase or needs-rebase',
    text: 'agent-runner tries to bring the PR up to date with the branch it will merge into. If the changes conflict, it marks the PR needs-rebase and leaves the conflict for me to work through.',
  },
  {
    action: 'Ready to ship', outcome: 'Human merge → deployment checks',
    text: 'If the agent got stuck and opened a draft, I’m the one who marks it ready once we’ve sorted that out. I try the change, check the tests and merge the PR myself. If the deployment checks fail, the previous version stays live.',
  },
]

export function Decisions({ prompts }: { prompts?: string[] }) {
  const reading = useContext(ReaderMode)
  const [choice, setChoice] = useState(decisions[0])
  const answer = useRef<HTMLDivElement>(null)

  function choose(decision: typeof choice) {
    setChoice(decision)
    // Measure the new answer after React renders it. Keep focus on the button.
    requestAnimationFrame(() => answer.current?.scrollIntoView({ block: 'nearest' }))
  }
  return (
    <>
      <p>An issue says what I want and why. A PR is one attempt at how. I keep one PR open per issue.</p>
      <p data-skip-md="">Pick a situation to see what I do next. Nothing here sends a request to GitHub.</p>
      <div className="mt-5 grid grid-cols-2 gap-1" role="group" data-skip-md="" aria-label="Review decision">
        {decisions.map((decision, index) => (
          <button
            type="button" key={prompts?.[index] ?? decision.action}
            aria-pressed={choice === decision}
            onClick={() => choose(decision)}
            className="min-h-11 border border-line px-2 text-xs hover:border-ink aria-pressed:bg-ink aria-pressed:text-paper sm:text-sm"
          >
            {prompts?.[index] ?? decision.action}
          </button>
        ))}
      </div>
      <dl hidden={!reading} data-all-options="">
        {decisions.map((decision, i) => (
          <div key={decision.action}>
            <dt>{prompts?.[i] ?? decision.action} · {decision.outcome}</dt>
            <dd>{decision.text}</dd>
          </div>
        ))}
      </dl>
      <div ref={answer} data-skip-md="" aria-live="polite" aria-atomic="true" className="mt-3 scroll-mb-3 border border-line bg-paper p-4">
        <h4 className="mb-2 font-medium">{choice.outcome}</h4>
        {choice.text}
      </div>
    </>
  )
}

function Limitations() {
  return (
    <>
      <p>
        <strong>Testing in different environments.</strong> Claude Code and Codex both passed a check
        that <GuideLink href={`${site.links.source}/actions/runs/49395815357`}>immediately failed on GitHub</GuideLink>.
        The Supabase CLI wrapped its results in an object for the agents and returned a plain list in CI.
        Asking a second agent to check the first one’s work didn’t catch it.
      </p>
      <p>
        <strong>Concurrency and isolation.</strong> Two worktrees can still try to start a database
        on the same port. This site now gives each run its own range of ports, but tools that use
        fixed ports can still collide. Both agents run as the same Unix user. Separate folders
        aren’t a sandbox.
      </p>
      <p>
        <strong>Feedback timing.</strong> If I leave feedback while a run is finishing, the agent
        might post its summary without seeing my comment. The next run can miss it too, because
        it looks for new comments after that summary.
      </p>
      <div className="mt-6 border-t border-line pt-6">
        <p>I’m still experimenting with how much of the development process I want to automate.</p>
        <p>
          One of the things I enjoy most about personal projects is learning how everything works.
          I don’t want to lose that just because I can get an AI to write the code for me.
        </p>
        <p>
          My goal is to spend more time thinking about what I’m building, how it should work
          and whether I’ve made good decisions.
        </p>
        <p>
          And, admittedly, I think it’s pretty cool that I can get a server in my homelab to work
          on a programming task by assigning it a GitHub issue from my phone.
        </p>
      </div>
    </>
  )
}

export default function AgentWorkflow({ project }: { project: Project }) {
  return (
    <ProjectGuide project={project} sources={<Sources />} chapters={[
      { label: 'Overview', title: 'From an idea to a live feature', body: <Overview project={project} /> },
      { label: 'Workflow', title: 'How I build a feature', body: <Workflow /> },
      { label: 'Decisions', title: 'What happens next?', body: <Decisions /> },
      { label: 'Architecture', title: 'Under the hood', body: <Architecture /> },
      { label: 'Limitations', title: 'What I’m still figuring out', body: <Limitations /> },
    ]} />
  )
}
