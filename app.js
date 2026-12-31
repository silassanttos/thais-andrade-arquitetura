// app.js
import { api } from './db.js';

let projetosCache = [];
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
        .map((f, i) => `<div class="hero-bg ${i === 0 ? 'active' : ''}" style="background-image:url('${f.imagem_url}')"></div>`)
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
                <img src="${p.imagem_url}" alt="${p.titulo}" loading="lazy">
                <div class="card-body">
                    <div class="card-meta">${p.categoria}${p.ano ? ' • ' + p.ano : ''}</div>
                    <h3>${p.titulo}</h3>
                    <p>${p.descricao || ''}</p>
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
    document.getElementById('modal-conteudo').innerHTML = p.conteudo_html || `<p>${p.descricao || ''}</p>`;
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
                    <label>${i + 1}. ${q.texto}</label>
                    <input type="file" accept="image/*,.pdf" data-perg="${q.texto}" data-tipo="arquivo">
                </div>`;
            }
            if (q.tipo === 'paragrafo') {
                return `<div class="form-group"><label>${i + 1}. ${q.texto}</label><textarea data-perg="${q.texto}" required></textarea></div>`;
            }
            return `<div class="form-group"><label>${i + 1}. ${q.texto}</label><input type="text" data-perg="${q.texto}" required></div>`;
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
        <input type="text" class="b-texto" value="${texto}" placeholder="Digite a pergunta..." style="flex:1; min-width:200px;" required>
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
            <a href="${v.arquivo_url}" target="_blank" rel="noopener">Abrir arquivo: ${v.nome_arquivo || 'anexo'}</a>
            ${ehImagem ? `<img src="${v.arquivo_url}" class="resp-foto-preview" alt="Foto enviada pelo cliente">` : ''}
        </div>`;
    }
    return `<span>${v ?? '-'}</span>`;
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
    const { data: forms } = await api.formularios.listarComRespostas();
    document.getElementById('lista-formularios-admin').innerHTML = forms && forms.length
        ? forms
            .map((f) => {
                const link = window.location.origin + window.location.pathname + '#f=' + f.codigo_link;
                const resp = f.respostas_formulario && f.respostas_formulario[0] ? f.respostas_formulario[0].respostas : null;
                return `
                <div class="admin-item">
                    <div class="admin-item-header">
                        <div>
                            <strong>${f.nome_cliente}</strong>
                            <span class="badge ${f.status === 'respondido' ? 'badge-ok' : 'badge-pendente'}" style="margin-left:6px;">
                                ${f.status === 'respondido' ? 'Respondido' : 'Aguardando cliente'}
                            </span>
                        </div>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            <button class="btn btn-outline btn-small" data-copy-link="${link}">Copiar Link</button>
                            <button class="btn btn-danger" data-del-tabela="formularios_cliente" data-del-id="${f.id}">Excluir</button>
                        </div>
                    </div>
                    <p style="font-size:0.86rem; color:var(--muted); margin-bottom:8px;">${f.titulo}</p>
                    ${resp ? `<div style="background:var(--bg); padding:12px; border-radius:6px; font-size:0.9rem;">
                        ${Object.entries(resp).map(([k, v]) => `<div style="margin-bottom:8px;"><strong>${k}:</strong> ${renderizarValorResposta(v)}</div>`).join('')}
                    </div>` : ''}
                </div>`;
            })
            .join('')
        : '<p style="color:var(--muted);">Nenhum link criado ainda.</p>';

    const { data: projs } = await api.projetos.listar();
    document.getElementById('lista-projetos-admin').innerHTML = (projs || [])
        .map((p) => `
            <div class="admin-item" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <div><strong>${p.titulo}</strong> <span class="badge">${p.categoria}</span></div>
                <button class="btn btn-danger" data-del-tabela="projetos" data-del-id="${p.id}">Excluir</button>
            </div>
        `)
        .join('');

    const { data: fundos } = await api.fundoHero.listarTodos();
    document.getElementById('lista-fundo-admin').innerHTML = (fundos || [])
        .map((f) => `
            <div class="admin-item" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                <div style="display:flex; align-items:center; gap:12px;">
                    <img src="${f.imagem_url}" alt="" style="width:84px; height:52px; object-fit:cover; border-radius:6px;">
                    <div><strong>#${f.ordem}</strong> ${f.titulo || 'Foto de fundo'}</div>
                </div>
                <button class="btn btn-danger" data-del-tabela="fundo_hero" data-del-id="${f.id}">Excluir</button>
            </div>
        `)
        .join('');

    const { data: msgs } = await api.mensagens.listar();
    document.getElementById('lista-mensagens-admin').innerHTML = msgs && msgs.length
        ? msgs
            .map((m) => `
                <div class="admin-item">
                    <div class="admin-item-header">
                        <strong>${m.nome} — <span style="color:var(--muted); font-weight:400;">${m.whatsapp_ou_email}</span></strong>
                        <span class="badge">${new Date(m.criado_em).toLocaleDateString('pt-BR')}</span>
                    </div>
                    <p style="font-size:0.92rem; margin-bottom:10px;">${m.mensagem}</p>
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

    document.querySelectorAll('.editor-toolbar button[data-cmd]').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.execCommand(btn.dataset.cmd, false, btn.dataset.val || null);
            document.getElementById('proj-editor').focus();
        });
    });

    document.getElementById('painel-admin').addEventListener('click', (e) => {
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