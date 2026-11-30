const numberWords = [
  ['a', 'an', 'one', 'एक'], ['two', 'दो'], ['three', 'तीन'], ['four', 'चार'],
  ['five', 'पांच', 'पाँच'], ['six', 'छह'], ['seven', 'सात'], ['eight', 'आठ'],
  ['nine', 'नौ'], ['ten', 'दस'],
];
const numbers = new Map(numberWords.flatMap((words, index) => words.map(word => [word, index + 1])));

export function parseCommand(input, catalog) {
  const normalized = input.toLowerCase().normalize('NFC').replace(/[।.!?]/gu, ' ')
    .replace(/[०-९]/gu, digit => String('०१२३४५६७८९'.indexOf(digit)))
    .replace(/\s+/g, ' ').trim();
  if (/^(?:yes(?:,? (?:confirm|place the order))?|confirm(?: (?:my|the) order)?|place (?:my|the) order|हाँ|हां|पुष्टि करें)$/.test(normalized)) return { type: 'confirm' };
  if (/^(?:clear(?: (?:my|the) cart)?|empty(?: (?:my|the) cart)?|कार्ट खाली करो|कार्ट खाली करें)$/.test(normalized)) return { type: 'clear' };
  const changes = [];
  const parts = normalized.split(/\s*(?:,|\s+and\s+|\s+और\s+)\s*/u);
  for (let part of parts) {
    part = part.replace(/^(?:please\s+|i (?:would like|want)\s+|i'd like\s+|(?:can|could) i (?:get|have)\s+|give me\s+|actually\s+)+/u, '')
      .replace(/\s+(?:please|चाहिए|दीजिए)$/u, '');
    let operation = 'add';
    const prefix = /^(make (?:that|it)|change to|set|remove|delete|add|order)\s+/u.exec(part);
    if (prefix) {
      const verb = prefix[1];
      operation = /^(?:remove|delete)$/.test(verb) ? 'remove' : /^(?:make|change|set)/.test(verb) ? 'set' : 'add';
      part = part.slice(prefix[0].length);
    }
    if (/\s+हटाओ$/u.test(part)) {
      operation = 'remove';
      part = part.replace(/\s+हटाओ$/u, '');
    }
    part = part.replace(/^the\s+/u, '');
    const words = part.split(' ');
    const leading = numbers.get(words[0]) ?? (/^\d+$/.test(words[0]) ? Number(words[0]) : undefined);
    if (leading !== undefined) words.shift();
    const name = words.join(' ');
    const item = catalog.find(product => product.aliases.includes(name));
    if (!item || (leading !== undefined && (leading < 1 || leading > 20))) return { type: 'unknown' };
    changes.push({ id: item.id, operation, quantity: leading ?? (operation === 'remove' ? null : 1) });
  }
  return { type: 'change', changes };
}

export function applyChanges(cart, changes) {
  const next = new Map(cart);
  for (const { id, operation, quantity } of changes) {
    const previous = next.get(id) ?? 0;
    let count = 0;
    if (operation === 'add') count = previous + quantity;
    if (operation === 'set') count = quantity;
    if (operation === 'remove' && quantity !== null) count = Math.max(0, previous - quantity);
    if (count > 20) return null;
    if (count) next.set(id, count);
    else next.delete(id);
  }
  return next;
}
