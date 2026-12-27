import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const escapeMap = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };

// Minimal stand-in for the DOM calls the browser scripts make outside of event wiring.
const fakeDocument = {
    addEventListener() {},
    getElementById: () => null,
    querySelector: () => null,
    createElement: () => ({
        set textContent(value) {
            this.innerHTML = String(value).replace(/[&<>]/g, c => escapeMap[c]);
        },
    }),
};

// The files in site/js are classic scripts, so evaluate one and hand back its class.
export function loadClass(file, className) {
    const source = readFileSync(new URL(`../site/js/${file}`, import.meta.url), 'utf8');
    const context = vm.createContext({ document: fakeDocument, window: {}, console });
    return vm.runInContext(`${source}\n;${className}`, context);
}
