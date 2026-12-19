import { useContext } from 'react'
import { GuideReader } from '../home/GuideReader'
import { Link } from 'react-router'
import { GuideHeading } from '../home/GuideHeading'
import { ProjectGuide, GuideLink } from '../home/ProjectGuide'
import { guideDate, guideId, ReaderMode } from '../home/guidePreview'
import { Decisions, Workflow } from './AgentWorkflow'
import { Architecture, Sources } from './AgentArchitecture'
import { sources } from './agentSources'
import { projects, type Project } from './projects'
import { site } from './site'
import './personal.css'

function Handoff() {
  const description = 'My laptop (Claude Code) → GitHub issue → devbox (Claude Code or Codex) → tests → pull request → my review → merge and deploy. Feedback sends the same branch back for another pass.'
  if (useContext(ReaderMode)) {
    return <p>{description}</p>
  }
  return (
    <figure className="handoff my-6 border-y border-line bg-paper text-xs"
      data-markdown={description}>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <span className="uppercase tracking-widest">[ The handoff ]</span>
        <span className="text-dim">Keep reading to meet @showers-bot, or pick a step to jump ahead in the workflow.</span>
      </figcaption>
      <div className="handoff-machines">
        <Link to="#plan" className="machine">
          <pre aria-hidden="true">{` ┌──────────┐
 │ >_       │
 │          │
 └──────────┘
╘════════════╛`}</pre>
          <strong>01 My laptop</strong>
          <span>Claude Code</span>
          <span>@andrewshowers</span>
        </Link>
        <Link to="#queue" className="machine">
          <pre aria-hidden="true">{`┌────────────┐
│ ○ Issue    │
│ ────────── │
│ -> assign  │
└────────────┘`}</pre>
          <strong>02 GitHub</strong>
          <span>Assign issue</span>
          <span>@showers-bot</span>
        </Link>
        <Link to="#pickup" className="machine">
          <pre aria-hidden="true">{`┌────────────┐
│ [:::::]  `}<span className="activity">●</span>{` │
│ [=====]  • │
│ [=====]  • │
└────────────┘`}</pre>
          <strong>03 My devbox</strong>
          <span>agent-runner</span>
          <span>Pick up work</span>
        </Link>
      </div>
      <div className="handoff-steps">
        <Link to="#run"><span>04</span>Build &amp; test <small>Claude Code or Codex</small></Link>
        <Link to="#pr"><span>05</span>Open PR <small>@showers-bot</small></Link>
        <Link to="#review"><span>06</span>Review <small>Me</small></Link>
        <Link to="#ship"><span>07</span>Merge <small>GitHub Actions → deploy</small></Link>
        <Link to="#decisions" className="return-path" title="Explore what happens when I ask for changes"
          aria-label="Feedback from review goes back to build and test. Explore review decisions">
          <span>Feedback</span>
        </Link>
      </div>
    </figure>
  )
}

function DraftHandoff() {
  return (
    <figure className="my-6 border-y border-line bg-paper px-2 py-5 text-center text-xs">
      <div className="grid grid-cols-2 divide-x divide-line">
        <Link to="#plan" className="machine">
          <pre aria-hidden="true">{` ┌──────────┐
 │ >_       │
 │          │
 └──────────┘
╘════════════╛`}</pre>
          <strong>01 My laptop</strong>
          <span>Claude Code</span>
          <span>@andrewshowers</span>
        </Link>
        <Link to="#pickup" className="machine">
          <pre aria-hidden="true">{`┌────────────┐
│ [:::::]  `}<span className="activity">●</span>{` │
│ [=====]  • │
│ [=====]  • │
└────────────┘`}</pre>
          <strong>03 My devbox</strong>
          <span>Claude or Codex</span>
          <span>@showers-bot</span>
        </Link>
      </div>
      <div className="grid grid-cols-2" aria-hidden="true">
        <div className="signal">↓</div><div className="signal">↑</div>
      </div>
      <div className="mx-auto w-3/4 border-x border-b border-dim pb-2">
        <Link to="#queue">02 GitHub · Assign issue</Link>
      </div>
      <div className="signal" aria-hidden="true">↓</div>
      <div className="grid gap-2 text-left sm:mx-5">
        <Link to="#run" className="map-line"><span>04</span>Build &amp; test <code>agent:running</code></Link>
        <Link to="#pr" className="map-line"><span>05</span>Open PR <span>review requested</span></Link>
        <Link to="#review" className="map-line"><span>06</span>Review <span>↺ back to build</span></Link>
        <Link to="#ship" className="map-line"><span>07</span>Merge <span>→ deploy</span></Link>
      </div>
      <figcaption className="mt-4 text-dim">Pick a step to see what happens.</figcaption>
    </figure>
  )
}

