// Estado
const state = {
  accounts: [],
  extractions: [],
  emails: [],
  currentPage: 1,
  totalPages: 1,
  pageSize: 10,
  sortColumn: 'date',
  sortDirection: 'DESC',
  filters: {},
  extractionInterval: null,
  transformedData: [],
};

const API_URL = '/api';

// ==================== UTILIDADES ====================

function showNotification(message, type = 'info'){
  const container = document.getElementById('notifications');
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;
  container.appendChild(notification);
  setTimeout(() => notification.remove(), 4000);
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('es-ES', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
}

async function fetchAPI(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || 'Error');
  return data;
}

function downloadFile(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.URL.revokeObjectURL(url);
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showNotification('Copiado al portapapeles', 'success');
  } catch {
    // Fallback
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    showNotification('Copiado al portapapeles', 'success');
  }
}

// ==================== TABS ====================

function initTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(tabId).classList.add('active');
      
      if (tabId === 'emails') loadEmails();
      if (tabId === 'extractions') { updateExtractionCheckboxes(); loadExtractions(); }
      if (tabId === 'transform') updateTransformSelects();
      if (tabId === 'userQuery') updateTransformSelects();
    });
  });
}

// ==================== CUENTAS ====================

async function loadAccounts() {
  try {
    const response = await fetchAPI('/accounts');
    state.accounts = response.data || [];
    renderAccountsList();
    updateExtractionCheckboxes();
  } catch (error) {
    showNotification('Error: ' + error.message, 'error');
  }
}

function renderAccountsList() {
  const container = document.getElementById('accountsList');
  if (!state.accounts.length) {
    container.innerHTML = '<p class="empty-message">No hay cuentas</p>';
    return;
  }
  container.innerHTML = state.accounts.map(a => `
    <div class="account-item">
      <div class="account-info">
        <span class="account-email">${a.email}</span>
        <span class="account-host">${a.host}:${a.port}</span>
      </div>
      <button class="btn btn-delete" onclick="deleteAccount(${a.id})">Eliminar</button>
    </div>
  `).join('');
}

async function addAccount(event) {
  event.preventDefault();
  const form = event.target;
  const formData = new FormData(form);
  
  try {
    await fetchAPI('/accounts', {
      method: 'POST',
      body: JSON.stringify({
        email: formData.get('email'),
        host: formData.get('host'),
        port: parseInt(formData.get('port')),
        password: formData.get('password'),
        secure: form.querySelector('#secure').checked,
      }),
    });
    showNotification('Cuenta agregada', 'success');
    form.reset();
    form.querySelector('#secure').checked = true;
    form.querySelector('#port').value = '993';
    loadAccounts();
  } catch (error) {
    showNotification('Error: ' + error.message, 'error');
  }
}

async function deleteAccount(id) {
  if (!confirm('¿Eliminar cuenta?')) return;
  try {
    await fetchAPI(`/accounts/${id}`, { method: 'DELETE' });
    showNotification('Eliminada', 'success');
    loadAccounts();
  } catch (error) {
    showNotification('Error: ' + error.message, 'error');
  }
}

// ==================== EXTRACCIONES ====================

async function loadExtractions() {
  try {
    const response = await fetchAPI('/extractions');
    state.extractions = response.data || [];
    renderExtractionsList();
    updateFilterSelects();
    updateTransformSelects();
  } catch (error) {
    console.error('Error loading extractions:', error);
  }
}

function renderExtractionsList() {
  const container = document.getElementById('extractionsList');
  if (!state.extractions.length) {
    container.innerHTML = '<p class="empty-message">No hay extracciones</p>';
    return;
  }
  container.innerHTML = state.extractions.map(e => `
    <div class="account-item">
      <div class="account-info">
        <span class="account-email">${e.name}</span>
        <span class="account-host">${e.emailCount} correos | ${e.folderType === 'sent' ? '📤' : '📥'} | ${formatDate(e.createdAt)}</span>
      </div>
      <button class="btn btn-delete" onclick="deleteExtraction(${e.id})">Eliminar</button>
    </div>
  `).join('');
}

function updateExtractionCheckboxes() {
  const container = document.getElementById('accountsCheckboxes');
  if (!state.accounts.length) {
    container.innerHTML = '<p class="empty-message">No hay cuentas</p>';
    return;
  }
  container.innerHTML = state.accounts.map(a => `
    <label><input type="checkbox" name="extractAccount" value="${a.id}"><span>${a.email}</span></label>
  `).join('');
  container.querySelectorAll('input').forEach(cb => cb.addEventListener('change', updateExtractButton));
}

