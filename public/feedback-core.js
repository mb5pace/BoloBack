export const languages = {
  'en-IN': { label: 'English (India)', locale: 'en-IN' },
  'hi-IN': { label: 'हिन्दी (भारत)', locale: 'hi-IN' },
  hinglish: { label: 'Hinglish', locale: 'hi-IN' },
};
export const merchants = {
  'orange-room': { name: 'The Orange Room Café', accent: '#E85D26', language: 'en-IN', invitation: 'How was your visit to The Orange Room?' },
  'jaipur-cart': { name: 'Jaipur Cart', accent: '#B7491D', language: 'hinglish', invitation: 'How was your Jaipur Cart shopping experience?' },
};

const rules = [
  ['Product quality', /\b(food|drink|latte|chai|coffee|croissant|sandwich|taste|meal|product|quality|damaged|broken)\b|खाना|चाय|स्वाद|गुणवत्ता|टूटा/iu, 'Review product quality checks.'],
  ['Delivery', /\b(deliver\w*|shipping|courier|parcel)\b|डिलीवरी|पार्सल/iu, 'Review the delivery handoff and tracking.'],
  ['Packaging', /\b(packag\w*|packing|wrapper|box|seal)\b|पैकेजिंग|डिब्बा|पैकिंग/iu, 'Inspect the packaging and seals.'],
  ['Service', /\b(staff|service|server|employee|support)\b|स्टाफ|सेवा|सहायता/iu, 'Review the reported interaction with the service team.'],
  ['Waiting time', /\b(wait\w*|queue|slow|delay\w*|minutes?|took|late|quick|fast)\b|इंतज़ार|इंतजार|देर|मिनट|कतार/iu, 'Check the timings for the reported interaction.'],
  ['Pricing', /\b(pric\w*|expensive|cheap|cost|charged|bill|refund)\b|कीमत|महंगा|महँगा|बिल/iu, 'Check the stated price or charge.'],
  ['Suggestions', /\b(suggest\w*|please add|could you|should offer|wish)\b|सुझाव|कृपया|चाहिए/iu, 'Review the customer’s suggestion.'],
];
const positive = /\b(good|great|excellent|love[ds]?|friendly|helpful|delicious|quick|fast|fresh|perfect|polite)\b|अच्छ[ाीे]|बढ़िया|ताज़ा|शानदार/iu;
const negative = /\b(bad|poor|rude|slow|late|delayed|broken|damaged|wrong|cold|expensive|unhelpful|leak\w*|terrible|missing|overcharg\w*)\b|खराब|टूटा|देर|ठंड[ाी]|महंग[ाी]|महँग[ाी]/iu;
const uncertain = /\b(not|never|wasn['’]t|isn['’]t|didn['’]t|no)\b|नहीं|मत/iu;

export function analyzeFeedback(summary, detail = '') {
  const text = [summary, detail].filter(Boolean).join('\n');
  const matched = rules.filter(([, pattern]) => pattern.test(text));
  const lines = [...new Set(text.split(/(?<=[.!?।])\s+|\n+|\s+(?:but|however|लेकिन|मगर)\s+/iu)
    .map(line => line.trim()).filter(Boolean))];
  const evidence = lines.filter(line => !uncertain.test(line));
  const hasPositive = evidence.some(line => positive.test(line));
  const issues = evidence.filter(line => negative.test(line));
  const sentiment = hasPositive && issues.length ? 'mixed' : hasPositive ? 'positive'
    : issues.length ? 'negative' : matched.length && !uncertain.test(text) ? 'neutral' : 'unknown';
  const suggestions = lines.filter(line => rules.at(-1)[1].test(line));
  const actions = matched.filter(([category, pattern]) => category === 'Suggestions' || issues.some(line => pattern.test(line)))
    .map(([, , action]) => action);
  return { positives: evidence.filter(line => positive.test(line)), evidence: lines, categories: matched.length ? matched.map(([label]) => label) : ['Other'], sentiment, issues, suggestions, actions };
}

export function followUp(summary, language = 'en-IN') {
  if (/\b\d+\s*(minutes?|hours?|days?)\b|[0-9०-९]+\s*(मिनट|घंटे|दिन)/iu.test(summary)) return null;
  if (language === 'en-IN' && rules[1][1].test(summary) && /late|delay/i.test(summary)) return 'Approximately how late was your delivery?';
  const choices = [
    [rules[4][1], 'About how long did you wait?', 'आपको लगभग कितनी देर इंतज़ार करना पड़ा?', 'लगभग कितना wait करना पड़ा?'],
    [rules[1][1], 'What happened during delivery?', 'डिलीवरी के दौरान क्या हुआ?', 'Delivery के दौरान क्या हुआ?'],
    [rules[2][1], 'What stood out about the packaging?', 'पैकेजिंग में आपने क्या देखा?', 'Packaging में क्या बात ध्यान में आई?'],
    [rules[0][1], 'What stood out about the food or drink or product?', 'खाने, पेय या उत्पाद में क्या बात ध्यान में आई?', 'Product या खाने-पीने में क्या बात ध्यान में आई?'],
    [rules[3][1], 'What did the staff do that shaped your experience?', 'स्टाफ ने क्या किया जिससे आपका अनुभव प्रभावित हुआ?', 'Staff ने क्या किया जिससे आपका experience बदला?'],
    [rules[5][1], 'Which price or charge are you referring to?', 'आप किस कीमत या शुल्क की बात कर रहे हैं?', 'आप किस price या charge की बात कर रहे हैं?'],
  ];
  const match = choices.find(([pattern]) => pattern.test(summary));
  if (!match) return null;
  return match[language === 'hi-IN' ? 2 : language === 'hinglish' ? 3 : 1];
}

export const invitations = {
  'post-purchase': 'How was checkout?',
  'post-delivery': 'How did your order arrive?',
  'in-store': 'How was your visit to the store?',
  'customer-support': 'How did your support conversation go?',
  'product-experience': 'How has the product worked for you?',
  general: 'How was your experience?',
};

// Keep identifiers opaque and metadata limited to non-personal classification tags.
export function transactionContext(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid context');
  const result = {};
  const ref = item => typeof item === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(item);
  for (const key of Object.keys(value)) {
    if (!['touchpoint', 'orderRef', 'locationRef', 'productRefs', 'metadata'].includes(key)) throw Error('Unknown context field');
  }
  if (value.touchpoint && !Object.hasOwn(invitations, value.touchpoint)) throw Error('Invalid touchpoint');
  result.touchpoint = value.touchpoint || 'general';
  for (const key of ['orderRef', 'locationRef']) {
    if (value[key] !== undefined) {
      if (!ref(value[key])) throw Error('Invalid reference');
      result[key] = value[key];
    }
  }
  if (value.productRefs !== undefined) {
    if (!Array.isArray(value.productRefs) || value.productRefs.length > 8 || !value.productRefs.every(ref)) throw Error('Invalid product references');
    result.productRefs = [...new Set(value.productRefs)];
  }
  if (value.metadata !== undefined) {
    if (!value.metadata || typeof value.metadata !== 'object' || Array.isArray(value.metadata)) throw Error('Invalid metadata');
    result.metadata = {};
    for (const key of Object.keys(value.metadata).sort()) {
      if (!['department','campaign','channel'].includes(key) || !ref(value.metadata[key])) throw Error('Invalid classification tag');
      result.metadata[key] = value.metadata[key];
    }
  }
  return result;
}
