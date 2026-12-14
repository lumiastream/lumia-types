#!/usr/bin/env node
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative, resolve } from 'node:path';

const projectRoot = resolve(process.cwd());
const pluginSource = resolve(projectRoot, 'chatgpt-plugin');
const outRoot = resolve(pluginSource, 'dist');
const pluginOut = join(outRoot, 'lumia-stream');
const zipPath = join(outRoot, 'lumia-stream-chatgpt-plugin.zip');

const skills = [
	{
		name: 'lumia-custom-overlays',
		description:
			'Create, update and debug Lumia Stream Custom Overlays (HTML, CSS, JS, Configs and Data tabs). Use when someone asks for a Lumia overlay, widget, alert box, goal bar, chat box or any overlay code for Lumia Stream.',
		docsDir: 'docs/custom-overlays',
		instructions: 'gpt-instructions.md',
	},
	{
		name: 'lumia-custom-code',
		description:
			'Write and debug Lumia Stream Custom JavaScript for commands and alerts (the Custom Javascript tab). Use when someone asks for Lumia custom code, a command script, done(), actions([...]) or Lumia helper functions like chatbot, setVariable or addLoyaltyPoints.',
		docsDir: 'docs/custom-code',
		instructions: 'gpt-instructions.md',
	},
];

const skipFile = (name) => name.startsWith('.') || name === '_category_.json';

function listFiles(dir) {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		if (skipFile(entry.name)) return [];
		const path = join(dir, entry.name);
		return entry.isDirectory() ? listFiles(path) : [path];
	});
}

rmSync(outRoot, { recursive: true, force: true });
mkdirSync(pluginOut, { recursive: true });

const { version } = JSON.parse(readFileSync(join(projectRoot, 'package.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(pluginSource, 'plugin.json'), 'utf8'));
writeFileSync(join(pluginOut, 'plugin.json'), `${JSON.stringify({ ...manifest, version }, null, '\t')}\n`);
cpSync(join(pluginSource, 'assets'), join(pluginOut, 'assets'), { recursive: true });

for (const skill of skills) {
	const docsDir = join(projectRoot, skill.docsDir);
	const skillDir = join(pluginOut, 'skills', skill.name);
	const referencesDir = join(skillDir, 'references');
	const references = listFiles(docsDir)
		.map((file) => relative(docsDir, file))
		.filter((file) => file !== skill.instructions)
		.sort();

	for (const file of references) {
		mkdirSync(join(referencesDir, file, '..'), { recursive: true });
		cpSync(join(docsDir, file), join(referencesDir, file));
	}

	const body = readFileSync(join(docsDir, skill.instructions), 'utf8').trim();
	const referenceList = references.map((file) => `- [${file}](./references/${file})`).join('\n');
	const skillMd = [
		'---',
		`name: ${skill.name}`,
		`description: ${JSON.stringify(skill.description)}`,
		'---',
		'',
		body,
		'',
		'## Reference files',
		'',
		'Every file named above lives in `references/`. Read the relevant ones before answering.',
		'',
		referenceList,
		'',
	].join('\n');
	writeFileSync(join(skillDir, 'SKILL.md'), skillMd);
}

execFileSync('zip', ['-qr', zipPath, '.'], { cwd: pluginOut });
console.log(`ChatGPT plugin v${version} written to ${relative(projectRoot, zipPath)}`);