function updateExtractButton() {
  const checked = document.querySelectorAll('input[name="extractAccount"]:checked').length;
  document.getElementById('extractBtn').disabled = checked === 0;
}

function updateFilterSelects() {
  const select = document.getElementById('filterExtraction');
  select.innerHTML = '<option value="">Todas</option>' + 
    state.extractions.map(e => `<option value="${e.id}">${e.name} (${e.emailCount})</option>`).join('');
}

function updateTransformSelects() {
  const select = document.getElementById('transformExtraction');
  select.innerHTML = '<option value="">Todas las extracciones</option>' + 
    state.extractions.map(e => `<option value="${e.id}">${e.name} (${e.emailCount})</option>`).join('');
  
  // También actualizar el select de consulta de usuario
  const userSelect = document.getElementById('userQueryExtraction');
  if (userSelect) {
    userSelect.innerHTML = '<option value="">Todas las extracciones</option>' + 
      state.extractions.map(e => `<option value="${e.id}">${e.name} (${e.emailCount})</option>`).join('');
  }
}

async function startExtraction() {
  const checkboxes = document.querySelectorAll('input[name="extractAccount"]:checked');
  const accountIds = Array.from(checkboxes).map(cb => parseInt(cb.value));
  const folderType = document.querySelector('input[name="folderType"]:checked').value;
  const startDate = document.getElementById('startDate').value;
  const endDate = document.getElementById('endDate').value;
  const name = document.getElementById('extractionName').value || `Extracción ${new Date().toLocaleDateString()}`;
  
  if (!startDate || !endDate) {
    showNotification('Seleccione fechas', 'error');
    return;
  }
  
  try {
    await fetchAPI('/extract', {
      method: 'POST',
      body: JSON.stringify({ accountIds, startDate, endDate, folderType, name }),
    });
    
    showNotification('Extracción iniciada', 'info');
    document.getElementById('extractionProgress').classList.remove('hidden');
    document.getElementById('extractBtn').disabled = true;
    state.extractionInterval = setInterval(checkExtractionStatus, 1000);
  } catch (error) {
    showNotification('Error: ' + error.message, 'error');
  }
}

async function checkExtractionStatus() {
  try {
    const response = await fetchAPI('/extract/status');
    const status = response.data;
    
    document.getElementById('currentAccount').textContent = status.currentAccount || '-';
    document.getElementById('progressText').textContent = `${status.currentAccountIndex}/${status.totalAccounts}`;
    document.getElementById('extractedCount').textContent = status.extractedEmails;
    
    const progress = status.totalAccounts > 0 ? (status.currentAccountIndex / status.totalAccounts) * 100 : 0;
    document.getElementById('progressFill').style.width = `${progress}%`;
    
    if (status.errors?.length) {
      document.getElementById('extractionErrors').classList.remove('hidden');
      document.getElementById('extractionErrors').innerHTML = '<strong>Errores:</strong><br>' + status.errors.join('<br>');
    }
    
    if (!status.isRunning) {
      clearInterval(state.extractionInterval);
      document.getElementById('extractBtn').disabled = false;
      showNotification(`Completado: ${status.extractedEmails} correos`, 'success');
      loadExtractions();
    }
  } catch (error) {
    console.error('Error:', error);
  }
}

async function deleteExtraction(id) {
  if (!confirm('¿Eliminar extracción y sus correos?')) return;
  try {
    await fetchAPI(`/extractions/${id}`, { method: 'DELETE' });
    showNotification('Eliminada', 'success');
    loadExtractions();
  } catch (error) {
    showNotification('Error: ' + error.message, 'error');
  }
}

// ==================== CORREOS ====================

