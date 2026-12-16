# Error codes

Every CLI failure prints a stable code. Search for it here or in the issue tracker.

| Code | Meaning | What to do |
|---|---|---|
| KIT-E001 | Node.js 18 or newer is required | Install Node.js 18 or newer. |
| KIT-E002 | git is not installed or not on PATH | Install git and make sure it is on PATH. |
| KIT-E100 | .kit/tools.json not found. Run kit plan first | Run kit init or kit plan. |
| KIT-E101 | .kit/tools.json is not valid JSON | Fix the JSON syntax, or regenerate with kit plan --force. |
| KIT-E104 | .kit/tools.json already exists. Use --force to regenerate it (recorded decisions are lost) | Use kit plan --force only if you want to drop recorded decisions. |
| KIT-E105 | Refusing to install the kit in the home folder or the filesystem root | Run init from the project folder, or pass --root <project>. |
| KIT-E107 | Unsafe path or invalid installation data | Check for linked paths and repair malformed JSON before retrying. |
| KIT-E106 | This folder may not be the project root. Ask the user for the project root and rerun with --root <path> | The folder is inside a bigger git repository, or a parent folder already has a kit. Agents: ask the user which folder is the project root, then rerun init with --root. |
| KIT-E110 | The tool manifest is not approved. Resolve conflicts, then run kit approve | Run kit status, resolve conflicts, then kit approve. |
| KIT-E111 | There are unresolved conflicts in .kit/tools.json | Ask the user, then kit resolve <id> keep-theirs|use-ours. |
| KIT-E112 | Unknown conflict id | Check the id with kit status. |
| KIT-E113 | Invalid decision. Use keep-theirs or use-ours (on or off for secrets) | Use keep-theirs or use-ours for a conflict, on or off for secrets. |
| KIT-E114 | A kept tool has no commands. Fill in check/fix for it in .kit/tools.json | Add check (and fix if possible) commands for the kept tool, then approve. |
| KIT-E120 | Presets or templates are missing from this kit install. Run the command through the package (npx) | Run through npx, or re-vendor with init --upgrade. |
| KIT-E121 | Unknown agent or skill | Run kit skills list to see the agents and skills of this kit version. |
| KIT-E130 | Unknown command | Run kit help. |
| KIT-E131 | Unknown stage | Use edit, commit, push or ci. |
| KIT-E200 | One or more checks failed | Read the failing output and fix the code. Do not weaken configs. |
| KIT-E201 | A tool is not installed or not on PATH | Run kit tools install, or install the tool manually, then kit doctor. |
| KIT-E202 | An install command failed | Read the install output. Often a network or permission problem. Run kit report if it looks like a kit bug. |
| KIT-E203 | A skill could not be installed | The vendored CLI fetches skills from the kit repo at its version tag: check the network, or run the command through the package (npx github:aahadaazar/agent-kit skills add ...). Run kit report if the skill is missing from the kit. |
| KIT-E210 | Blocked an edit to a protected file | Fix the code instead. Only the user can allow a config change (KIT_ALLOW_CONFIG_EDIT=1). |
| KIT-W003 | Not inside a git repository | Run the kit from inside a git repository. |
| KIT-W120 | The vendored kit version differs from the running version | Run npx github:aahadaazar/agent-kit init --upgrade. |
| KIT-W130 | .kit/KIT.md already exists and differs from this version. Review .kit/KIT.md.new before merging | Compare the files and merge your changes by hand. |
| KIT-W131 | A file from an older kit version is still in the project | KIT.md in the project root, a kit-made lefthook.yml, .kit/NOTICE or a 0.1 .kit/skills.json. Delete the old file, or run init --upgrade for the registry. |
| KIT-W140 | A file already exists, so the kit left it alone | Nothing to do unless you want the kit default. Merge by hand. A role file from kit 0.1 can be deleted; then run kit agents install. |
| KIT-W301 | Could not install a global tool automatically | Install the tool manually (see the message). For the optional secrets scan, kit resolve secrets off turns it off instead. |
| KIT-W302 | A step needs manual setup before it can run | Make the build-file change with the user, then set enabled to true in .kit/tools.json. |
| KIT-E999 | Unexpected error | A kit bug. Run kit report and file it. |
