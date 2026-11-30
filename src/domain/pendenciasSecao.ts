import { buscarCidades, buscarColaboradores, doacoesExistentes } from '@/services/api'
import { semAcento } from '@/utils/formatacao'
import {
  doGrupo, IdentificacaoRevisao, ImunohematologiaRevisao, PesquisaBioRadRevisao, TransfusaoRevisao
} from './revisao'

// O que impede uma seção da revisão de ser salva/fechada: campo obrigatório vazio, leitura incerta,
// colaborador ou cidade que não estão no cadastro. Cada função devolve as mensagens da seção.

// Só colaborador ativo: inativo não pode ser escolhido nem ficar em linha nova.
async function colaboradorCadastrado(nome: string): Promise<boolean> {
  const lista = await buscarColaboradores(nome)
  return lista.some(c => semAcento(c.nome) === semAcento(nome))
}

// "Cuiabá / MT": nome e UF precisam bater com o cadastro.
async function cidadeCadastrada(texto: string): Promise<boolean> {
  const [nome, uf = ''] = texto.split('/').map(parte => parte.trim())
  if (!nome || uf.length !== 2) return false
  const lista = await buscarCidades(nome)
  return lista.some(c => semAcento(c.nomeCidade) === semAcento(nome) && c.estados.uf.toUpperCase() === uf.toUpperCase())
}

async function conferirCadastros(
  colaboradores: [string, string | null][],
  cidades: [string, string | null][]
): Promise<string[]> {
  const erros = await Promise.all([
    ...colaboradores.filter(([, nome]) => nome?.trim()).map(async ([rotulo, nome]) =>
      (await colaboradorCadastrado(nome!.trim())) ? null : `${rotulo}: selecione um colaborador da lista ou cadastre "${nome}".`),
    ...cidades.filter(([, cidade]) => cidade?.trim()).map(async ([rotulo, cidade]) =>
      (await cidadeCadastrada(cidade!)) ? null : `${rotulo}: selecione uma cidade da lista (Cidade / UF).`)
  ])
  return erros.filter((e): e is string => !!e)
}

const incertos = (grupo: object) =>
  doGrupo(grupo).filter(c => c.estado === 'incerto').map(c => `${c.rotulo}: leitura incerta a confirmar.`)

export async function pendenciasIdentificacao(id: IdentificacaoRevisao): Promise<string[]> {
  return [
    ...(id.nome.valor ? [] : ['Nome do receptor é obrigatório.']),
    ...incertos(id),
    ...(await conferirCadastros([], [['Município', id.municipio.valor]]))
  ]
}

const preenchida = (t: TransfusaoRevisao) => Object.values(t).some(v => v !== null && v !== '')

// listas: opções dos selects; valor lido pela IA fora da lista não pode ser gravado.
// noBanco: nº das doações já gravadas (abertas em "Editar"): o responsável delas não muda e não é conferido.
export async function pendenciasTransfusoes(
  linhas: TransfusaoRevisao[],
  listas: Partial<Record<keyof TransfusaoRevisao, string[]>> = {},
  noBanco: string[] = []
): Promise<string[]> {
  const obrigatorios: [keyof TransfusaoRevisao, string][] = [
    ['dataEnvio', 'data do envio'], ['tipoHemocomponente', 'hemocomponente'], ['numeroDoacao', 'nº da doação'],
    ['grsRhd', 'GR.S/RhD'], ['volMl', 'volume'], ['destino', 'cidade de destino']
  ]
  const faltando = linhas.flatMap((t, i) => {
    if (!preenchida(t)) return []
    const vazios = obrigatorios.filter(([campo]) => !t[campo]?.trim()).map(([, rotulo]) => rotulo)
    const foraDaLista = Object.entries(listas).filter(([campo, lista]) => {
      const valor = t[campo as keyof TransfusaoRevisao]
      return valor && !lista!.includes(valor)
    }).map(([campo]) => `"${t[campo as keyof TransfusaoRevisao]}"`)
    return [
      ...(vazios.length ? [`${i + 1}ª transfusão: preencha ${vazios.join(', ')}.`] : []),
      ...(foraDaLista.length ? [`${i + 1}ª transfusão: ${foraDaLista.join(', ')} não está no cadastro, selecione uma opção da lista.`] : [])
    ]
  })
  const cadastros = await conferirCadastros(
    linhas.map((t, i) => [
      `Responsável da ${i + 1}ª transfusão`,
      noBanco.includes(t.numeroDoacao?.trim() ?? '') ? null : t.responsavelLiberacao
    ]),
    linhas.map((t, i) => [`Destino da ${i + 1}ª transfusão`, t.destino])
  )
  // Linha nova com nº de doação que já está no banco (o nº é único)
  const novos = linhas.map(t => t.numeroDoacao?.trim() ?? '').filter(n => n && !noBanco.includes(n))
  const existentes = (await doacoesExistentes([...new Set(novos)]))
    .map(n => `Já existe uma transfusão com o número de doação ${n} no banco.`)
  return [...faltando, ...existentes, ...cadastros]
}

// Bio-Rad: sem a data a folha não é gravada no aprovar.
export function pendenciasBioRad(p: PesquisaBioRadRevisao): string[] {
  const temDados = doGrupo(p).some(c => c !== p.data && 'valor' in c && c.valor) ||
    p.reacoes.some(r => r.coombs || r.enzima || r.frio)
  return [
    ...(temDados && !p.data.valor ? [`${p.documento}: a data é obrigatória.`] : []),
    ...incertos(p)
  ]
}

// Pesquisa imuno-hematológica: sem a data do exame a pesquisa não é gravada no aprovar.
export async function pendenciasImunohematologia(ih: ImunohematologiaRevisao): Promise<string[]> {
  const temDados = doGrupo(ih).some(c => c !== ih.dataExame && 'valor' in c && c.valor) ||
    ih.anticorpos.length > 0 || Object.values(ih.fenotipo).some(Boolean)
  return [
    ...(temDados && !ih.dataExame.valor ? ['Data do exame é obrigatória.'] : []),
    ...incertos(ih),
    ...(await conferirCadastros([['Responsável técnico', ih.responsavelTecnico.valor]], []))
  ]
}
