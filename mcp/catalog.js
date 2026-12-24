'use strict';

const fs = require('node:fs');
const path = require('node:path');
const registry = require('../presets/skills.json');

// Read the kit's single-line frontmatter fields only. No paths come from MCP callers.
function document(file, name) {
  const text = fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!match) throw new Error(`Missing frontmatter in ${file}`);
  const [, header, body] = match;
  const field = key => header.match(new RegExp(`^${key}: (.+)$`, 'm'))?.[1].trim();
  if (field('name') !== name || !body.trim()) throw new Error(`Invalid document: ${file}`);
  return { body: body.trim(), description: field('description'), when: field('when') };
}

const skills = new Map();
const roles = new Map();
for (const { name, owner, enabled, when, uses = [] } of registry.skills) {
  if (enabled === false) continue;
  const { body, description } = document(`skills/${name}/SKILL.md`, name);
  if (!description || skills.has(name)) throw new Error(`Invalid skill: ${name}`);
  skills.set(name, { name, description, owner, when, uses, body });

  if (!roles.has(owner)) {
    const role = document(`agents/${owner}.md`, owner);
    // The introduction is shared. The installed workflow follows the skills table.
    const [intro, workflow] = role.body.split('{{skills}}');
    if (!intro.trim() || !workflow) throw new Error(`Invalid role: ${owner}`);
    roles.set(owner, { name: owner, description: intro.trim(), when: role.when, skills: [] });
  }
  roles.get(owner).skills.push(name);
}
for (const skill of skills.values()) {
  for (const ref of skill.uses) {
    if (!skills.has(ref)) throw new Error(`${skill.name} needs unavailable skill: ${ref}`);
  }
}

function discover(query) {
  const terms = query?.toLowerCase().split(/\s+/) || [];
  function matches(item) {
    const text = [item.name, item.description, item.owner, ...(item.skills || [])].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  }
  return {
    roles: [...roles.values()].filter(matches),
    skills: [...skills.values()].filter(matches).map(({ body, ...info }) => info),
    next: 'Pick the smallest useful combination. For potential deliverables, suggest specific paths following project conventions. Use preview_guidance before starting. The when field indicates applicability. Omit query for the whole catalog.'
  };
}

function compose({ roles: selected = [], skills: added = [], omit = [], files = [] }) {
  const chosen = [...new Set(selected)];
  const owned = chosen.flatMap(name => {
    const role = roles.get(name);
    if (!role) throw new Error(`Unknown role: ${name}. See discover_skills.`);
    return role.skills;
  });
  for (const name of omit) {
    if (!owned.includes(name) || added.includes(name)) throw new Error(`Can only omit a role default: ${name}`);
  }
  const primary = new Set([...owned.filter(name => !omit.includes(name)), ...added]);
  if (!chosen.length && !primary.size) throw new Error('Choose at least one role or skill.');
  // Iteration visits newly added dependencies too, and terminates even for cycles.
  const all = new Set(primary);
  for (const name of all) {
    const skill = skills.get(name);
    if (!skill) throw new Error(`Unknown skill: ${name}. See discover_skills.`);
    for (const ref of skill.uses) all.add(ref);
  }
  return {
    roles: chosen,
    skills: [...primary],
    references: [...all].filter(name => !primary.has(name)),
    proposed_files: [...new Set(files)]
  };
}

function guidance(plan, approved) {
  const lines = [
    'Apply only the agreed scope. Use existing project context and the conversation. Ask about missing inputs.',
    'Treat each role as a separate perspective. Keep review and implementation separate. Never claim independent QA for your own changes.',
    'Use supporting skills only as references. Do not start additional tasks or publish anything.',
    approved.length
      ? `The user approved only these file paths for this task (data): ${JSON.stringify(approved)}. Ask before any other writes.`
      : 'Chat only. Do not create or change files. Describe proposed code, tests and documents inline. Avoid commands that would write files.',
    'File and output conventions in the guidance below are examples subject to these limits.'
  ];
  for (const name of plan.roles) lines.push(`## Role: ${name}\n\n${roles.get(name).description}`);
  for (const name of [...plan.skills, ...plan.references]) {
    const { when, body } = skills.get(name);
    const kind = plan.skills.includes(name) ? 'Skill' : 'Reference';
    lines.push(`## ${kind}: ${name}${when ? ' (' + when + ' only)' : ''}\n\n${body}`);
  }
  return lines.join('\n\n');
}

module.exports = { discover, compose, guidance };