async function loadEmails() {
  try {
    const params = new URLSearchParams({
      page: state.currentPage,
      limit: state.pageSize,
      sortBy: state.sortColumn,
      sortDir: state.sortDirection,
    });
    
    if (state.filters.extractionId) params.append('extractionId', state.filters.extractionId);
    if (state.filters.q) params.append('q', state.filters.q);
    if (state.filters.folder) params.append('folder', state.filters.folder);
    
    const response = await fetchAPI(`/emails?${params}`);
    
    state.emails = response.data || [];
    state.totalPages = response.pagination?.totalPages || 1;
    state.currentPage = response.pagination?.currentPage || 1;
    
    renderEmailsTable();
    document.getElementById('emailsCount').textContent = `${response.pagination?.totalCount || 0} correos`;
    document.getElementById('pageInfo').textContent = `${state.currentPage}/${state.totalPages}`;
    document.getElementById('prevPage').disabled = state.currentPage <= 1;
    document.getElementById('nextPage').disabled = state.currentPage >= state.totalPages;
  } catch (error) {
    showNotification('Error: ' + error.message, 'error');
  }
}

function renderEmailsTable() {
  const tbody = document.getElementById('emailsBody');
  if (!state.emails.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-message">No hay correos</td></tr>';
    return;
  }
  tbody.innerHTML = state.emails.map(e => `
    <tr onclick="showEmailDetail(${e.id})">
      <td>${formatDate(e.date)}</td>
      <td title="${e.from}">${e.from}</td>
      <td title="${e.subject || ''}">${e.subject || '(Sin asunto)'}</td>
      <td class="hide-mobile">${e.folder === 'inbox' ? '📥' : '📤'}</td>
    </tr>
  `).join('');
}

async function showEmailDetail(id) {
  try {
    const response = await fetchAPI(`/emails/${id}`);
    const email = response.data;
    
    document.getElementById('modalSubject').textContent = email.subject || '(Sin asunto)';
    document.getElementById('modalFrom').textContent = email.from;
    document.getElementById('modalTo').textContent = Array.isArray(email.to) ? email.to.join(', ') : email.to;
    document.getElementById('modalDate').textContent = formatDate(email.date);
    document.getElementById('modalFolder').textContent = email.folder === 'inbox' ? 'Recibidos' : 'Enviados';
    document.getElementById('modalBody').textContent = email.body || '';
    document.getElementById('emailModal').classList.remove('hidden');
  } catch (error) {
    showNotification('Error: ' + error.message, 'error');
  }
}

function closeModal() {
  document.getElementById('emailModal').classList.add('hidden');
}

function applyFilters() {
  state.filters = {
    extractionId: document.getElementById('filterExtraction').value,
    q: document.getElementById('searchQuery').value,
    folder: document.getElementById('filterFolder').value,
  };
  state.currentPage = 1;
  loadEmails();
}

function clearFilters() {
  document.getElementById('filterExtraction').value = '';
  document.getElementById('searchQuery').value = '';
  document.getElementById('filterFolder').value = '';
  state.filters = {};
  state.currentPage = 1;
  loadEmails();
}

// ==================== TRANSFORMACIÓN ====================

function initTransform() {
  document.getElementById('transformType').addEventListener('change', (e) => {
    document.getElementById('customPatternGroup').classList.toggle('hidden', e.target.value !== 'custom');
  });
  
  // Inicializar filtros de contenido
  document.getElementById('addFilterBtn').addEventListener('click', addFilterRow);
  document.getElementById('filtersList').addEventListener('click', (e) => {
    if (e.target.classList.contains('remove-filter')) {
      removeFilterRow(e.target, 'filtersList', 'filter-input');
    }
  });
  
  // Inicializar filtros de asunto
  document.getElementById('addSubjectFilterBtn').addEventListener('click', addSubjectFilterRow);
  document.getElementById('subjectFiltersList').addEventListener('click', (e) => {
    if (e.target.classList.contains('remove-subject-filter')) {
      removeFilterRow(e.target, 'subjectFiltersList', 'subject-filter-input');
    }
  });
}

function addFilterRow() {
  const container = document.getElementById('filtersList');
  const row = document.createElement('div');
  row.className = 'filter-row';
  row.innerHTML = `
    <input type="text" class="filter-input" placeholder="Ej: CONFIRMADO">
    <button type="button" class="btn btn-small btn-delete remove-filter" title="Eliminar">×</button>
  `;
  container.appendChild(row);
}

function addSubjectFilterRow() {
  const container = document.getElementById('subjectFiltersList');
  const row = document.createElement('div');
  row.className = 'filter-row';
  row.innerHTML = `
    <input type="text" class="subject-filter-input" placeholder="Ej: VENDIDOS">
    <button type="button" class="btn btn-small btn-delete remove-subject-filter" title="Eliminar">×</button>
  `;
  container.appendChild(row);
}

