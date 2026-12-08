// The last opened lesson (#lab or #lab/mode), so the menu can offer to continue where the class stopped.
const KEY = 'edulab_last_lesson_v1';

export function rememberLesson(route) {
    try {
        localStorage.setItem(KEY, route);
    } catch {
        // storage blocked: no "Continue" button then
    }
}

export function lastLesson() {
    try {
        return localStorage.getItem(KEY) || null;
    } catch {
        return null;
    }
}
