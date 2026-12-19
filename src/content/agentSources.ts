// These are Ansible templates. The installed scripts don’t have the .j2 suffix.
const homelab = 'https://github.com/andrewshowers/homelab'
const templates = `${homelab}/blob/main/roles/devbox/templates`

export const sources = {
  homelab,
  timer: `${templates}/agent-runner.timer.j2`,
  service: `${templates}/agent-runner.service.j2`,
  runner: `${templates}/agent-runner.j2`,
  issue: `${templates}/agent-issue.j2`,
  hook: `${templates}/commit-msg.j2`,
  role: `${homelab}/tree/main/roles/devbox`,
  docs: `${homelab}/blob/main/docs/agent-workflow.md`,
}
