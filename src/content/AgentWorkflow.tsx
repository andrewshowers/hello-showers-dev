import { useContext } from 'react'
import { GuideReader } from '../home/GuideReader'
import { Link } from 'react-router'
import { GuideHeading } from '../home/GuideHeading'
import { ProjectGuide, GuideLink } from '../home/ProjectGuide'
import { guideDate, ReaderMode } from '../home/guide'
import { Decisions, Workflow } from './WorkflowSteps'
import { Architecture, Sources } from './AgentArchitecture'
import type { Project } from './projects'
import './agentWorkflow.css'

// "How I work with AI": the project window at /projects/agent-workflow and
// its reader view at /projects/agent-workflow/read share these chapters.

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

function Intro() {
  return (
    <>
      <p>
        I can pull out my phone, assign a <GuideLink href="https://docs.github.com/en/issues/tracking-your-work-with-issues/about-issues">GitHub issue</GuideLink> to
        a bot, put my phone back in my pocket, and get a notification a little while later that there’s code ready for me to review.
      </p>
      <p>If I want something changed, I leave a comment.</p>
      <p>Somewhere in my house, a computer gets back to work.</p>
      <p>As long as I have an internet connection, I can be anywhere in the world.</p>
      <p className="font-medium">I think that’s pretty cool.</p>
      <p>
        I’ve been experimenting with using AI to help me build my personal projects, and in typical fashion,
        I’ve gotten a little carried away with it. I’m using this setup to build the website you’re reading this on.
      </p>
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
      <p>
        By the time Claude and I finish talking through my one little idea,{' '}
        I’ve got six things I’d like to build and approximately zero interest in doing any of them that night.
      </p>
      <p>
        If we write them up while we still have all that context, I can pick one up a week later{' '}
        without trying to remember which terminal window I left that conversation in.
        GitHub already does a pretty good job of keeping track of this stuff.
      </p>
      <p>
        The part I wanted to automate was getting the issue to the agent and getting the work back to me.
        I can do both from GitHub on my phone with my laptop closed.
      </p>
      <p>
        If I want to poke around on the devbox myself, I can open a terminal in{' '}
        <GuideLink href="https://www.superlogical.com/rex">Rex</GuideLink> and connect over{' '}
        <GuideLink href="https://tailscale.com/">Tailscale</GuideLink>. Most of the time I just wait for GitHub to tell me I have something to review.
      </p>
      <p>Also, I have a homelab. I have to find things for it to do somehow.</p>
      <Handoff />
      <GuideHeading anchor="showers-bot" label="Meet @showers-bot" className="bot-heading">
        <img src="/showers-bot.png" alt="" width="44" height="44" />
        <span>Meet <GuideLink href="https://github.com/showers-bot">@showers-bot</GuideLink></span>
      </GuideHeading>
      <p>
        Despite the name, showers-bot doesn’t actually know how to write any code.{' '}
        He’s my second GitHub account. I created it the same way I created my first one, using GitHub’s regular signup form.
        There’s no “make this one a bot” checkbox.
      </p>
      <p>
        A script on my devbox called <code>agent-runner</code> checks GitHub for work I’ve assigned to him.
        Claude Code or Codex writes the code. The pull request comes from showers-bot.
      </p>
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

function Closing() {
  return (
    <div className="mt-7 border-t border-line pt-6">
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

const chapters = [
  { label: 'How it works', title: 'Somewhere in my house…', body: <Intro /> },
  { label: 'The workflow', title: 'From “I wonder…” to production', body: <Workflow /> },
  { label: 'What if…?', title: 'Well, that didn’t go quite as planned.', body: <Decisions /> },
  { label: 'Under the hood', title: 'Why does this work?', body: <Architecture /> },
  { label: 'Open questions', title: 'What I’m still figuring out', body: <><OpenQuestions /><Closing /></> },
]

export default function AgentWorkflow({ project }: { project: Project }) {
  return <ProjectGuide project={{ ...project, status: 'Updated ' + guideDate }} sources={<Sources />} chapters={chapters} />
}

export function Reader() {
  return <GuideReader chapters={chapters} />
}
