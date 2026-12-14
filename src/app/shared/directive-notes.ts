/** Display opinions only; retain the original audit trail unchanged. */
export function directiveNotesFromTrace(trace?: string | null): string {
    if (!trace?.trim()) return '';
    const blocks = trace.trim().split(/(?=^\[\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}\s+-\s+)/m);
    return blocks.map(block => {
        const match = block.match(/^\[\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}\s+-\s+(.+)\]:\s*([\s\S]*)$/);
        // Preserve manually entered opinions that have no generated audit prefix.
        if (!match) return block.trim();
        const [, actor, content] = match;
        if (!content.trim()) return '';
        if (/^Giám đốc\b/i.test(actor)) return 'Giám đốc: ' + content.trim();
        if (/^Chánh (?:VP|văn phòng)\b/i.test(actor)) return 'Chánh văn phòng: ' + content.trim();
        return ''; // Delivery/assignment/completion events belong in history, not opinions.
    }).filter(Boolean).join('\n\n');
}