function GettingStarted() {
  return (
    <aside className="my-6 border-y border-line bg-paper px-4 py-5 sm:px-6">
      <GuideHeading anchor="start" label="Do I need a homelab to try this?" />
      <p>Nope. You can get started with <strong>a computer, a GitHub account and one AI subscription</strong> that includes a coding agent.</p>
      <p>If I were starting over, here’s what I’d try first.</p>
      <ol className="my-4 list-decimal space-y-2 pl-5 marker:text-dim">
        <li>Pick one small thing you’d like to change. Talk it through with your agent and write up a GitHub issue together.</li>
        <li>Open a fresh session on the same computer. Give it the issue, ask it to make the change on a new branch and have it show you how it tested it.</li>
        <li>Open a pull request, read the diff and try it yourself. Ask questions, request changes and merge when you’re happy with it.</li>
      </ol>
      <p>That’s it. Copying and pasting the issue and your feedback into the session works just fine.</p>
      <p className="mb-0!">At some point I apparently decided copying and pasting was too much work.</p>
    </aside>
  )
}

function Intro({ combined }: { combined: boolean }) {
  return (
    <>
      <p>
        I can pull out my phone, assign a <GuideLink href="https://docs.github.com/en/issues/tracking-your-work-with-issues/about-issues">GitHub issue</GuideLink> to
        a bot, put my phone back in my pocket, and get a notification a little while later that there’s code ready for me to review.
      </p>
      <p>If I want something changed, I leave a comment.</p>
      <p>Somewhere in my house, a computer gets back to work.</p>
      {combined && <p>As long as I have an internet connection, I can be anywhere in the world.</p>}
      <p className="font-medium">I think that’s pretty cool.</p>
      <p>
        I’ve been experimenting with using AI to help me build my personal projects, and in typical fashion,
        I’ve gotten a little carried away with it. I’m using this setup to build the website you’re reading this on.
      </p>
      {combined ? (
        <>
          <GuideHeading anchor="handoff" label="How does Claude know what we decided?" />
          <p>
            I talk through an idea with Claude Code on my laptop. The computer doing the work
            at home (my devbox) starts a fresh session of Claude Code or Codex.
          </p>
          <p>Even if I pick Claude again, it has absolutely no idea what we just spent an hour talking about.</p>
          <p>
            <strong>So I have Claude write a GitHub issue for the next session to read.</strong>{' '}
            As it turns out, writing a half-decent GitHub issue is still a useful skill!
          </p>
          <GettingStarted />
          <GuideHeading anchor="why" label="So why did I build all this?" />
        </>
      ) : (
        <>
          <h4>Couldn’t you just use Claude Code?</h4>
          <p>Yep. I do. A lot.</p>
        </>
      )}
      <p>
        {combined ? 'By the time Claude and I finish talking through my one little idea,' :
          'I usually start by opening Claude Code on my laptop and talking through an idea. By the time we’re done,'}{' '}
        I’ve got six things I’d like to build and approximately zero interest in doing any of them that night.
      </p>
      <p>
        {combined ? 'If we write them up while we still have all that context, I can pick one up a week later' :
          'I can have Claude write up the issues while we still have all that context. A week from now, I can pick one up'}{' '}
        without trying to remember which terminal window I left that conversation in.
        GitHub already does a pretty good job of keeping track of this stuff.
      </p>
      {combined && (
        <>
          <p>
            The part I wanted to automate was getting the issue to the agent and getting the work back to me.
            I can do both from GitHub on my phone with my laptop closed.
          </p>
          <p>
            If I want to poke around on the devbox myself, I can open a terminal in{' '}
            <GuideLink href="https://www.superlogical.com/rex">Rex</GuideLink> and connect over{' '}
            <GuideLink href="https://tailscale.com/">Tailscale</GuideLink>. Most of the time I just wait for GitHub to tell me I have something to review.
          </p>
        </>
      )}
      <p>Also, I have a homelab. I have to find things for it to do somehow.</p>
      {combined ? <Handoff /> : <DraftHandoff />}
      {!combined && (
        <>
          <p>
            There’s a fun little detail here. Claude on my laptop and Claude on my devbox are two completely
            separate sessions. They have absolutely no idea what the other one’s been up to.
          </p>
          <p>
            Anything from our conversation I want the other session to know needs to make its way into GitHub.
            As it turns out, writing a half-decent GitHub issue is still a useful skill!
          </p>
        </>
      )}
      <GuideHeading anchor="showers-bot" label="Meet @showers-bot" className="bot-heading">
        <img src="/showers-bot.png" alt="" width="44" height="44" />
        <span>Meet <GuideLink href="https://github.com/showers-bot">@showers-bot</GuideLink></span>
      </GuideHeading>
      <p>
        {combined && 'Despite the name, showers-bot doesn’t actually know how to write any code. '}
        He’s my second GitHub account. I created it the same way I created my first one, using GitHub’s regular signup form.
        There’s no “make this one a bot” checkbox.
      </p>
      {combined && (
        <p>
          A script on my devbox called <code>agent-runner</code> checks GitHub for work I’ve assigned to him.
          Claude Code or Codex writes the code. The pull request comes from showers-bot.
        </p>
      )}
      <p>
        GitHub calls it a <strong>machine account</strong> because I use it exclusively for automation.{' '}
        <GuideLink href="https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#3-account-requirements">Section B.3 of GitHub’s Terms of Service</GuideLink>{' '}
        allows one free machine account in addition to a free personal account. As the person who signed up and accepted the terms, I’m responsible for what it does (yikes).
      </p>
      <p>
        I added showers-bot as a collaborator with write access. Now I can assign it work, get a notification
        when it opens a <GuideLink href="https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests">pull request</GuideLink>{' '}
        (PR) and review it just like I would another developer’s work. It can’t bypass my{' '}
        <GuideLink href="https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches">branch protection rules</GuideLink>.
      </p>
    </>
  )
}