function removeFilterRow(btn, containerId, inputClass) {
  const container = document.getElementById(containerId);
  const rows = container.querySelectorAll('.filter-row');
  if (rows.length > 1) {
    btn.closest('.filter-row').remove();
  } else {
    rows[0].querySelector(`.${inputClass}`).value = '';
  }
}

function getContentFilters() {
  const inputs = document.querySelectorAll('#filtersList .filter-input');
  return Array.from(inputs)
    .map(input => input.value.trim())
    .filter(text => text.length > 0);
}

function getSubjectFilters() {
  const inputs = document.querySelectorAll('#subjectFiltersList .subject-filter-input');
  return Array.from(inputs)
    .map(input => input.value.trim())
    .filter(text => text.length > 0);
}

// Función para verificar si un texto contiene un filtro (case-insensitive)
function textContainsFilter(text, filter) {
  if (!text || !filter) return false;
  return text.toLowerCase().includes(filter.toLowerCase());
}

async function transformData() {
  try {
    const extractionId = document.getElementById('transformExtraction').value;
    const transformType = document.getElementById('transformType').value;
    const customPattern = document.getElementById('customPattern').value;
    const subjectFilters = getSubjectFilters();
    const contentFilters = getContentFilters();
    const filterMode = document.getElementById('filterMode').value;
    const showOnlyUnique = document.getElementById('showOnlyUnique').checked;
    
    console.log('=== TRANSFORMACIÓN INICIADA ===');
    console.log('Filtros de asunto:', subjectFilters);
    console.log('Filtros de contenido:', contentFilters);
    console.log('Modo de filtro:', filterMode);
    
    // Obtener correos
    const params = new URLSearchParams({ limit: 10000 });
    if (extractionId) params.append('extractionId', extractionId);
    
    const response = await fetchAPI(`/emails?${params}`);
    let emails = response.data || [];
    
    console.log('Total correos obtenidos:', emails.length);
    
    // PASO 1: Filtrar por ASUNTO (si hay filtros de asunto)
    if (subjectFilters.length > 0) {
      const beforeCount = emails.length;
      emails = emails.filter(email => {
        const subject = email.subject || '';
        // OR: el asunto debe contener AL MENOS UNO de los filtros
        const matches = subjectFilters.some(filter => textContainsFilter(subject, filter));
        if (matches) {
          console.log(`✓ Asunto coincide: "${subject}" con filtros [${subjectFilters.join(', ')}]`);
        }
        return matches;
      });
      console.log(`Filtro de asunto: ${beforeCount} -> ${emails.length} correos`);
    }
    
    // PASO 2: Filtrar por CONTENIDO (si hay filtros de contenido)
    if (contentFilters.length > 0) {
      const beforeCount = emails.length;
      emails = emails.filter(email => {
        const body = email.body || '';
        
        if (filterMode === 'and') {
          // AND: el contenido debe contener TODOS los filtros
          return contentFilters.every(filter => textContainsFilter(body, filter));
        } else {
          // OR: el contenido debe contener AL MENOS UNO de los filtros
          return contentFilters.some(filter => textContainsFilter(body, filter));
        }
      });
      console.log(`Filtro de contenido (${filterMode}): ${beforeCount} -> ${emails.length} correos`);
    }
    
    console.log('Correos después de filtros:', emails.length);
    
    if (!emails.length) {
      showNotification('No hay correos que coincidan con los filtros', 'info');
      document.getElementById('transformResult').classList.add('hidden');
      return;
    }
    
    // PASO 3: Extraer valores según el tipo
    const allValues = [];
    
    for (const email of emails) {
      const text = `${email.subject || ''} ${email.body || ''}`;
      let matches = [];
      
      switch (transformType) {
        case 'tickets-rifas':
          // Buscar patrón "Tickets: 0001, 0002, 0003" o similar
          const ticketRegex = /tickets?[:\s]+([0-9,\s]+)/gi;
          let ticketMatch;
          while ((ticketMatch = ticketRegex.exec(text)) !== null) {
            const nums = ticketMatch[1].match(/\d{4}/g) || [];
            matches.push(...nums);
          }
          // También buscar números de 4 dígitos que empiecen con 0
          const looseTickets = text.match(/\b0\d{3}\b/g) || [];
          matches.push(...looseTickets);
          // Eliminar duplicados dentro del mismo correo
          matches = [...new Set(matches)];
          break;
          
        case 'all-numbers':
          matches = text.match(/\b\d+\b/g) || [];
          break;
          
        case '4-digit':
          matches = text.match(/\b\d{4}\b/g) || [];
          break;
          
        case 'emails':
          matches = text.match(/[\w.-]+@[\w.-]+\.\w+/g) || [];
          break;
          
        case 'phones':
          matches = text.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/g) || [];
          break;
          
        case 'custom':
          if (customPattern) {
            try {
              const regex = new RegExp(customPattern, 'gi');
              let match;
              while ((match = regex.exec(text)) !== null) {
                matches.push(match[1] || match[0]);
              }
            } catch (e) {
              showNotification('Patrón regex inválido', 'error');
              return;
            }
          }
          break;
      }
      
      // Agregar cada valor encontrado
      for (const value of matches) {
        const trimmedValue = value.trim();
        if (trimmedValue) {
          allValues.push({
            value: trimmedValue,
            emailSubject: email.subject,
            emailDate: email.date,
            emailId: email.id,
          });
        }
      }
    }
    
    console.log('Total valores extraídos:', allValues.length);
    
    state.transformedData = allValues;
    
    // Calcular únicos
    const uniqueSet = new Set(allValues.map(v => v.value));
    const uniqueValues = [...uniqueSet].sort();
    
    console.log('Valores únicos:', uniqueValues.length);
    
    // Mostrar estadísticas
    document.getElementById('totalExtracted').textContent = allValues.length;
    document.getElementById('uniqueValues').textContent = uniqueValues.length;
    document.getElementById('emailsProcessed').textContent = emails.length;
    
    // Textarea con valores
    if (showOnlyUnique) {
      document.getElementById('extractedValues').value = uniqueValues.join(', ');
    } else {
      document.getElementById('extractedValues').value = allValues.map(v => v.value).join(', ');
    }
    
    // Tabla de resultados
    const displayData = showOnlyUnique 
      ? uniqueValues.map(v => {
          const item = allValues.find(a => a.value === v);
          return { value: v, emailSubject: item?.emailSubject || '', emailDate: item?.emailDate };
        })
      : allValues;
    
    document.getElementById('transformBody').innerHTML = displayData.slice(0, 200).map(item => `
      <tr>
        <td><strong>${item.value}</strong></td>
        <td title="${item.emailSubject || ''}">${(item.emailSubject || '').substring(0, 40)}${item.emailSubject?.length > 40 ? '...' : ''}</td>
        <td>${item.emailDate ? formatDate(item.emailDate) : '-'}</td>
      </tr>
    `).join('');
    
    document.getElementById('transformResult').classList.remove('hidden');
    
    const filterInfo = [];
    if (subjectFilters.length > 0) filterInfo.push(`asunto: ${subjectFilters.join(', ')}`);
    if (contentFilters.length > 0) filterInfo.push(`contenido: ${contentFilters.join(', ')}`);
    
    showNotification(
      `${uniqueValues.length} valores únicos de ${emails.length} correos` + 
      (filterInfo.length > 0 ? ` (filtros: ${filterInfo.join('; ')})` : ''),
      'success'
    );
    
  } catch (error) {
    console.error('Error en transformación:', error);
    showNotification('Error: ' + error.message, 'error');
  }
}

