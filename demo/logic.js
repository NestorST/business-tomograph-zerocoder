/* БизнесТомограф: transparent intake, no network or AI calls. */
(function (global) {
  'use strict';
  const QUESTIONS = [
    ['Задача', 'Какую конкретную проблему решает идея и кто сталкивается с ней?'],
    ['Аналоги', 'Какие платные и бесплатные альтернативы уже существуют?'],
    ['Спрос', 'Какие проверяемые признаки готовности платить можно получить?'],
    ['Данные и право', 'Какие данные нужны и разрешено ли их использовать?'],
    ['Реализуемость', 'Какую минимальную полезную версию реально создать?'],
    ['Экономика и сбыт', 'Какие полные расходы и как найти первых покупателей?'],
    ['Риски', 'При каких условиях разумнее отказаться от идеи?'],
    ['Решение', 'Какой следующий недорогой эксперимент позволит принять решение?']
  ];

  const RUSSIAN_TO_LATIN = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh',
    з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
    п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts',
    ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya'
  };
  const crypto = typeof module !== 'undefined' && module.exports
    ? require('node:crypto').webcrypto
    : global.crypto;

  function clean(v) { return typeof v === 'string' ? v.trim() : ''; }

  function slugify(value) {
    const raw = clean(value).toLowerCase().normalize('NFC')
      .replace(/[а-яё]/g, letter => RUSSIAN_TO_LATIN[letter])
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const slug = raw.replace(/[^a-z0-9]+/g, '-').replace(/^-/, '').slice(0, 42).replace(/-$/, '');
    return slug || 'new-idea';
  }

  function randomSuffix() {
    // getRandomValues is available when the demo is opened from a local file.
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function localDate() {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map(part => String(part).padStart(2, '0')).join('-');
  }

  function prepareCard(form, date) {
    const description = typeof form.description === 'string' ? form.description : '';
    if (description.trim().length < 10) throw new Error('Добавь описание идеи минимум из 10 символов.');
    const title = clean(form.title) || 'Новая бизнес-идея';
    const d = clean(date) || localDate();
    const parsedDate = new Date(`${d}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== d) {
      throw new Error('Некорректная дата.');
    }
    const fields = [
      ['Описание идеи', description],
      ['Проблема', clean(form.problem)],
      ['Аудитория', clean(form.audience)],
      ['Решение', clean(form.solution)],
      ['Монетизация', clean(form.monetization)],
      ['Бюджет и ограничения', clean(form.constraints)]
    ];
    const userProvided = fields.filter(([,v]) => Boolean(v)).map(([k,v]) => `${k}: ${v}`);
    return {
      id: `${d}-${slugify(title)}-${randomSuffix()}`,
      title,
      description,
      date_created: d,
      type: 'preliminary_idea_card',
      status: 'not_researched',
      source: 'user_input',
      problem: clean(form.problem) || null,
      target_audience: clean(form.audience) || null,
      proposed_solution: clean(form.solution) || null,
      possible_monetization: clean(form.monetization) || null,
      constraints: clean(form.constraints) || null,
      user_provided: userProvided,
      assumptions: [],
      open_questions: QUESTIONS.map(([,q]) => q),
      next_step: 'Выбрать один критический вопрос и провести небольшой проверочный эксперимент с реальными источниками или потенциальными пользователями.'
    };
  }
  function literalBlock(value) {
    const backtickRuns = value.match(/`+/g) || [];
    const fenceLength = backtickRuns.reduce((length, run) => Math.max(length, run.length + 1), 3);
    const fence = '`'.repeat(fenceLength);
    return [fence, value, fence, ''];
  }

  function toMarkdown(card) {
    const lines = [
      '# Предварительная карточка идеи',
      '',
      `**Дата:** ${card.date_created}`,
      '**Статус:** не исследовано — внешние источники не проверялись',
      '',
      '## Название', ...literalBlock(card.title),
      '## Сведения пользователя (не проверены)',
      ...card.user_provided.flatMap(entry => literalBlock(entry)),
      '## Предположения', '- [НЕТ] Программа не выдвигала самостоятельных гипотез', '',
      '## Неизвестные вопросы', ...card.open_questions.map(s => `- [НЕ ПРОВЕРЕНО] ${s}`), '',
      '## Следующий шаг', `[ОЦЕНКА / ПРЕДЛОЖЕНИЕ] ${card.next_step}`, ''
    ];
    return lines.join('\n');
  }
  const api = { QUESTIONS, prepareCard, toMarkdown };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.BusinessTomographDemo = api;
}(typeof window !== 'undefined' ? window : globalThis));