const edits = {
  plan: {
    title: 'I wonder if I could…',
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
  queue: { title: 'Write it down while I still remember what we decided' },
  pickup: { title: 'So how does my server know I assigned it something?' },
  run: {
    title: 'What if both agents edit the same file?',
    body: (
      <>
        <p>Well, if they’re both working out of the same directory, probably nothing good.</p>
        <p>
          The script that manages a single run, <GuideLink source href={sources.issue}>agent-issue</GuideLink>,
          uses <GuideLink href="https://git-scm.com/docs/git-worktree">Git worktrees</GuideLink>.
          I can have multiple branches of the same repository checked out in separate directories at the same time.
        </p>
        <p>
          For a new issue, the script fetches the discussion, creates a branch from the default branch,
          checks it out in its own directory and sets aside a range of ports for test servers.
          It puts together the prompt and starts Claude Code or Codex to write and test the code.
        </p>
        <p>Can they still step on each other’s toes? Yep. <Link to="#limitations">More on that later.</Link></p>
      </>
    ),
  },
  pr: { title: 'My phone goes off' },
  review: {
    title: 'Okay, what did I just agree to put on my website?',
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
      </>
    ),
  },
  ship: { title: 'Ship it!' },
}

const headings = {
  plan: 'Plan the change with Claude Code',
  queue: 'Create and assign a GitHub issue',
  pickup: 'Pick up queued issues with agent-runner',
  run: 'Build and test in a Git worktree',
  pr: 'Open a pull request and run CI',
  review: 'Review the diff and request changes',
  ship: 'Merge and deploy',
}