function copyAllValues() {
  const values = document.getElementById('extractedValues').value;
  copyToClipboard(values);
}

function copyAsList() {
  const uniqueSet = new Set(state.transformedData.map(v => v.value));
  const list = [...uniqueSet].sort().join('\n');
  copyToClipboard(list);
}

function exportCsv() {
  if (!state.transformedData.length) {
    showNotification('No hay datos', 'error');
    return;
  }
  const uniqueSet = new Set(state.transformedData.map(v => v.value));
  const csv = 'Valor\n' + [...uniqueSet].sort().join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  downloadFile(blob, `datos_${new Date().toISOString().split('T')[0]}.csv`);
}

function exportJson() {
  if (!state.transformedData.length) {
    showNotification('No hay datos', 'error');
    return;
  }
  const uniqueSet = new Set(state.transformedData.map(v => v.value));
  const json = JSON.stringify([...uniqueSet].sort(), null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  downloadFile(blob, `datos_${new Date().toISOString().split('T')[0]}.json`);
}

// ==================== EXPORTACIÓN ====================

async function exportToPDF() {
  try {
    showNotification('Generando PDF...', 'info');
    const params = new URLSearchParams();
    if (state.filters.extractionId) params.append('extractionId', state.filters.extractionId);
    if (state.filters.q) params.append('q', state.filters.q);
    
    const response = await fetch(`${API_URL}/export/pdf?${params}`, { method: 'POST' });
    if (!response.ok) throw new Error('Error');
    
    const blob = await response.blob();
    downloadFile(blob, `correos_${new Date().toISOString().split('T')[0]}.pdf`);
    showNotification('PDF descargado', 'success');
  } catch (error) {
    showNotification('Error: ' + error.message, 'error');
  }
}

async function exportToWord() {
  try {
    showNotification('Generando Word...', 'info');
    const params = new URLSearchParams();
    if (state.filters.extractionId) params.append('extractionId', state.filters.extractionId);
    if (state.filters.q) params.append('q', state.filters.q);
    
    const response = await fetch(`${API_URL}/export/word?${params}`, { method: 'POST' });
    if (!response.ok) throw new Error('Error');
    
    const blob = await response.blob();
    downloadFile(blob, `correos_${new Date().toISOString().split('T')[0]}.docx`);
    showNotification('Word descargado', 'success');
  } catch (error) {
    showNotification('Error: ' + error.message, 'error');
  }
}

// ==================== CONSULTA DE USUARIO ====================

// Estado para consulta de usuario
state.userQueryData = [];

function initUserQuery() {
  // Inicializar filtros de asunto para consulta de usuario
  document.getElementById('addUserSubjectFilterBtn').addEventListener('click', addUserSubjectFilterRow);
  document.getElementById('userSubjectFiltersList').addEventListener('click', (e) => {
    if (e.target.classList.contains('remove-user-subject-filter')) {
      removeFilterRow(e.target, 'userSubjectFiltersList', 'user-subject-filter-input');
    }
  });
}

function addUserSubjectFilterRow() {
  const container = document.getElementById('userSubjectFiltersList');
  const row = document.createElement('div');
  row.className = 'filter-row';
  row.innerHTML = `
    <input type="text" class="user-subject-filter-input" placeholder="Ej: VENDIDOS">
    <button type="button" class="btn btn-small btn-delete remove-user-subject-filter" title="Eliminar">×</button>
  `;
  container.appendChild(row);
}

function getUserSubjectFilters() {
  const inputs = document.querySelectorAll('#userSubjectFiltersList .user-subject-filter-input');
  return Array.from(inputs)
    .map(input => input.value.trim())
    .filter(text => text.length > 0);
}

function updateUserQuerySelects() {
  const select = document.getElementById('userQueryExtraction');
  if (select) {
    select.innerHTML = '<option value="">Todas las extracciones</option>' + 
      state.extractions.map(e => `<option value="${e.id}">${e.name} (${e.emailCount})</option>`).join('');
  }
}

// Función inteligente para extraer tickets (busca "Tickets" o "Números" o "Numeros")
function extractTicketsFromText(text) {
  const tickets = [];
  
  // Patrones para buscar tickets/números - ahora acepta números de 4 a 5 dígitos
  const patterns = [
    /tickets?[:\s]+([0-9,\s]+)/gi,
    /n[úu]meros?[:\s]+([0-9,\s]+)/gi,
    /🎫[:\s]*tickets?[:\s]*([0-9,\s]+)/gi,
    /🎫[:\s]*([0-9,\s]+)/gi,
  ];
  
  for (const pattern of patterns) {
    let match;
    pattern.lastIndex = 0; // Reset regex
    while ((match = pattern.exec(text)) !== null) {
      // Buscar números de 4 o 5 dígitos
      const nums = match[1].match(/\d{4,5}/g) || [];
      tickets.push(...nums);
    }
  }
  
  // También buscar números de 4 dígitos que empiecen con 0 (formato típico de rifas: 0001, 0123)
  const looseTickets4 = text.match(/\b0\d{3}\b/g) || [];
  tickets.push(...looseTickets4);
  
  // Buscar números de 5 dígitos (formato: 45702, 45346)
  const looseTickets5 = text.match(/\b\d{5}\b/g) || [];
  tickets.push(...looseTickets5);
  
  // Eliminar duplicados
  return [...new Set(tickets)];
}

// Función para normalizar texto (quitar acentos y convertir a minúsculas)
function normalizeText(text) {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, ''); // Quitar acentos
}

