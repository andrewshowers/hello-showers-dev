import { useContext, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ReaderMode } from '../home/guide'
import { GuideHeading } from '../home/GuideHeading'
import { GuideLink } from '../home/ProjectGuide'
import { site } from './site'
import { sources } from './agentSources'

// The seven steps from an idea to a deployed change. The ids match the
// anchors in guide.ts, so /projects/agent-workflow#run opens step 04.
type Step = { id: string; heading: string; subtitle: string; body: ReactNode }

const steps: Step[] = [
  {
    id: 'plan', heading: 'Plan the change with Claude Code', subtitle: 'I wonder if I could…',
    body: (
      <>
        <p>
          That’s usually about as far as I’ve gotten when I open{' '}
          <GuideLink href="https://code.claude.com/docs/en/overview">Claude Code</GuideLink> on my laptop.
          I’m in the project directory, so I can ask Claude to show me how something works, which files
          I’d need to touch and what else I might break in the process.
        </p>
        <p>
          Claude can also use the <GuideLink href="https://cli.github.com/">GitHub CLI</GuideLink> (<code>gh</code>).
          I’m signed in as me. When I ask Claude to create an issue, add labels or assign it to somebody,
          you’ll see my name on GitHub.
        </p>
        <p>
          If I’m on my phone and spot a bug, I can just open GitHub and file the issue myself.
          Any device I’m signed in on works.
        </p>
      </>
    ),
  },
  {
    id: 'queue', heading: 'Create and assign a GitHub issue',
    subtitle: 'Write it down while I still remember what we decided',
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
    id: 'pickup', heading: 'Pick up queued issues with agent-runner',
    subtitle: 'So how does my server know I assigned it something?',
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
    id: 'run', heading: 'Build and test in a Git worktree', subtitle: 'What if both agents edit the same file?',
    body: (
      <>
        <p>Well, if they’re both working out of the same directory, probably nothing good.</p>
        <p>
          This is where <GuideLink href="https://git-scm.com/docs/git-worktree">Git worktrees</GuideLink> come in.
          They let me check out multiple branches of the same repository in separate directories at the same time.
        </p>
        <p>
          When <code>agent-runner</code> picks up a new issue, it calls another Python script,
          {' '}<GuideLink source href={sources.issue}>agent-issue</GuideLink>, to manage that run.
          Here’s what it does.
        </p>
        <ol className="my-4 list-decimal space-y-2 pl-6 marker:text-dim">
          <li>Retrieve the issue and relevant discussion from GitHub.</li>
          <li>Create a branch from the repository’s default branch.</li>
          <li>Check it out in a dedicated Git worktree.</li>
          <li>Allocate a range of ports for development servers and tests.</li>
          <li>Prepare the agent’s prompt and execution environment.</li>
          <li>Start Claude Code or Codex.</li>
        </ol>
        <p>
          From there, the agent looks through the code, makes the change and runs the project’s checks.
          If a test fails, it gets to figure out why. (Occasionally I get to figure out why.)
        </p>
        <p>
          I’d get tired of explaining how to run the tests every time I opened an issue. That’s the
          sort of thing I put in the project instructions. Claude Code reads{' '}
          <GuideLink href="https://code.claude.com/docs/en/memory"><code>CLAUDE.md</code></GuideLink> and
          Codex looks for <GuideLink href="https://developers.openai.com/codex/guides/agents-md/"><code>AGENTS.md</code></GuideLink>.
          I’ve set Codex up to fall back to <code>CLAUDE.md</code> on my devbox, so I only have to
          keep one file up to date. I try to keep it short.
        </p>
        <p>
          Each agent now has its own little workspace. Can they still step on each other’s toes?
          Yep. <Link to="#concurrency">More on that later.</Link>
        </p>
      </>
    ),
  },
  {
    id: 'pr', heading: 'Open a pull request and run CI', subtitle: 'My phone goes off',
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
    id: 'review', heading: 'Review the diff and request changes',
    subtitle: 'Okay, what did I just agree to put on my website?',
    body: (
      <>
        <p>This is where I have to actually understand what I’m building.</p>
        <p>
          I read through the changes, look at the tests, try things out and ask questions about anything
          I don’t understand. Sometimes I’m happy with the first attempt. Sometimes I want a few things changed.
          Sometimes I realize I did a terrible job explaining what I wanted in the first place.
        </p>
        <p>
          Fortunately, there’s a workflow for all three. I can comment on the PR or leave an{' '}
          <GuideLink href="https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/about-pull-request-reviews">inline review comment</GuideLink>{' '}
          on the exact line I’m talking about.
        </p>
        <blockquote className="my-4 border-l-2 border-dim pl-4">
          @showers-bot What happens if that list is empty? Can you add a test for that?
        </blockquote>
        <p>
          The mention has to come first. Mentioning the bot in passing or in a review summary won’t
          kick off a run. When <code>agent-runner</code> sees the comment, the bot reacts with 👀.
        </p>
        <p>
          For a refinement run, <code>agent-issue</code> tries to{' '}
          <GuideLink href="https://git-scm.com/docs/git-rebase">rebase</GuideLink> the PR branch onto its base.
          It collects new feedback since the last summary and any unresolved review threads.
          The agent pushes commits to that same branch, explains what it changed, skipped and tested,
          and asks me to look again.
        </p>
        <p>I’m the one who resolves the threads. I’d like to see that test first.</p>
        <p>
          I can also manage to leave a comment just as the agent is finishing up. If it misses my
          comment and then posts its summary, the next run can miss it too. Guess which side of
          “since the last summary” my comment ended up on?
        </p>
      </>
    ),
  },
  {
    id: 'ship', heading: 'Merge and deploy', subtitle: 'Ship it!',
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

export function Workflow() {
  return (
    <ol data-workflow="">
      {steps.map((step, i) => (
        <li key={step.id} className="relative ml-2 border-l border-line pb-5 pl-6 last:border-0 last:pb-0">
          <GuideHeading anchor={step.id} label={step.heading} number={i + 1} />
          <p className="mb-2! italic text-[#bcbcb9]">{step.subtitle}</p>
          {step.body}
        </li>
      ))}
    </ol>
  )
}

// What I do after reading a PR. Each answer names where the work goes next.
const decisions = [
  {
    prompt: 'Looks good, but can we change this?', outcome: 'Same issue → same PR',
    text: 'I might comment “@showers-bot add a test for the empty case.” agent-runner queues a refinement run on the existing branch. I get another review request when it’s done.',
  },
  {
    prompt: 'Nope, let’s try that again', outcome: 'Same issue → new PR',
    text: 'If the approach is wrong, I close the PR and explain why on the issue. I queue it again. The next run starts from the default branch and can read why I closed the earlier attempt.',
  },
  {
    prompt: 'That’s actually my fault', outcome: 'Update the issue → revisit the PR',
    text: 'If I described the wrong behavior, I add a comment on the issue so the original request stays visible. I can then queue another pass on the open PR or close it and start over.',
  },
  {
    prompt: 'Oh, you know what would be cool?', outcome: 'New scope → new issue',
    text: 'I ask local Claude to file a follow-up issue that links back here. I can decide when to assign it without holding up the original change.',
  },
  {
    prompt: 'Well, CI isn’t happy', outcome: 'Read the failure → reproduce it',
    text: 'I check which step failed. If the change broke something, I point the agent at the failing check in a PR comment starting with @showers-bot and ask for a regression test. I check the next run before merging.',
  },
  {
    prompt: 'Where’d my agent go?', outcome: 'agent:failed → inspect and retry',
    text: 'agent-runner marks the job as failed and leaves a comment. I check the logs, narrow the task if needed and add agent:go when I’m ready. An open PR gets a refinement pass. Otherwise agent-issue starts a new attempt.',
  },
  {
    prompt: 'Something else got merged', outcome: 'Clean rebase or needs-rebase',
    text: 'agent-runner tries to bring the PR up to date with the branch it will merge into. If the changes conflict, it marks the PR needs-rebase and leaves the conflict for me to work through.',
  },
  {
    prompt: 'Ship it!', outcome: 'Human merge → deployment checks',
    text: 'If the agent got stuck and opened a draft, I’m the one who marks it ready once we’ve sorted that out. I try the change, check the tests and merge the PR myself. If the deployment checks fail, the previous version stays live.',
  },
]

export function Decisions() {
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
        {decisions.map(decision => (
          <button
            type="button" key={decision.prompt}
            aria-pressed={choice === decision}
            onClick={() => choose(decision)}
            className="min-h-11 border border-line px-2 text-xs hover:border-ink aria-pressed:bg-ink aria-pressed:text-paper sm:text-sm"
          >
            {decision.prompt}
          </button>
        ))}
      </div>
      {/* The reader view and the Markdown copy show every answer at once. */}
      <dl hidden={!reading} data-all-options="">
        {decisions.map(decision => (
          <div key={decision.prompt}>
            <dt>{decision.prompt} · {decision.outcome}</dt>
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