const combinedEdits = {
  ...edits,
  review: {
    ...edits.review,
    body: (
      <>
        {edits.review.body}
        <p>
          I can also manage to leave a comment just as the agent is finishing up. If it misses my
          comment and then posts its summary, the next run can miss it too. Guess which side of
          “since the last summary” my comment ended up on?
        </p>
      </>
    ),
  },
  run: {
    title: edits.run.title,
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
}

const prompts = [
  'Looks good, but can we change this?', 'Nope, let’s try that again',
  'That’s actually my fault', 'Oh, you know what would be cool?',
  'Well, CI isn’t happy', 'Where’d my agent go?',
  'Something else got merged', 'Ship it!',
]

function Lessons() {
  return (
    <>
      <h4>Two AIs are better than one, right?</h4>
      <p>I had Claude Code run a script that checked some of the data in my database.</p>
      <p>It passed.</p>
      <p>I had Codex run it too. It passed.</p>
      <p><GuideLink href={`${site.links.source}/actions/runs/49395815357`}>We pushed it to GitHub and it immediately failed.</GuideLink></p>
      <p>
        Turns out the Supabase CLI changes the structure of its output when it detects an AI agent.
        Both agents got an object with the list under <code>rows</code>. GitHub got the list itself.
        They could’ve run that test a hundred times and neither of them would’ve caught it.
      </p>
      <p>That was a fun one.</p>
      <h4>Apparently everybody wants port 54322.</h4>
      <p>
        Remember those separate working directories? Two copies of the code still want to start a local
        database on the same port. On the same computer. At the same time.
      </p>
      <p>
        This project now uses the port range assigned to each run. Other tools can still have fixed ports,
        and both agents run as the same Unix user. Separate directories aren’t a sandbox.
      </p>
      <h4>Did you get my last message?</h4>
      <p>
        If I comment while an agent is finishing up, it can miss the comment and post its summary.
        The next run looks for comments <em>after</em> that summary. Guess which comment it won’t see?
      </p>
    </>
  )
}

function OpenQuestions() {
  return (
    <>
      <GuideHeading anchor="context" label="How much context is enough?" />
      <p>
        If I leave something out of an issue, the agent has to make assumptions. If I spell out every
        step, I’ve pretty much picked an implementation before it’s even looked at the code.
      </p>
      <p>
        I’m curious how often I could get a better result by spending a little more time explaining
        the problem and a little less time telling the agent how I think it should solve it.
      </p>

      <GuideHeading anchor="dependencies" label="Can I give it a whole feature?" />
      <p>
        Say Claude and I break a feature into five issues. I can start the first two right away.
        The third needs changes from both of them. Once that’s merged, the last two can go ahead.
      </p>
      <pre aria-hidden="true" className="my-4 bg-paper py-5 text-center font-mono text-xs leading-5 sm:text-sm">{`#1 ──┐          ┌──► #4
     ├──► #3 ───┤
#2 ──┘          └──► #5`}</pre>
      <p>
        Right now I’m the one keeping track of what can start when. GitHub already supports{' '}
        <GuideLink href="https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-issue-dependencies">issue dependencies</GuideLink>.
        Could <code>agent-runner</code> pick up the next issue once everything blocking it has been merged?
      </p>
      <p>Would I want it to do that every time? I’m not sure yet.</p>

      <GuideHeading anchor="follow-ups" label="What happens when an agent finds another problem?" />
      <p>
        If I come across an unrelated bug while I’m working on something, I’ll usually file an issue
        and get back to what I was doing. Should my agents be able to do the same thing?
      </p>
      <p>
        I’ve been thinking about letting them file issues for me to review. I’d still decide which
        ones were worth working on before anything could start.
      </p>
      <p>I’m also curious how long it would take before I had 400 suggestions for refactoring my website.</p>

      <GuideHeading anchor="concurrency" label="How much can I run at once?" />
      <p>
        Right now I can run one Claude Code agent and one Codex agent at the same time.
        What happens if I bump that up to four? Eight?
      </p>
      <p>
        Giving each agent a worktree solved one problem. Then two copies of this website
        tried to start a database on the same port. I had to get the development server and
        the local database to use the ports assigned to each run.
      </p>
      <p>Incidentally, I fixed that by opening a GitHub issue and assigning it to @showers-bot.</p>
      <p>
        That works as long as all the tools I’m using let me change their ports. And even if
        I figure all of that out, there’s still only one of me.
      </p>

      <GuideHeading anchor="bottleneck" label="Am I the bottleneck?" />
      <p>It’s entirely possible for my agents to write code faster than I can reasonably review it.</p>
      <p>I’m still figuring out what to do with that information.</p>
      <p>
        There’s very little value in having ten pull requests waiting for me if I don’t have time
        to understand what any of them are doing. I could automate more of the review process,
        but at some point I have to ask myself what I’m trying to accomplish by doing that.
      </p>
    </>
  )
}

function Closing({ combined = false }: { combined?: boolean }) {
  return (
    <div className="mt-7 border-t border-line pt-6">
      {!combined && <p>I’m still very much figuring this out.</p>}
      <p>
        One of the things I enjoy most about personal projects is learning how everything works,
        and I don’t want to lose that just because I can get an AI to write a bunch of code for me.
      </p>
      <p>
        I also think there’s a pretty big difference between getting something to work and understanding why it works.
      </p>
      <p>I’m trying to get better at both.</p>
      <p>
        If you’re doing something similar, have suggestions for improving this setup, or think I’ve made
        something unnecessarily complicated (entirely possible), I’d love to hear about it.
      </p>
      <Link to="/guestbook">Come say hi in the guestbook →</Link>
    </div>
  )
}

function guideChapters(project: Project) {
  const combined = project.id === guideId
  return [
      { label: 'How it works', title: 'Somewhere in my house…', body: <Intro combined={combined} /> },
      { label: 'The workflow', title: 'From “I wonder…” to production', body: <Workflow edits={combined ? combinedEdits : edits} headings={combined ? headings : undefined} /> },
      { label: 'What if…?', title: 'Well, that didn’t go quite as planned.', body: <Decisions prompts={prompts} /> },
      { label: 'Under the hood', title: combined ? 'Why does this work?' : 'What’s actually running on that server?', body: <Architecture personal combined={combined} /> },
      combined
        ? { label: 'Open questions', title: 'What I’m still figuring out', body: <><OpenQuestions /><Closing combined /></> }
        : { label: 'Lessons learned', title: 'A few things I learned the hard way', body: <><Lessons /><Closing /></> },
  ]
}

export default function PersonalWorkflow({ project }: { project: Project }) {
  return <ProjectGuide project={{ ...project, status: 'Updated ' + guideDate }} sources={<Sources />} chapters={guideChapters(project)} />
}

export function Reader() {
  const project = projects.find(item => item.id === guideId)!
  return <GuideReader chapters={guideChapters(project)} />
}
