// The words of a line as they are spoken: stage notes and symbols removed
export const spoken = text => text.replace(/\*[^*]*\*/g, ' ').replace(/["()“”]/g, '').replace(/CT ?100/g, 'සීටී හන්ඩ්‍රඩ්').replace(/(^|\s)රු\. ?/g, "$1රුපියල් ").replace(/\s+/g, ' ').trim();
// Short key that finds a recorded line (FNV-1a over speaker and words)
export const vkey = (who, t) => { let h = 2166136261; for (const c of who + '|' + t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36); };