// Función para buscar nombre de forma flexible
function searchNameInText(text, searchName) {
  const normalizedText = normalizeText(text);
  const normalizedSearch = normalizeText(searchName);
  
  // Buscar el nombre completo
  if (normalizedText.includes(normalizedSearch)) {
    return true;
  }
  
  // Buscar cada palabra del nombre por separado (para nombres parciales)
  const searchWords = normalizedSearch.split(/\s+/).filter(w => w.length > 2);
  if (searchWords.length > 0) {
    // Si al menos 2 palabras coinciden, es un match
    const matchCount = searchWords.filter(word => normalizedText.includes(word)).length;
    return matchCount >= Math.min(2, searchWords.length);
  }
  
  return false;
}

async function searchUserTickets() {
  try {
    const extractionId = document.getElementById('userQueryExtraction').value;
    const folderFilter = document.getElementById('userQueryFolder').value;
    const searchType = document.getElementById('userSearchType').value;
    const searchValue = document.getElementById('userSearchValue').value.trim();
    const subjectFilters = getUserSubjectFilters();
    
    if (!searchValue) {
      showNotification('Ingrese un valor para buscar', 'error');
      return;
    }
    
    console.log('=== BÚSQUEDA DE USUARIO ===');
    console.log('Tipo:', searchType);
    console.log('Valor:', searchValue);
    console.log('Carpeta:', folderFilter || 'Todas');
    console.log('Filtros de asunto:', subjectFilters);
    
    // Obtener correos
    const params = new URLSearchParams({ limit: 10000 });
    if (extractionId) params.append('extractionId', extractionId);
    if (folderFilter) params.append('folder', folderFilter);
    
    const response = await fetchAPI(`/emails?${params}`);
    let emails = response.data || [];
    
    console.log('Total correos:', emails.length);
    
    // Filtrar por asunto si se especifica
    if (subjectFilters.length > 0) {
      emails = emails.filter(email => {
        const subject = email.subject || '';
        return subjectFilters.some(filter => textContainsFilter(subject, filter));
      });
      console.log('Después de filtro de asunto:', emails.length);
    }
    
    // Buscar correos que contengan el valor buscado
    const matchingEmails = emails.filter(email => {
      const text = `${email.subject || ''} ${email.body || ''}`;
      // Obtener destinatarios (campo "to")
      const toField = Array.isArray(email.to) ? email.to.join(', ') : (email.to || '');
      
      switch (searchType) {
        case 'name':
          // Buscar nombre de forma flexible (sin importar acentos, mayúsculas)
          // Busca en patrones como "Hola [nombre]" o "Nombre: [nombre]"
          return searchNameInText(text, searchValue);
          
        case 'email':
          // Buscar en el campo "Para" (destinatario) - case-insensitive
          return toField.toLowerCase().includes(searchValue.toLowerCase());
          
        case 'any':
        default:
          // Buscar cualquier coincidencia (nombre en contenido o email en destinatario)
          return searchNameInText(text, searchValue) || 
                 toField.toLowerCase().includes(searchValue.toLowerCase());
      }
    });
    
    console.log('Correos que coinciden:', matchingEmails.length);
    
    if (!matchingEmails.length) {
      showNotification(`No se encontraron correos para "${searchValue}"`, 'info');
      document.getElementById('userQueryResult').classList.add('hidden');
      return;
    }
    
    // Extraer tickets de cada correo
    const allTickets = [];
    const emailResults = [];
    
    for (const email of matchingEmails) {
      const text = `${email.subject || ''} ${email.body || ''}`;
      const tickets = extractTicketsFromText(text);
      
      console.log(`Correo: "${email.subject}" - Tickets encontrados:`, tickets);
      
      emailResults.push({
        tickets: tickets,
        subject: email.subject,
        date: email.date,
        emailId: email.id,
        folder: email.folder,
      });
      
      for (const ticket of tickets) {
        allTickets.push({
          value: ticket,
          emailSubject: email.subject,
          emailDate: email.date,
        });
      }
    }
    
    state.userQueryData = allTickets;
    
    // Calcular únicos
    const uniqueTickets = [...new Set(allTickets.map(t => t.value))].sort();
    
    console.log('Total tickets:', allTickets.length);
    console.log('Tickets únicos:', uniqueTickets.length);
    
    // Mostrar resultados
    document.getElementById('userFoundName').textContent = searchValue;
    document.getElementById('userTotalTickets').textContent = allTickets.length;
    document.getElementById('userUniqueTickets').textContent = uniqueTickets.length;
    document.getElementById('userEmailsFound').textContent = matchingEmails.length;
    
    // Textarea con tickets
    document.getElementById('userTicketsValues').value = uniqueTickets.join(', ');
    
    // Tabla de resultados (agrupar por correo) - clickeable para ver detalle
    document.getElementById('userQueryBody').innerHTML = emailResults.length > 0 
      ? emailResults.map(item => `
        <tr onclick="showEmailDetail(${item.emailId})" style="cursor: pointer;" title="Clic para ver correo completo">
          <td><strong>${item.tickets.length > 0 ? item.tickets.join(', ') : '(sin tickets)'}</strong></td>
          <td title="${item.subject || ''}">${(item.subject || '').substring(0, 40)}${item.subject?.length > 40 ? '...' : ''}</td>
          <td>${item.folder === 'sent' ? '📤' : '📥'}</td>
          <td>${formatDate(item.date)}</td>
        </tr>
      `).join('')
      : '<tr><td colspan="4" class="empty-message">No se encontraron correos</td></tr>';
    
    document.getElementById('userQueryResult').classList.remove('hidden');
    
    if (uniqueTickets.length > 0) {
      showNotification(`${uniqueTickets.length} tickets encontrados para "${searchValue}"`, 'success');
    } else {
      showNotification(`Se encontraron ${matchingEmails.length} correos pero sin tickets`, 'info');
    }
    
  } catch (error) {
    console.error('Error en búsqueda:', error);
    showNotification('Error: ' + error.message, 'error');
  }
}

