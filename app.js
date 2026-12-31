// app.js
import { api } from './db.js';

let projetosCache = [];
let formulariosAdminCache = [];
let projetosAdminCache = [];
let fundoAdminCache = [];
let fundoTimer = null;

function esconderTudo() {
    ['site-publico', 'tela-formulario-cliente', 'tela-login', 'painel-admin'].forEach((id) => {
        document.getElementById(id).classList.add('hidden');
    });
}

function mostrarSite() {
    esconderTudo();
    document.getElementById('site-publico').classList.remove('hidden');
}

function showAlert(id, msg, type = 'success') {
    const el = document.getElementById(id);
    el.textContent = msg;
    el.className = `alert show alert-${type}`;
    setTimeout(() => el.classList.remove('show'), 5000);
}

function escapeAttr(val = '') {
    return String(val)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function verificarRota() {
    const hash = window.location.hash || '';
    if (hash === '#admin') abrirAreaAdmin();
    else if (hash.startsWith('#f=')) abrirFormularioCliente(hash.replace('#f=', '').trim());
    else mostrarSite();
}

// ================= FUNDO ROTATIVO (A CADA 5 MINUTOS) =================
async function carregarFundoHero() {
    const camadasEl = document.getElementById('hero-camadas');
    const { data } = await api.fundoHero.listarAtivos();
    const fotos = data && data.length
        ? data
        : [{ imagem_url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80' }];

    camadasEl.innerHTML = fotos
        .map((f, i) => `<div class="hero-bg ${i === 0 ? 'active' : ''}" style="background-image:url('${escapeAttr(f.imagem_url)}')"></div>`)
        .join('');

    if (fundoTimer) clearInterval(fundoTimer);
    if (fotos.length > 1) {
        let atual = 0;
        const cincoMinutosMs = 5 * 60 * 1000;
        fundoTimer = setInterval(() => {
            const divs = camadasEl.querySelectorAll('.hero-bg');
            divs[atual]?.classList.remove('active');
            atual = (atual + 1) % divs.length;
            divs[atual]?.classList.add('active');
        }, cincoMinutosMs);
    }
}

// ================= PROJETOS =================
async function carregarProjetosPublico() {
    const container = document.getElementById('lista-projetos-publico');
    const { data, error } = await api.projetos.listar();
    if (error || !data || data.length === 0) {
        container.innerHTML = '<p style="color:var(--muted);">Nenhum projeto publicado ainda.</p>';
        return;
    }
    projetosCache = data;
    container.innerHTML = data
        .map((p, idx) => `
            <article class="card" data-proj-idx="${idx}">
                <img src="${escapeAttr(p.imagem_url)}" alt="${escapeAttr(p.titulo)}" loading="lazy">
                <div class="card-body">
                    <div class="card-meta">${escapeAttr(p.categoria)}${p.ano ? ' • ' + p.ano : ''}</div>
                    <h3>${escapeAttr(p.titulo)}</h3>
                    <p>${escapeAttr(p.descricao || '')}</p>
                    <span class="card-link">Ver detalhes →</span>
                </div>
            </article>
        `)
        .join('');
}

function abrirModalProjeto(idx) {
    const p = projetosCache[idx];
    if (!p) return;
    document.getElementById('modal-img').src = p.imagem_url;
    document.getElementById('modal-meta').textContent = `${p.categoria}${p.ano ? ' • ' + p.ano : ''}`;
    document.getElementById('modal-titulo').textContent = p.titulo;
    document.getElementById('modal-conteudo').innerHTML = p.conteudo_html || `<p>${escapeAttr(p.descricao || '')}</p>`;
    document.getElementById('modal-projeto').classList.remove('hidden');
}

function fecharModalProjeto() {
    document.getElementById('modal-projeto').classList.add('hidden');
}

// ================= FORMULÁRIO DO CLIENTE =================
async function abrirFormularioCliente(codigo) {
    esconderTudo();
    document.getElementById('tela-formulario-cliente').classList.remove('hidden');
    const tituloEl = document.getElementById('cli-form-titulo');
    const saudacaoEl = document.getElementById('cli-form-saudacao');
    const formEl = document.getElementById('form-responder-cliente');
    const fimEl = document.getElementById('cli-form-finalizado');

    formEl.classList.add('hidden');
    fimEl.classList.add('hidden');

    const { data, error } = await api.formularios.buscarPorCodigo(codigo);
    if (error || !data) {
        tituloEl.textContent = 'Link não encontrado';
        saudacaoEl.textContent = 'Verifique com a Thais se o link está correto.';
        return;
    }

    tituloEl.textContent = data.titulo;
    if (data.status === 'respondido') {
        saudacaoEl.textContent = `Olá, ${data.nome_cliente}!`;
        fimEl.classList.remove('hidden');
        return;
    }

    saudacaoEl.textContent = data.descricao || `Olá, ${data.nome_cliente}! Responda abaixo para darmos andamento ao seu projeto.`;
    document.getElementById('cli-campos-perguntas').innerHTML = (data.perguntas || [])
        .map((q, i) => {
            if (q.tipo === 'arquivo') {
                return `<div class="form-group">
                    <label>${i + 1}. ${escapeAttr(q.texto)}</label>
                    <input type="file" accept="image/*,.pdf" data-perg="${escapeAttr(q.texto)}" data-tipo="arquivo">
                </div>`;
            }
            if (q.tipo === 'paragrafo') {
                return `<div class="form-group"><label>${i + 1}. ${escapeAttr(q.texto)}</label><textarea data-perg="${escapeAttr(q.texto)}" required></textarea></div>`;
            }
            return `<div class="form-group"><label>${i + 1}. ${escapeAttr(q.texto)}</label><input type="text" data-perg="${escapeAttr(q.texto)}" required></div>`;
        })
        .join('');

    formEl.dataset.formId = data.id;
    formEl.dataset.codigo = codigo;
    formEl.classList.remove('hidden');
}

// ================= ÁREA DA ARQUITETA =================
async function abrirAreaAdmin() {
    esconderTudo();
    const { data: { session } } = await api.auth.getSession();
    if (session) {
        document.getElementById('painel-admin').classList.remove('hidden');
        carregarDadosAdmin();
    } else {
        document.getElementById('tela-login').classList.remove('hidden');
    }
}

function adicionarLinhaPergunta(texto = '', tipo = 'texto_curto') {
    const div = document.createElement('div');
    div.className = 'pergunta-builder-row';
    div.innerHTML = `
        <input type="text" class="b-texto" value="${escapeAttr(texto)}" placeholder="Digite a pergunta..." style="flex:1; min-width:200px;" required>
        <select class="b-tipo" style="width:170px;">
            <option value="texto_curto" ${tipo === 'texto_curto' ? 'selected' : ''}>Resposta curta</option>
            <option value="paragrafo" ${tipo === 'paragrafo' ? 'selected' : ''}>Texto longo</option>
            <option value="arquivo" ${tipo === 'arquivo' ? 'selected' : ''}>Foto / Arquivo</option>
        </select>
        <button type="button" class="btn btn-danger btn-rem-perg">Remover</button>
    `;
    div.querySelector('.btn-rem-perg').addEventListener('click', () => div.remove());
    document.getElementById('builder-perguntas').appendChild(div);
}

function renderizarValorResposta(v) {
    if (v && typeof v === 'object' && v.arquivo_url) {
        const ehImagem = /\.(jpe?g|png|webp|gif)$/i.test(v.nome_arquivo || v.arquivo_url);
        return `<div>
            <a href="${escapeAttr(v.arquivo_url)}" target="_blank" rel="noopener">Abrir arquivo: ${escapeAttr(v.nome_arquivo || 'anexo')}</a>
            ${ehImagem ? `<img src="${escapeAttr(v.arquivo_url)}" class="resp-foto-preview" alt="Foto enviada pelo cliente">` : ''}
        </div>`;
    }
    return `<span>${escapeAttr(v ?? '-')}</span>`;
}

function renderizarEditorInline(targetId) {
    return `
        <div class="editor-toolbar" data-edit-toolbar="${targetId}">
            <button type="button" data-cmd="bold"><b>Negrito</b></button>
            <button type="button" data-cmd="italic"><i>Itálico</i></button>
            <button type="button" data-cmd="underline"><u>Sublinhado</u></button>
            <button type="button" data-cmd="formatBlock" data-val="h3">Título</button>
            <button type="button" data-cmd="insertUnorderedList">• Lista</button>
        </div>
        <div id="${targetId}" class="edit-editor-area" contenteditable="true"></div>
    `;
}

function renderizarFormulariosAdmin(forms) {
    const container = document.getElementById('lista-formularios-admin');
    if (!forms || !forms.length) {
        container.innerHTML = '<p style="color:var(--muted);">Nenhum link criado ainda.</p>';
        return;
    }

    container.innerHTML = forms
        .map((f) => {
            const link = window.location.origin + window.location.pathname + '#f=' + f.codigo_link;
            const resp = f.respostas_formulario && f.respostas_formulario[0] ? f.respostas_formulario[0].respostas : null;
            const perguntasResumo = (f.perguntas || [])
                .map((q) => `<li>${escapeAttr(q.texto)} <span class="badge">${escapeAttr(q.tipo)}</span></li>`)
                .join('');

            return `
            <div class="admin-item" data-item-id="${f.id}">
                <div class="admin-item-header">
                    <div>
                        <strong>${escapeAttr(f.nome_cliente)}</strong>
                        <span class="badge ${f.status === 'respondido' ? 'badge-ok' : 'badge-pendente'}" style="margin-left:6px;">
                            ${f.status === 'respondido' ? 'Respondido' : 'Aguardando cliente'}
                        </span>
                    </div>
                    <div class="admin-actions">
                        <button class="btn btn-outline btn-small" data-copy-link="${escapeAttr(link)}">Copiar Link</button>
                        <button class="btn btn-outline btn-small" data-edit-open="formularios_cliente" data-id="${f.id}">Editar</button>
                        <button class="btn btn-danger" data-del-tabela="formularios_cliente" data-del-id="${f.id}">Excluir</button>
                    </div>
                </div>
                <p style="font-size:0.86rem; color:var(--muted); margin-bottom:8px;">${escapeAttr(f.titulo)}</p>
                ${perguntasResumo ? `<ul style="margin:0 0 10px 18px; font-size:0.86rem; color:var(--muted);">${perguntasResumo}</ul>` : ''}
                ${resp ? `<div style="background:var(--bg); padding:12px; border-radius:6px; font-size:0.9rem;">
                    ${Object.entries(resp).map(([k, v]) => `<div style="margin-bottom:8px;"><strong>${escapeAttr(k)}:</strong> ${renderizarValorResposta(v)}</div>`).join('')}
                </div>` : ''}
                <div class="edit-panel hidden" data-edit-panel="formularios_cliente-${f.id}"></div>
            </div>`;
        })
        .join('');
}

function renderizarProjetosAdmin(projs) {
    const container = document.getElementById('lista-projetos-admin');
    if (!projs || !projs.length) {
        container.innerHTML = '<p style="color:var(--muted);">Nenhum projeto cadastrado.</p>';
        return;
    }

    container.innerHTML = projs
        .map((p) => `
            <div class="admin-item" data-item-id="${p.id}">
                <div class="admin-item-header">
                    <div><strong>${escapeAttr(p.titulo)}</strong> <span class="badge">${escapeAttr(p.categoria)}</span>${p.ano ? ` <span class="badge">${p.ano}</span>` : ''}</div>
                    <div class="admin-actions">
                        <button class="btn btn-outline btn-small" data-edit-open="projetos" data-id="${p.id}">Editar</button>
                        <button class="btn btn-danger" data-del-tabela="projetos" data-del-id="${p.id}">Excluir</button>
                    </div>
                </div>
                <p style="font-size:0.88rem; color:var(--muted);">${escapeAttr(p.descricao || '')}</p>
                <div class="edit-panel hidden" data-edit-panel="projetos-${p.id}"></div>
            </div>
        `)
        .join('');
}

function renderizarFundoAdmin(fundos) {
    const container = document.getElementById('lista-fundo-admin');
    if (!fundos || !fundos.length) {
        container.innerHTML = '<p style="color:var(--muted);">Nenhuma foto cadastrada no fundo.</p>';
        return;
    }

    container.innerHTML = fundos
        .map((f) => `
            <div class="admin-item" data-item-id="${f.id}">
                <div class="admin-item-header">
                    <div style="display:flex; align-items:center; gap:12px;">
                        <img src="${escapeAttr(f.imagem_url)}" alt="" style="width:84px; height:52px; object-fit:cover; border-radius:6px;">
                        <div>
                            <strong>#${f.ordem}</strong> ${escapeAttr(f.titulo || 'Foto de fundo')}
                            <span class="badge ${f.ativo ? 'badge-ok' : 'badge-pendente'}" style="margin-left:6px;">${f.ativo ? 'Ativa' : 'Pausada'}</span>
                        </div>
                    </div>
                    <div class="admin-actions">
                        <button class="btn btn-outline btn-small" data-edit-open="fundo_hero" data-id="${f.id}">Editar</button>
                        <button class="btn btn-danger" data-del-tabela="fundo_hero" data-del-id="${f.id}">Excluir</button>
                    </div>
                </div>
                <div class="edit-panel hidden" data-edit-panel="fundo_hero-${f.id}"></div>
            </div>
        `)
        .join('');
}

function abrirFormularioEdicao(tabela, id) {
    const panel = document.querySelector(`[data-edit-panel="${tabela}-${id}"]`);
    if (!panel) return;

    if (!panel.classList.contains('hidden')) {
        panel.classList.add('hidden');
        panel.innerHTML = '';
        return;
    }

    if (tabela === 'projetos') {
        const p = projetosAdminCache.find((item) => item.id === id);
        if (!p) return;
        const editorId = `edit-proj-editor-${id}`;
        panel.innerHTML = `
            <div class="form-group">
                <label>Título</label>
                <input type="text" class="e-proj-titulo" value="${escapeAttr(p.titulo)}" required>
            </div>
            <div class="edit-grid-2">
                <div class="form-group">
                    <label>Categoria</label>
                    <select class="e-proj-cat">
                        <option ${p.categoria === 'Residencial' ? 'selected' : ''}>Residencial</option>
                        <option ${p.categoria === 'Interiores' ? 'selected' : ''}>Interiores</option>
                        <option ${p.categoria === 'Comercial' ? 'selected' : ''}>Comercial</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Ano</label>
                    <input type="number" class="e-proj-ano" value="${escapeAttr(p.ano ?? '')}">
                </div>
            </div>
            <div class="form-group">
                <label>URL da foto principal</label>
                <input type="url" class="e-proj-img" value="${escapeAttr(p.imagem_url)}" required>
            </div>
            <div class="form-group">
                <label>Resumo curto</label>
                <input type="text" class="e-proj-desc" value="${escapeAttr(p.descricao || '')}">
            </div>
            <div class="form-group">
                <label>Texto completo (estilo Word)</label>
                ${renderizarEditorInline(editorId)}
            </div>
            <div class="admin-actions">
                <button type="button" class="btn btn-small" data-save-edit="projetos" data-id="${id}">Salvar Alterações</button>
                <button type="button" class="btn btn-outline btn-small" data-cancel-edit="${tabela}-${id}">Cancelar</button>
            </div>
        `;
        document.getElementById(editorId).innerHTML = p.conteudo_html || '';
        panel.classList.remove('hidden');
        return;
    }

    if (tabela === 'fundo_hero') {
        const f = fundoAdminCache.find((item) => item.id === id);
        if (!f) return;
        panel.innerHTML = `
            <div class="edit-grid-2">
                <div class="form-group">
                    <label>Descrição curta</label>
                    <input type="text" class="e-fundo-titulo" value="${escapeAttr(f.titulo || '')}">
                </div>
                <div class="form-group">
                    <label>Ordem</label>
                    <input type="number" class="e-fundo-ordem" value="${f.ordem ?? 1}">
                </div>
            </div>
            <div class="form-group">
                <label>URL da foto</label>
                <input type="url" class="e-fundo-img" value="${escapeAttr(f.imagem_url)}" required>
            </div>
            <div class="form-group">
                <label>Status no fundo rotativo</label>
                <select class="e-fundo-ativo">
                    <option value="true" ${f.ativo ? 'selected' : ''}>Ativa (aparece no site)</option>
                    <option value="false" ${!f.ativo ? 'selected' : ''}>Pausada (oculta do site)</option>
                </select>
            </div>
            <div class="admin-actions">
                <button type="button" class="btn btn-small" data-save-edit="fundo_hero" data-id="${id}">Salvar Alterações</button>
                <button type="button" class="btn btn-outline btn-small" data-cancel-edit="${tabela}-${id}">Cancelar</button>
            </div>
        `;
        panel.classList.remove('hidden');
        return;
    }

    if (tabela === 'formularios_cliente') {
        const f = formulariosAdminCache.find((item) => item.id === id);
        if (!f) return;
        const linhas = (f.perguntas || [])
            .map((q) => `
                <div class="pergunta-builder-row e-perg-row">
                    <input type="text" class="e-b-texto" value="${escapeAttr(q.texto)}" style="flex:1; min-width:200px;" required>
                    <select class="e-b-tipo" style="width:170px;">
                        <option value="texto_curto" ${q.tipo === 'texto_curto' ? 'selected' : ''}>Resposta curta</option>
                        <option value="paragrafo" ${q.tipo === 'paragrafo' ? 'selected' : ''}>Texto longo</option>
                        <option value="arquivo" ${q.tipo === 'arquivo' ? 'selected' : ''}>Foto / Arquivo</option>
                    </select>
                    <button type="button" class="btn btn-danger e-rem-perg">Remover</button>
                </div>
            `)
            .join('');

        panel.innerHTML = `
            <div class="form-group">
                <label>Nome do cliente</label>
                <input type="text" class="e-cli-nome" value="${escapeAttr(f.nome_cliente)}" required>
            </div>
            <div class="form-group">
                <label>Título do questionário</label>
                <input type="text" class="e-cli-titulo" value="${escapeAttr(f.titulo)}" required>
            </div>
            <div class="form-group">
                <label>Recado para o cliente</label>
                <input type="text" class="e-cli-desc" value="${escapeAttr(f.descricao || '')}">
            </div>
            <div class="form-group">
                <label>Status</label>
                <select class="e-cli-status">
                    <option value="pendente" ${f.status === 'pendente' ? 'selected' : ''}>Aguardando cliente</option>
                    <option value="respondido" ${f.status === 'respondido' ? 'selected' : ''}>Respondido</option>
                </select>
            </div>
            <div class="form-group">
                <label>Perguntas</label>
                <div class="e-perg-lista">${linhas}</div>
                <button type="button" class="btn btn-outline btn-small e-add-perg" style="margin-top:8px;">+ Adicionar pergunta</button>
            </div>
            <div class="admin-actions">
                <button type="button" class="btn btn-small" data-save-edit="formularios_cliente" data-id="${id}">Salvar Alterações</button>
                <button type="button" class="btn btn-outline btn-small" data-cancel-edit="${tabela}-${id}">Cancelar</button>
            </div>
        `;
        panel.classList.remove('hidden');
    }
}

async function salvarEdicao(tabela, id) {
    const panel = document.querySelector(`[data-edit-panel="${tabela}-${id}"]`);
    if (!panel) return;

    if (tabela === 'projetos') {
        const titulo = panel.querySelector('.e-proj-titulo').value.trim();
        const categoria = panel.querySelector('.e-proj-cat').value;
        const ano = parseInt(panel.querySelector('.e-proj-ano').value, 10) || null;
        const imagem_url = panel.querySelector('.e-proj-img').value.trim();
        const descricao = panel.querySelector('.e-proj-desc').value.trim();
        const conteudo_html = document.getElementById(`edit-proj-editor-${id}`)?.innerHTML.trim() || '';
        const { error } = await api.projetos.atualizar(id, { titulo, categoria, ano, imagem_url, descricao, conteudo_html });
        if (error) return alert('Erro ao atualizar projeto: ' + error.message);
        alert('Projeto atualizado!');
        await carregarDadosAdmin();
        await carregarProjetosPublico();
        return;
    }

    if (tabela === 'fundo_hero') {
        const titulo = panel.querySelector('.e-fundo-titulo').value.trim() || null;
        const ordem = parseInt(panel.querySelector('.e-fundo-ordem').value, 10) || 1;
        const imagem_url = panel.querySelector('.e-fundo-img').value.trim();
        const ativo = panel.querySelector('.e-fundo-ativo').value === 'true';
        const { error } = await api.fundoHero.atualizar(id, { titulo, ordem, imagem_url, ativo });
        if (error) return alert('Erro ao atualizar foto: ' + error.message);
        alert('Foto do fundo atualizada!');
        await carregarDadosAdmin();
        await carregarFundoHero();
        return;
    }

    if (tabela === 'formularios_cliente') {
        const nome_cliente = panel.querySelector('.e-cli-nome').value.trim();
        const titulo = panel.querySelector('.e-cli-titulo').value.trim();
        const descricao = panel.querySelector('.e-cli-desc').value.trim();
        const status = panel.querySelector('.e-cli-status').value;
        const perguntas = [];
        panel.querySelectorAll('.e-perg-row').forEach((row) => {
            const texto = row.querySelector('.e-b-texto').value.trim();
            const tipo = row.querySelector('.e-b-tipo').value;
            if (texto) perguntas.push({ texto, tipo });
        });
        if (!perguntas.length) return alert('Mantenha pelo menos uma pergunta.');

        const { error } = await api.formularios.atualizar(id, { nome_cliente, titulo, descricao, status, perguntas });
        if (error) return alert('Erro ao atualizar questionário: ' + error.message);
        alert('Questionário atualizado!');
        await carregarDadosAdmin();
    }
}

async function deletarItem(tabela, id) {
    if (!confirm('Tem certeza que deseja excluir?')) return;
    if (tabela === 'formularios_cliente') await api.formularios.excluir(id);
    if (tabela === 'projetos') await api.projetos.excluir(id);
    if (tabela === 'fundo_hero') await api.fundoHero.excluir(id);
    if (tabela === 'mensagens_contato') await api.mensagens.excluir(id);
    carregarDadosAdmin();
    carregarProjetosPublico();
    carregarFundoHero();
}

async function carregarDadosAdmin() {
    const [{ data: forms }, { data: projs }, { data: fundos }, { data: msgs }] = await Promise.all([
        api.formularios.listarComRespostas(),
        api.projetos.listar(),
        api.fundoHero.listarTodos(),
        api.mensagens.listar(),
    ]);

    formulariosAdminCache = forms || [];
    projetosAdminCache = projs || [];
    fundoAdminCache = fundos || [];

    renderizarFormulariosAdmin(formulariosAdminCache);
    renderizarProjetosAdmin(projetosAdminCache);
    renderizarFundoAdmin(fundoAdminCache);

    document.getElementById('lista-mensagens-admin').innerHTML = msgs && msgs.length
        ? msgs
            .map((m) => `
                <div class="admin-item">
                    <div class="admin-item-header">
                        <strong>${escapeAttr(m.nome)} — <span style="color:var(--muted); font-weight:400;">${escapeAttr(m.whatsapp_ou_email)}</span></strong>
                        <span class="badge">${new Date(m.criado_em).toLocaleDateString('pt-BR')}</span>
                    </div>
                    <p style="font-size:0.92rem; margin-bottom:10px;">${escapeAttr(m.mensagem)}</p>
                    <button class="btn btn-danger" data-del-tabela="mensagens_contato" data-del-id="${m.id}">Excluir</button>
                </div>
            `)
            .join('')
        : '<p style="color:var(--muted);">Nenhuma mensagem recebida ainda.</p>';
}

// ================= EVENTOS =================
function registrarEventos() {
    document.querySelectorAll('[data-nav="site"]').forEach((el) => {
        el.addEventListener('click', () => mostrarSite());
    });

    document.getElementById('btn-voltar-site').addEventListener('click', () => {
        window.location.hash = '#inicio';
    });

    document.getElementById('btn-logout').addEventListener('click', async () => {
        await api.auth.signOut();
        window.location.hash = '#inicio';
    });

    document.getElementById('lista-projetos-publico').addEventListener('click', (e) => {
        const card = e.target.closest('.card[data-proj-idx]');
        if (card) abrirModalProjeto(Number(card.dataset.projIdx));
    });

    document.getElementById('modal-close-btn').addEventListener('click', fecharModalProjeto);
    document.getElementById('modal-projeto').addEventListener('click', (e) => {
        if (e.target.id === 'modal-projeto') fecharModalProjeto();
    });

    document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.aba-conteudo').forEach((el) => el.classList.add('hidden'));
            document.querySelectorAll('.tab-btn').forEach((el) => el.classList.remove('active'));
            document.getElementById('aba-' + btn.dataset.tab).classList.remove('hidden');
            btn.classList.add('active');
        });
    });

    document.getElementById('btn-add-pergunta').addEventListener('click', () => adicionarLinhaPergunta());

    document.querySelectorAll('#form-novo-projeto .editor-toolbar button[data-cmd]').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.execCommand(btn.dataset.cmd, false, btn.dataset.val || null);
            document.getElementById('proj-editor').focus();
        });
    });

    document.getElementById('painel-admin').addEventListener('click', (e) => {
        const toolbarBtn = e.target.closest('[data-edit-toolbar] button[data-cmd]');
        if (toolbarBtn) {
            const targetId = toolbarBtn.closest('[data-edit-toolbar]').dataset.editToolbar;
            document.execCommand(toolbarBtn.dataset.cmd, false, toolbarBtn.dataset.val || null);
            document.getElementById(targetId)?.focus();
            return;
        }

        const addPergBtn = e.target.closest('.e-add-perg');
        if (addPergBtn) {
            const lista = addPergBtn.previousElementSibling;
            const row = document.createElement('div');
            row.className = 'pergunta-builder-row e-perg-row';
            row.innerHTML = `
                <input type="text" class="e-b-texto" placeholder="Digite a pergunta..." style="flex:1; min-width:200px;" required>
                <select class="e-b-tipo" style="width:170px;">
                    <option value="texto_curto">Resposta curta</option>
                    <option value="paragrafo">Texto longo</option>
                    <option value="arquivo">Foto / Arquivo</option>
                </select>
                <button type="button" class="btn btn-danger e-rem-perg">Remover</button>
            `;
            lista.appendChild(row);
            return;
        }

        const remPergBtn = e.target.closest('.e-rem-perg');
        if (remPergBtn) {
            remPergBtn.closest('.e-perg-row')?.remove();
            return;
        }

        const cancelBtn = e.target.closest('[data-cancel-edit]');
        if (cancelBtn) {
            const panel = document.querySelector(`[data-edit-panel="${cancelBtn.dataset.cancelEdit}"]`);
            if (panel) {
                panel.classList.add('hidden');
                panel.innerHTML = '';
            }
            return;
        }

        const saveBtn = e.target.closest('[data-save-edit]');
        if (saveBtn) {
            salvarEdicao(saveBtn.dataset.saveEdit, Number(saveBtn.dataset.id));
            return;
        }

        const editOpenBtn = e.target.closest('[data-edit-open]');
        if (editOpenBtn) {
            abrirFormularioEdicao(editOpenBtn.dataset.editOpen, Number(editOpenBtn.dataset.id));
            return;
        }

        const copyBtn = e.target.closest('[data-copy-link]');
        if (copyBtn) {
            navigator.clipboard?.writeText(copyBtn.dataset.copyLink);
            alert('Link copiado!');
            return;
        }

        const delBtn = e.target.closest('[data-del-tabela]');
        if (delBtn) {
            deletarItem(delBtn.dataset.delTabela, Number(delBtn.dataset.delId));
        }
    });

    document.getElementById('form-contato').addEventListener('submit', async (e) => {
        e.preventDefault();
        const { error } = await api.mensagens.enviar({
            nome: document.getElementById('contato-nome').value.trim(),
            whatsapp_ou_email: document.getElementById('contato-info').value.trim(),
            mensagem: document.getElementById('contato-msg').value.trim(),
        });
        if (error) showAlert('contato-alert', 'Não foi possível enviar: ' + error.message, 'error');
        else {
            showAlert('contato-alert', 'Mensagem enviada! Em breve a Thais entra em contato.');
            e.target.reset();
        }
    });

    document.getElementById('form-responder-cliente').addEventListener('submit', async (e) => {
        e.preventDefault();
        const formId = Number(e.target.dataset.formId);
        const codigo = e.target.dataset.codigo;
        const respostas = {};

        for (const el of e.target.querySelectorAll('[data-perg]')) {
            const pergunta = el.dataset.perg;
            if (el.dataset.tipo === 'arquivo') {
                const file = el.files?.[0];
                if (file) {
                    try {
                        respostas[pergunta] = await api.storage.uploadBriefing(codigo, file);
                    } catch (upErr) {
                        showAlert('cli-form-alert', 'Erro ao enviar arquivo: ' + upErr.message, 'error');
                        return;
                    }
                } else {
                    respostas[pergunta] = 'Nenhum arquivo enviado';
                }
            } else {
                respostas[pergunta] = el.value.trim();
            }
        }

        const { error } = await api.formularios.enviarResposta(formId, respostas);
        if (error) showAlert('cli-form-alert', 'Erro ao enviar: ' + error.message, 'error');
        else {
            e.target.classList.add('hidden');
            document.getElementById('cli-form-finalizado').classList.remove('hidden');
        }
    });

    document.getElementById('form-login').addEventListener('submit', async (e) => {
        e.preventDefault();
        const { error } = await api.auth.signIn(
            document.getElementById('login-email').value.trim(),
            document.getElementById('login-senha').value
        );
        if (error) showAlert('login-alert', 'E-mail ou senha incorretos.', 'error');
        else abrirAreaAdmin();
    });

    document.getElementById('form-criar-link-cliente').addEventListener('submit', async (e) => {
        e.preventDefault();
        const perguntas = [];
        document.querySelectorAll('#builder-perguntas .pergunta-builder-row').forEach((row) => {
            const texto = row.querySelector('.b-texto').value.trim();
            const tipo = row.querySelector('.b-tipo').value;
            if (texto) perguntas.push({ texto, tipo });
        });
        if (!perguntas.length) return alert('Adicione pelo menos uma pergunta.');

        const codigo_link = Math.random().toString(36).substring(2, 8);
        const { error } = await api.formularios.criar({
            codigo_link,
            nome_cliente: document.getElementById('novo-cli-nome').value.trim(),
            titulo: document.getElementById('novo-cli-titulo').value.trim(),
            descricao: document.getElementById('novo-cli-desc').value.trim(),
            perguntas,
        });
        if (error) return alert('Erro ao criar link: ' + error.message);

        const link = window.location.origin + window.location.pathname + '#f=' + codigo_link;
        navigator.clipboard?.writeText(link);
        alert('Link criado e copiado!\n\n' + link);
        e.target.reset();
        carregarDadosAdmin();
    });

    document.getElementById('form-novo-projeto').addEventListener('submit', async (e) => {
        e.preventDefault();
        const { error } = await api.projetos.criar({
            titulo: document.getElementById('proj-titulo').value.trim(),
            categoria: document.getElementById('proj-categoria').value,
            ano: parseInt(document.getElementById('proj-ano').value, 10) || null,
            imagem_url: document.getElementById('proj-img').value.trim(),
            descricao: document.getElementById('proj-desc').value.trim(),
            conteudo_html: document.getElementById('proj-editor').innerHTML.trim(),
        });
        if (error) return alert('Erro ao publicar: ' + error.message);
        e.target.reset();
        document.getElementById('proj-editor').innerHTML = '';
        carregarDadosAdmin();
        carregarProjetosPublico();
        alert('Projeto publicado!');
    });

    document.getElementById('form-novo-fundo').addEventListener('submit', async (e) => {
        e.preventDefault();
        const { error } = await api.fundoHero.criar({
            titulo: document.getElementById('fundo-titulo').value.trim() || null,
            imagem_url: document.getElementById('fundo-img').value.trim(),
            ordem: parseInt(document.getElementById('fundo-ordem').value, 10) || 1,
        });
        if (error) return alert('Erro ao salvar foto: ' + error.message);
        e.target.reset();
        carregarDadosAdmin();
        carregarFundoHero();
        alert('Foto adicionada ao fundo rotativo!');
    });
}

window.addEventListener('hashchange', verificarRota);
window.addEventListener('DOMContentLoaded', () => {
    registrarEventos();
    carregarFundoHero();
    carregarProjetosPublico();
    adicionarLinhaPergunta('Qual é o principal objetivo da reforma ou obra?', 'paragrafo');
    adicionarLinhaPergunta('Envie uma foto do espaço atual ou planta (se tiver)', 'arquivo');
    verificarRota();
});