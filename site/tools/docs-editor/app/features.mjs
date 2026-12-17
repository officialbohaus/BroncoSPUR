// The starlight-codeblocks features the toolbar offers, in the plugin's own groups.
//
// Each feature gives what a toolbar button inserts:
//   fence    an attribute for the opening fence of the code block the cursor is in
//   comment  a directive for the cursor's line, written in the block's comment syntax:
//            at: 'end' after the code, or 'above' on a new line above it
//   example  a small working example, inserted outside a code block (or when the feature has
//            neither fence nor comment)
//   mdx      the example needs an .mdx page (it imports components)
// In fence and comment, $n is the cursor's line number in the block and $word the selected text
// or the word at the cursor. «…» marks text to select after inserting, for you to type over.

const DOCS = 'https://ewels.github.io/starlight-codeblocks/features/'

const block = (lang, attrs, code) => '```' + lang + (attrs ? ' ' + attrs : '') + '\n' + code + '\n```\n'

export const GROUPS = [
    { name: 'Explain', features: [
        { name: 'Inline callout', docs: 'inline-callouts', about: 'A note in a bubble above a line, pointing at a word.',
            comment: { at: 'above', text: '[!callout /$word/] «What this does.»' },
            example: block('js', '', "// [!callout /signal/] «Lets `controller.abort()` cancel the request.»\nconst res = await fetch(url, { signal: controller.signal })") },
        { name: 'Annotation', docs: 'annotations', about: 'A numbered marker that opens a note in a popover.',
            comment: { at: 'end', text: '[!annotate] «Note.»' },
            example: block('yaml', '', 'runs-on: ubuntu-latest # [!annotate] «Uses the Ubuntu runner.»') },
        { name: 'Footnote', docs: 'footnotes', about: 'A numbered badge, with the notes listed under the block.',
            comment: { at: 'above', text: '[!ref] «Note.»' },
            example: block('py', '', '# [!ref] «Creates the application object.»\napp = Flask(__name__)') },
        { name: 'Side annotations', docs: 'side-annotations', about: 'Show annotation notes in a column beside the code.',
            fence: 'annotations="side"',
            example: block('py', 'annotations="side"', 'app = Flask(__name__)  # [!annotate] «Creates the app.»\napp.run()  # [!annotate] «Starts the server.»') },
        { name: 'Scrollycoding', docs: 'scrollycoding', about: 'Prose steps scroll past a block that stays in view.', mdx: true,
            example: "import { Scrollycoding, Step } from 'starlight-codeblocks/components'\n\n<Scrollycoding>\n\n" +
                block('js', '', "import express from 'express'\n\nconst app = express()") +
                '\n<Step focus="1">«Import Express.»</Step>\n<Step focus="3">Create the app object.</Step>\n\n</Scrollycoding>\n' },
        { name: 'Code walkthrough', docs: 'code-walkthrough', about: 'Step through versions of one block, animating the changes.', mdx: true,
            example: "import { CodeWalkthrough } from 'starlight-codeblocks/components'\n\n<CodeWalkthrough>\n\n" +
                block('js', 'step="«Create the app»"', 'const app = express()') + '\n' +
                block('js', 'step="Parse JSON bodies"', 'const app = express()\napp.use(express.json())') +
                '\n</CodeWalkthrough>\n' },
    ] },
    { name: 'Attention', features: [
        { name: 'Focus', docs: 'focus', about: 'Blur every line but the ones you name.',
            fence: 'focus={$n}', example: block('js', 'focus={2}', 'const a = 1\nconst b = 2\nconst c = 3') },
        { name: 'Error line', docs: 'line-states', about: 'Tint a line red, with an optional message.',
            comment: { at: 'end', text: '[!code error] «Message»' },
            example: block('py', '', "for name in names  # [!code error] «SyntaxError: expected ':'»") },
        { name: 'Warning line', docs: 'line-states', about: 'Tint a line yellow, with an optional message.',
            comment: { at: 'end', text: '[!code warning] «Message»' },
            example: block('py', '', 'eval(text)  # [!code warning] «Runs any code in text.»') },
        { name: 'Note line', docs: 'line-states', about: 'Tint a line blue, labelled Note.',
            comment: { at: 'end', text: '[!code info] «Message»' },
            example: block('py', '', 'cache = {}  # [!code info] «Shared by every call.»') },
        { name: 'Success line', docs: 'line-states', about: 'Tint a line green, with an optional message.',
            comment: { at: 'end', text: '[!code success] «Message»' },
            example: block('py', '', 'print("done")  # [!code success] «Prints done.»') },
        { name: 'Squiggle', docs: 'squiggles', about: 'A wavy error line under a word, with a hover message.',
            comment: { at: 'above', text: '[!error /$word/] «Message»' },
            example: block('ts', '', "// [!error /readFle/] «Cannot find name `readFle`.»\nconst text = await readFle('a.txt')") },
        { name: 'Code mention', docs: 'code-mentions', about: 'Link a phrase in the prose to lines of the block below.',
            comment: { at: 'end', text: '[!mention «name»]' },
            example: 'The [base case](#mention:base) stops the recursion.\n\n' +
                block('py', '', 'def fact(n):\n    if n == 0:  # [!mention base]\n        return 1  # [!mention base]\n    return n * fact(n - 1)') },
    ] },
    { name: 'Readability', features: [
        { name: 'Hidden lines', docs: 'hidden-lines', about: 'Hide set-up lines; the copy button still copies them.',
            fence: 'hidden={$n}', example: block('py', 'hidden={1}', 'import json\nprint(json.dumps({"a": 1}))') },
        { name: 'Skipped code', docs: 'skipped-code', about: 'A marker where the block leaves code out.',
            comment: { at: 'above', text: '[!code skip] «Not shown: what was left out»' },
            example: block('js', '', "app.get('/users', async (req, res) => {\n  // [!code skip] «Not shown: read the users»\n})") },
        { name: 'Expandable', docs: 'expandable-blocks', about: 'Show the first lines, with a button to reveal the rest.',
            fence: 'expandable={$n}', example: block('py', 'expandable={2}', 'a = 1\nb = 2\nc = 3\nd = 4') },
        { name: 'Visible whitespace', docs: 'visible-whitespace', about: 'Show spaces and tabs as faint glyphs.',
            fence: 'whitespace', example: block('make', 'whitespace', 'build:\n\tnpm run build') },
        { name: 'Colourised brackets', docs: 'colourised-brackets', about: 'Colour matching brackets by depth.',
            fence: 'brackets', example: block('js', 'brackets', 'const f = (a) => [a.map((x) => ({ x }))]') },
        { name: 'Colour swatches', docs: 'colour-swatches', about: 'A swatch beside each CSS colour. Always on.',
            example: block('css', '', '.button { background: rebeccapurple; }') },
        { name: 'File icon', docs: 'file-icons', about: 'An icon for the file type before the title. Always on.',
            fence: 'title="«file.json»"', example: block('json', 'title="package.json"', '{ "name": "my-site" }') },
        { name: 'Inline code colours', docs: 'inline-code-highlighting', about: 'Syntax colours for inline code, from a {:lang} suffix.',
            example: 'In JavaScript, `[] + {}{:js}` is `"[object Object]"{:js}`.\n' },
        { name: 'Word-level diff', docs: 'word-level-diff', about: 'Highlight the changed words in a diff.',
            example: block('diff', '', '-const timeout = 5000;\n+const timeout = options.timeout ?? 5000;') },
        { name: 'Split diff', docs: 'split-diff', about: 'Let readers switch a diff to side by side.',
            example: block('diff', 'lang="js"', ' const app = express();\n-app.listen(3000);\n+const port = Number(process.env.PORT ?? 3000);\n+app.listen(port);') },
    ] },
    { name: 'Link', features: [
        { name: 'Code link', docs: 'code-links', about: 'Turn text in code into a link with a description card.',
            comment: { at: 'above', text: '[!link /$word/ «https://example.com»] Description.' },
            example: block('py', '', '# [!link /linspace/ «https://numpy.org/doc/stable/reference/generated/numpy.linspace.html»] Evenly spaced numbers.\nx = np.linspace(0, 1, 50)') },
        { name: 'API auto-linking', docs: 'api-auto-linking', about: 'Names in Python code link to their reference. Always on.',
            example: block('py', '', 'import json\nfrom pathlib import Path\nrun = json.loads(Path("run.json").read_text())') },
        { name: 'Line permalinks', docs: 'line-permalinks', about: 'Line numbers that link to each line.',
            fence: 'id="«block-id»"', example: block('yaml', 'id="«cfg»"', 'name: CI\non: push') },
    ] },
    { name: 'Adapt', features: [
        { name: 'Code tabs', docs: 'code-tabs', about: 'Several blocks as one, with editor tabs.',
            example: ':::code-tabs\n' + block('sh', 'title="npm"', 'npm install «pkg»') + block('sh', 'title="pnpm"', 'pnpm add pkg') + ':::\n' },
        { name: 'Fill-in placeholder', docs: 'fill-in-placeholders', about: 'Readers type their own value into the block.',
            fence: 'placeholder="$word"', example: block('sh', 'placeholder="YOUR_TOKEN"', 'export TOKEN=YOUR_TOKEN') },
    ] },
    { name: 'Copy & run', features: [
        { name: 'Smart shell copy', docs: 'smart-shell-copy', about: 'Copy commands without prompts or output. Always on.',
            example: block('sh', '', '$ uv tool install ruff\nResolved 1 package in 180ms') },
        { name: 'Copy marked lines', docs: 'copy-marked-lines', about: 'A copy button for each run of marked lines.',
            fence: '{$n} markCopy', example: block('js', '{2} markCopy', "import fs from 'node:fs'\nfs.writeFileSync('a.txt', 'hi')") },
        { name: 'Open in playground', docs: 'open-in-playground', about: 'A button that opens the example in an online playground.',
            fence: 'playground="«typescript»"', example: block('ts', 'playground="typescript"', 'const n: number = 1') },
        { name: 'Run code', docs: 'run-code', about: 'A Run button that runs the example in the browser.',
            fence: 'runnable', example: block('py', 'runnable', 'print(sum(range(10)))') },
    ] },
]

for (const g of GROUPS) for (const f of g.features) f.docs = DOCS + f.docs + '/'