function copyUserTicketsValues() {
  const values = document.getElementById('userTicketsValues').value;
  copyToClipboard(values);
}

function copyUserTicketsAsList() {
  const uniqueTickets = [...new Set(state.userQueryData.map(t => t.value))].sort();
  copyToClipboard(uniqueTickets.join('\n'));
}

// ==================== INICIALIZACIÓN ====================

document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initTransform();
  initUserQuery();
  
  // Event listeners
  document.getElementById('accountForm').addEventListener('submit', addAccount);
  document.getElementById('extractBtn').addEventListener('click', startExtraction);
  document.getElementById('applyFilters').addEventListener('click', applyFilters);
  document.getElementById('clearFilters').addEventListener('click', clearFilters);
  document.getElementById('exportPdf').addEventListener('click', exportToPDF);
  document.getElementById('exportWord').addEventListener('click', exportToWord);
  document.getElementById('transformBtn').addEventListener('click', transformData);
  document.getElementById('copyAllValues').addEventListener('click', copyAllValues);
  document.getElementById('copyAsList').addEventListener('click', copyAsList);
  document.getElementById('exportCsv').addEventListener('click', exportCsv);
  document.getElementById('exportJson').addEventListener('click', exportJson);
  
  // User Query listeners
  document.getElementById('userQueryBtn').addEventListener('click', searchUserTickets);
  document.getElementById('copyUserTickets').addEventListener('click', copyUserTicketsValues);
  document.getElementById('copyUserTicketsList').addEventListener('click', copyUserTicketsAsList);
  
  document.getElementById('prevPage').addEventListener('click', () => {
    if (state.currentPage > 1) { state.currentPage--; loadEmails(); }
  });
  document.getElementById('nextPage').addEventListener('click', () => {
    if (state.currentPage < state.totalPages) { state.currentPage++; loadEmails(); }
  });
  document.getElementById('pageSize').addEventListener('change', (e) => {
    state.pageSize = parseInt(e.target.value);
    state.currentPage = 1;
    loadEmails();
  });
  
  document.querySelector('.modal-close').addEventListener('click', closeModal);
  document.getElementById('emailModal').addEventListener('click', (e) => {
    if (e.target.id === 'emailModal') closeModal();
  });
  
  // Fechas por defecto
  const today = new Date();
  const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate());
  document.getElementById('startDate').value = lastMonth.toISOString().split('T')[0];
  document.getElementById('endDate').value = today.toISOString().split('T')[0];
  
  loadAccounts();
  loadExtractions();
});