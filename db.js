// db.js
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_CONFIG } from './config.js';

const client = createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.publishableKey);

export const api = {
    auth: {
        getSession: () => client.auth.getSession(),
        signIn: (email, password) => client.auth.signInWithPassword({ email, password }),
        signOut: () => client.auth.signOut(),
    },
    projetos: {
        listar: () => client.from('projetos').select('*').order('criado_em', { ascending: false }),
        criar: (payload) => client.from('projetos').insert([payload]),
        atualizar: (id, payload) => client.from('projetos').update(payload).eq('id', id),
        excluir: (id) => client.from('projetos').delete().eq('id', id),
    },
    fundoHero: {
        listarAtivos: () => client.from('fundo_hero').select('*').eq('ativo', true).order('ordem'),
        listarTodos: () => client.from('fundo_hero').select('*').order('ordem'),
        criar: (payload) => client.from('fundo_hero').insert([payload]),
        atualizar: (id, payload) => client.from('fundo_hero').update(payload).eq('id', id),
        excluir: (id) => client.from('fundo_hero').delete().eq('id', id),
    },
    formularios: {
        buscarPorCodigo: (codigo) =>
            client.from('formularios_cliente').select('*').eq('codigo_link', codigo).single(),
        listarComRespostas: () =>
            client.from('formularios_cliente').select('*, respostas_formulario(*)').order('criado_em', { ascending: false }),
        criar: (payload) => client.from('formularios_cliente').insert([payload]),
        atualizar: (id, payload) => client.from('formularios_cliente').update(payload).eq('id', id),
        enviarResposta: (formularioId, respostas) =>
            client.from('respostas_formulario').insert([{ formulario_id: formularioId, respostas }]),
        excluir: (id) => client.from('formularios_cliente').delete().eq('id', id),
    },
    mensagens: {
        enviar: (payload) => client.from('mensagens_contato').insert([payload]),
        listar: () => client.from('mensagens_contato').select('*').order('criado_em', { ascending: false }),
        excluir: (id) => client.from('mensagens_contato').delete().eq('id', id),
    },
    storage: {
        async uploadBriefing(codigo, file) {
            const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
            const caminho = `${codigo}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
            const { error } = await client.storage.from(SUPABASE_CONFIG.bucketBriefing).upload(caminho, file);
            if (error) throw error;
            const { data } = client.storage.from(SUPABASE_CONFIG.bucketBriefing).getPublicUrl(caminho);
            return { arquivo_url: data.publicUrl, nome_arquivo: file.name };
        },
    },
};