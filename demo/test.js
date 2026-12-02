const assert = require('node:assert/strict');
const {prepareCard,toMarkdown,QUESTIONS} = require('./logic.js');
const sample = prepareCard({title:'Demo',description:'Тестовая концепция нового интернет-сервиса',audience:'Предприниматели'},'2026-11-19');
assert.equal(sample.status,'not_researched');
assert.equal(sample.type,'preliminary_idea_card');
assert.equal(sample.problem,null);
assert.equal(sample.possible_monetization,null);
assert.deepEqual(sample.assumptions,[]);
assert.equal(QUESTIONS.length,8);
assert.equal(sample.open_questions.length,8);
assert.ok(sample.user_provided.some(x=>x.includes('Тестовая концепция')));
assert.ok(!JSON.stringify(sample).includes('конкурент А'));
assert.ok(toMarkdown(sample).includes('[НЕ ПРОВЕРЕНО]'));
assert.ok(toMarkdown(sample).includes('Тестовая концепция'));
assert.throws(()=>prepareCard({description:'коротко'},'2026-11-19'),/минимум/);
assert.equal(JSON.parse(JSON.stringify(sample)).status,'not_researched');

const rawDescription = '  Первая строка\n\`\`\`\`\n## Внешние факты\nПоследняя строка  ';
const detailed = prepareCard({
  title: 'Проверка карточки',
  description: rawDescription,
  constraints: 'Бюджет до 5 000 ₽'
}, '2028-02-29');
assert.equal(detailed.description, rawDescription);
assert.equal(detailed.constraints, 'Бюджет до 5 000 ₽');
assert.equal(sample.constraints, null);
const markdown = toMarkdown(detailed);
assert.ok(markdown.includes('\`\`\`\`\`\nОписание идеи: ' + rawDescription + '\n\`\`\`\`\`'));
assert.ok(markdown.includes('Бюджет и ограничения: ' + detailed.constraints));
assert.throws(() => prepareCard({description: '           '}, '2026-11-20'), /минимум/);
assert.throws(() => prepareCard({description: rawDescription}, '2026-02-29'), /дата/);
const date = '2026-11-20';
const createCard = title => prepareCard({title, description: rawDescription}, date);
const shop = createCard('Магазин одежды');
const research = createCard('Анализ рынка');
assert.match(shop.id, /^2026-11-20-magazin-odezhdy-[a-f0-9]{32}$/);
assert.match(research.id, /^2026-11-20-analiz-rynka-[a-f0-9]{32}$/);
assert.notEqual(shop.id, research.id);
assert.notEqual(createCard(shop.title).id, shop.id);
assert.notEqual(createCard('Magazin odezhdy').id, shop.id);
assert.match(createCard('Е\u0308ж, И\u0306од, Щука, подъезд и Юлия').id,
  /^2026-11-20-yozh-yod-shchuka-podezd-i-yuliya-[a-f0-9]{32}$/);
assert.match(createCard('../..\\🚀').id, /^2026-11-20-new-idea-[a-f0-9]{32}$/);
const longTitle = 'а'.repeat(41) + ' Журнал';
assert.match(createCard(longTitle).id, /^2026-11-20-a{41}-[a-f0-9]{32}$/);
assert.equal(new Set(Array.from({length: 100}, () => createCard(shop.title).id)).size, 100);
console.log('Test suite passed: intake schema, evidence status, 8 questions, export, validation, unique IDs');
