/* BusinessTomograph: evidence dossier core, offline and dependency-free.
 * An attached URL is NEVER automatically treated as a verified fact.
 */
(function (global) {
  'use strict';
  const SCHEMA_VERSION = '1.0.0';
  const DIMENSIONS = Object.freeze([
    'problem', 'alternatives', 'demand', 'data_and_law',
    'feasibility', 'economics_and_distribution', 'risks', 'decision'
  ]);
  const TYPES = Object.freeze(['hypothesis', 'source_observation', 'user_statement', 'unknown']);

  function nonempty(value, label) {
    if (typeof value !== 'string' || !value.trim()) throw new Error(label + ': требуется непустая строка');
    return value;
  }
  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }
  function assertDossier(dossier) {
    if (!dossier || dossier.schema_version !== SCHEMA_VERSION || !Array.isArray(dossier.evidence) || !Array.isArray(dossier.findings)) {
      throw new Error('Некорректный формат исследовательского досье');
    }
  }
  function createDossier(card) {
    if (!card || card.type !== 'preliminary_idea_card' || card.status !== 'not_researched') {
      throw new Error('Требуется предварительная карточка без вымышленных результатов исследования');
    }
    nonempty(card.id, 'ID карточки');
    nonempty(card.title, 'Название');
    nonempty(card.description, 'Описание');
    if (!validDate(card.date_created)) throw new Error('Некорректная дата карточки');
    return {
      schema_version: SCHEMA_VERSION,
      type: 'evidence_dossier',
      source_idea_id: card.id,
      idea: {
        title: card.title,
        description: card.description,
        problem: card.problem || null,
        audience: card.target_audience || null,
        constraints: card.constraints || null
      },
      date_created: card.date_created,
      research_status: 'not_started',
      evidence: [],
      findings: [],
      dimensions: [...DIMENSIONS],
      decision: { status: 'insufficient_evidence', reason: 'Источники и выводы ещё не проверены' }
    };
  }
  function attachEvidence(dossier, entry) {
    assertDossier(dossier);
    if (!entry || typeof entry !== 'object') throw new Error('Не указаны сведения об источнике');
    const title = nonempty(entry.title, 'Название источника');
    const excerpt = nonempty(entry.excerpt, 'Цитата/наблюдение');
    const capturedAt = nonempty(entry.captured_at, 'Дата фиксации');
    if (!validDate(capturedAt)) throw new Error('Некорректная дата фиксации');
    let url;
    try { url = new URL(nonempty(entry.url, 'URL')); }
    catch (_) { throw new Error('Некорректная ссылка на источник'); }
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) {
      throw new Error('Источник должен иметь общедоступную HTTP(S)-ссылку без секретов');
    }
    const id = 'source-' + String(dossier.evidence.length + 1).padStart(3, '0');
    const evidence = { id, url: url.href, title, excerpt, captured_at: capturedAt, review_status: 'unverified' };
    return { ...dossier, evidence: [...dossier.evidence, evidence], research_status: 'collecting' };
  }
  function addFinding(dossier, finding) {
    assertDossier(dossier);
    if (!finding || typeof finding !== 'object') throw new Error('Не указан вывод');
    const text = nonempty(finding.text, 'Содержание');
    if (!DIMENSIONS.includes(finding.dimension)) throw new Error('Неизвестный раздел исследования');
    if (!TYPES.includes(finding.kind)) throw new Error('Неизвестный тип утверждения');
    const sourceIds = finding.source_ids === undefined ? [] : finding.source_ids;
    if (!Array.isArray(sourceIds) || sourceIds.some(x => typeof x !== 'string') || new Set(sourceIds).size !== sourceIds.length) {
      throw new Error('Некорректные ссылки на источники');
    }
    const known = new Set(dossier.evidence.map(x => x.id));
    if (sourceIds.some(x => !known.has(x))) throw new Error('Вывод ссылается на отсутствующий источник');
    if (finding.kind === 'source_observation' && sourceIds.length === 0) {
      throw new Error('Наблюдение по источнику требует ссылку на источник');
    }
    if (finding.kind !== 'source_observation' && sourceIds.length) {
      throw new Error('Ссылки на источники разрешены только для наблюдений по источникам');
    }
    const id = 'finding-' + String(dossier.findings.length + 1).padStart(3, '0');
    const record = { id, dimension: finding.dimension, text, kind: finding.kind, source_ids: [...sourceIds], review_status: 'unverified' };
    return { ...dossier, findings: [...dossier.findings, record], research_status: 'collecting' };
  }
  const api = { SCHEMA_VERSION, DIMENSIONS, createDossier, attachEvidence, addFinding };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.BusinessTomographDossier = api;
}(typeof window !== 'undefined' ? window : globalThis));
