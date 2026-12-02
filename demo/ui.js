'use strict';
(() => {
  const form = document.getElementById('idea-form');
  const empty = document.getElementById('empty-result');
  const active = document.getElementById('active-result');
  const qList = document.getElementById('questions');
  const api = window.BusinessTomographDemo;
  const description = form.elements.description;
  const dossierApi = window.BusinessTomographDossier;
  const dossierPanel = document.getElementById('dossier');
  const evidenceForm = document.getElementById('evidence-form');
  const findingForm = document.getElementById('finding-form');
  const evidenceList = document.getElementById('evidence-list');
  const dimensionsList = document.getElementById('dossier-dimensions');
  const sourceSelect = findingForm.elements.source_id;
  const sourceField = document.getElementById('finding-source-field');
  const sourceHint = document.getElementById('finding-source-hint');
  const evidenceError = document.getElementById('evidence-error');
  const findingError = document.getElementById('finding-error');
  const feedback = document.getElementById('dossier-feedback');
  const findingLists = new Map();
  let dossier = null;
  let lastCard = null;

  description.addEventListener('input', () => description.setCustomValidity(''));

  function saveFile(content, filename, mime) {
    const blob = new Blob([content], {type:mime});
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    try {
      link.click();
    } finally {
      link.remove();
      // Safari may read the Blob asynchronously after the click.
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    }
  }
  function textElement(tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
  }

  function sourceLink(source) {
    const link = textElement('a', source.title);
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }

  function updateSourceField() {
    const observation = findingForm.elements.kind.value === 'source_observation';
    sourceField.hidden = !observation;
    sourceSelect.disabled = !observation;
    sourceHint.hidden = dossier.evidence.length > 0;
  }

  function hasUnsubmittedDrafts() {
    const sourceFields = ['url', 'title', 'excerpt'];
    const sourceDraft = sourceFields.some(name => evidenceForm.elements[name].value.trim());
    const dateChanged = evidenceForm.elements.captured_at.value !== dossier.date_created;
    const findingDraft = Boolean(findingForm.elements.text.value.trim());
    const findingOptionsChanged = findingForm.elements.dimension.selectedIndex > 0 ||
      findingForm.elements.kind.value !== 'hypothesis' || Boolean(sourceSelect.value);
    return sourceDraft || dateChanged || findingDraft || findingOptionsChanged;
  }

  function startDossier() {
    evidenceForm.reset();
    findingForm.reset();
    evidenceList.replaceChildren();
    sourceSelect.replaceChildren(new Option('Выберите источник', ''));
    updateSourceField();
    evidenceForm.elements.captured_at.value = dossier.date_created;
    evidenceError.textContent = '';
    findingError.textContent = '';
    feedback.textContent = '';
    for (const list of findingLists.values()) list.replaceChildren();
    dossierPanel.hidden = false;
  }

  dossierApi.DIMENSIONS.forEach((dimension, index) => {
    const [title, question] = api.QUESTIONS[index];
    findingForm.elements.dimension.add(new Option(title, dimension));
    const section = document.createElement('li');
    const list = document.createElement('ul');
    list.className = 'records';
    findingLists.set(dimension, list);
    section.append(textElement('strong', title), textElement('p', question), list);
    dimensionsList.append(section);
  });

  findingForm.elements.kind.addEventListener('change', updateSourceField);
  evidenceForm.addEventListener('input', () => { evidenceError.textContent = ''; });
  findingForm.addEventListener('input', () => { findingError.textContent = ''; });

  evidenceForm.addEventListener('submit', event => {
    event.preventDefault();
    const entry = Object.fromEntries(new FormData(evidenceForm));
    try {
      dossier = dossierApi.attachEvidence(dossier, entry);
    } catch (error) {
      evidenceError.textContent = error.message;
      return;
    }

    const source = dossier.evidence.at(-1);
    const item = document.createElement('li');
    const excerpt = textElement('p', source.excerpt);
    excerpt.className = 'record-text';
    item.append(sourceLink(source), textElement('p', source.url), excerpt,
      textElement('p', `Дата фиксации: ${source.captured_at} · Не проверено`));
    evidenceList.append(item);
    sourceSelect.add(new Option(source.title, source.id));
    updateSourceField();
    evidenceForm.reset();
    evidenceForm.elements.captured_at.value = source.captured_at;
    feedback.textContent = `Добавлен источник №${dossier.evidence.length}. Не проверено.`;
    evidenceForm.elements.url.focus();
  });

  findingForm.addEventListener('submit', event => {
    event.preventDefault();
    const entry = Object.fromEntries(new FormData(findingForm));
    const source = dossier.evidence.find(item => item.id === entry.source_id);
    try {
      dossier = dossierApi.addFinding(dossier, {
        dimension: entry.dimension,
        kind: entry.kind,
        text: entry.text,
        source_ids: entry.source_id ? [entry.source_id] : []
      });
    } catch (error) {
      findingError.textContent = error.message;
      return;
    }

    const item = document.createElement('li');
    const label = entry.kind === 'hypothesis' ? 'Гипотеза' : 'Наблюдение по источнику';
    const assertion = textElement('p', entry.text);
    assertion.className = 'record-text';
    item.append(textElement('strong', `${label} · Не проверено`), assertion);
    if (source) item.append(sourceLink(source));
    findingLists.get(entry.dimension).append(item);
    findingForm.elements.text.value = '';
    feedback.textContent = `Добавлено утверждение №${dossier.findings.length}. Не проверено.`;
    findingForm.elements.text.focus();
  });

  document.getElementById('dossier-download').addEventListener('click', () => {
    if (dossier) {
      saveFile(JSON.stringify(dossier, null, 2) + '\n',
        lastCard.id + '-dossier.json', 'application/json;charset=utf-8');
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form).entries());
    let card;
    try { card = api.prepareCard(values); }
    catch (error) {
      description.setCustomValidity(error.message);
      description.reportValidity();
      return;
    }
    if (dossier && (dossier.evidence.length || dossier.findings.length || hasUnsubmittedDrafts()) &&
        !window.confirm('Новая карточка удалит текущее досье и незавершённый ввод. Продолжить?')) return;
    lastCard = card;
    dossier = dossierApi.createDossier(card);
    startDossier();
    empty.hidden = true;
    active.hidden = false;
    document.getElementById('idea-title').textContent = lastCard.title;
    document.getElementById('idea-description').textContent = lastCard.description;
    qList.replaceChildren();
    api.QUESTIONS.forEach(([title, question]) => {
      const li = document.createElement('li');
      const strong = document.createElement('strong'); strong.textContent = title;
      const p = document.createElement('p'); p.textContent = question;
      li.append(strong, p);
      qList.append(li);
    });
    document.getElementById('idea-title').focus();
  });
  document.getElementById('json-download').addEventListener('click', () => {
    if (lastCard) saveFile(JSON.stringify(lastCard,null,2)+'\n',lastCard.id+'.json','application/json;charset=utf-8');
  });
  document.getElementById('md-download').addEventListener('click', () => {
    if (lastCard) saveFile(api.toMarkdown(lastCard),lastCard.id+'.md','text/markdown;charset=utf-8');
  });
})();
