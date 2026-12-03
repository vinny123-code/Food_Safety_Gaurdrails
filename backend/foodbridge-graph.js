'use strict';

// Small, curated graph for grounded FoodBridge help. This is intentionally
// separate from live Firestore records and contains no user or partner data.
const nodes = [
  { id: 'donor', title: 'Donor', keywords: ['donor', 'donate', 'donation', 'post', 'surplus', 'food'], fact: 'A donor posts a real surplus-food donation with its description, confirmed amount and unit, availability, expiry, pickup address, and handling/allergen notes. Pickup GPS is needed for map matching and road routes.' },
  { id: 'organization', title: 'Community organization', keywords: ['organization', 'ngo', 'recipient', 'charity', 'food request', 'receiving'], fact: 'A verified community organization can publish food requests and receive matched donations. Its delivery destination must have saved GPS coordinates before a road route can be calculated.' },
  { id: 'volunteer', title: 'Volunteer', keywords: ['volunteer', 'pickup', 'collect', 'delivery', 'handoff'], fact: 'A verified volunteer can accept an available matched pickup, collect the food, and update the task through pickup and delivery. The task page provides the task ID and live-map link.' },
  { id: 'administrator', title: 'Administrator', keywords: ['admin', 'administrator', 'approve', 'approval', 'verify', 'verification', 'partner'], fact: 'An administrator reviews partner accounts and approves only people or organizations the administrator has independently verified. Approval does not create a donation or delivery task.' },
  { id: 'matching', title: 'Donation matching', keywords: ['match', 'matching', 'nearby', 'request', 'available'], fact: 'FoodBridge can match available donations with verified organizations that have saved location coordinates and compatible needs. A match is not a confirmed delivery until a volunteer accepts the pickup.' },
  { id: 'task', title: 'Delivery task', keywords: ['task', 'task id', 'active', 'accepted', 'status', 'tracking'], fact: 'A delivery task is created when a volunteer accepts a matched donation. Live tracking and route loading require that real saved task, and task details are restricted to its assigned volunteer and receiving organization.' },
  { id: 'organization-location', title: 'Organization GPS', keywords: ['gps', 'location', 'coordinates', 'latitude', 'longitude', 'destination', 'entrance', 'address'], fact: 'A verified organization saves its destination pin from Food requests using a device physically at the receiving entrance. A written address alone is not enough to plot a reliable route.' },
  { id: 'route', title: 'Delivery route', keywords: ['route', 'map', 'directions', 'distance', 'eta', 'travel', 'navigation'], fact: 'A road route requires an active accepted or picked-up task, saved pickup and organization coordinates, a signed-in task participant, and the configured OpenRouteService. The app can show route geometry, distance, an estimated duration, and available turn steps. The estimate is not live traffic.' },
  { id: 'live-location', title: 'Volunteer location sharing', keywords: ['share', 'sharing', 'live location', 'camera', 'phone', 'gps'], fact: 'Volunteer GPS sharing is optional and starts only after the assigned volunteer chooses Share my location and grants browser permission. The live V marker is the latest shared device location, not proof of route progress or arrival.' },
  { id: 'food-safety', title: 'Food safety limits', keywords: ['safety', 'safe', 'spoiled', 'spoilage', 'freshness', 'expiry', 'expired', 'condition'], fact: 'Photo or AI suggestions cannot certify food safety, freshness, spoilage, or expiry. A person must inspect the food and enter accurate handling history, expiry, quantity, and allergen information.' },
  { id: 'food-vision', title: 'Food photo analysis', keywords: ['yolo', 'photo', 'image', 'detect', 'detection', 'food scan'], fact: 'The food photo assistant may identify supported visible food labels and show boxes/counts when local YOLO is available. Visible object counts are not weight or serving estimates, and AI results require human review.' },
  { id: 'graph-bot', title: 'Nano GraphRAG assistant', keywords: ['graph rag', 'graphrag', 'rag', 'bot', 'chatbot', 'assistant', 'knowledge graph'], fact: 'The Nano GraphRAG assistant retrieves relevant facts and relationships from this small curated FoodBridge help graph. It does not query live donations, accounts, organizations, locations, or delivery records; unsupported questions should be answered with an explicit limitation.' },
];

const edges = [
  ['donor', 'posts', 'matching'],
  ['matching', 'selects a verified recipient for', 'organization'],
  ['organization', 'publishes needs for', 'matching'],
  ['volunteer', 'accepts a matched', 'task'],
  ['task', 'connects pickup and receiving', 'organization'],
  ['task', 'uses', 'route'],
  ['task', 'may show', 'live-location'],
  ['organization', 'saves', 'organization-location'],
  ['organization-location', 'is paired with donor pickup GPS for', 'route'],
  ['administrator', 'verifies', 'organization'],
  ['administrator', 'verifies', 'volunteer'],
  ['food-vision', 'requires human review and does not certify', 'food-safety'],
  ['graph-bot', 'retrieves explanations from the FoodBridge help graph', 'task'],
];

const stopWords = new Set('a an and are as at be can do does for from how i in is it me my of on or our the this to we what when where who why with you your'.split(' '));
function words(value) {
  return String(value || '').toLowerCase().match(/[a-z0-9]+/g)?.filter(word => word.length > 1 && !stopWords.has(word)) || [];
}

function retrieveFoodBridgeGraph(query, limit = 4) {
  const queryWords = [...new Set(words(query))];
  if (!queryWords.length) return { facts: [], relationships: [], sources: [] };
  const ranked = nodes.map(node => {
    const titleWords = new Set(words(node.title));
    const keywordWords = new Set(node.keywords.flatMap(words));
    const factWords = new Set(words(node.fact));
    const score = queryWords.reduce((sum, word) => sum + (keywordWords.has(word) ? 3 : 0) + (titleWords.has(word) ? 2 : 0) + (factWords.has(word) ? 0.5 : 0), 0);
    return { node, score };
  }).filter(item => item.score >= 3).sort((a, b) => b.score - a.score).slice(0, limit);
  if (!ranked.length) return { facts: [], relationships: [], sources: [] };

  const seeds = new Set(ranked.map(item => item.node.id));
  const selected = new Set(seeds);
  // Expand one hop from the ranked nodes only; avoid walking the whole graph.
  for (const [from, , to] of edges) {
    if (seeds.has(from)) selected.add(to);
    if (seeds.has(to)) selected.add(from);
  }
  const sourceNodes = nodes.filter(node => selected.has(node.id));
  const relevantEdges = edges.filter(([from, , to]) => selected.has(from) && selected.has(to));
  return {
    facts: sourceNodes.map(node => node.fact),
    relationships: relevantEdges.map(([from, relation, to]) => `${nodes.find(node => node.id === from).title} ${relation} ${nodes.find(node => node.id === to).title}.`),
    sources: ranked.map(item => item.node.title),
  };
}

module.exports = { retrieveFoodBridgeGraph };
