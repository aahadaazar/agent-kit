'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const registry = require(path.join(root, 'presets/skills.json'));

function document(file, name) {
  const text = fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!match) throw new Error(`Missing frontmatter in ${file}`);
  const [, header, body] = match;
  const field = key => header.match(new RegExp(`^${key}: (.+)$`, 'm'))?.[1].trim();
  if (field('name') !== name || !body.trim()) throw new Error(`Invalid document: ${file}`);
  return { body: body.trim(), description: field('description'), when: field('when') };
}

const skills = [];
const roles = new Map();
for (const { name, owner, enabled, when, uses = [] } of registry.skills) {
  if (enabled === false) continue;
  const { body, description } = document(`skills/${name}/SKILL.md`, name);
  if (!description || skills.some(skill => skill.name === name)) throw new Error(`Invalid skill: ${name}`);
  skills.push({ name, description, owner, when, uses, body });
  if (!roles.has(owner)) {
    const role = document(`agents/${owner}.md`, owner);
    const [intro, workflow] = role.body.split('{{skills}}');
    if (!intro.trim() || !workflow) throw new Error(`Invalid role: ${owner}`);
    roles.set(owner, { name: owner, description: intro.trim(), when: role.when, skills: [] });
  }
  roles.get(owner).skills.push(name);
}
const skillNames = new Set(skills.map(skill => skill.name));
for (const skill of skills) {
  for (const dependency of skill.uses) {
    if (!skillNames.has(dependency)) throw new Error(`${skill.name} needs unavailable skill: ${dependency}`);
  }
}

const output = path.join(__dirname, '../catalog-data.json');
fs.writeFileSync(output, `${JSON.stringify({ roles: [...roles.values()], skills }, null, 2)}\n`);
console.log(`Wrote ${path.relative(root, output)} (${skills.length} skills, ${roles.size} roles).`);
