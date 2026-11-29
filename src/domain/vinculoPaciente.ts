import { FichaCompletaApi, TransfusaoApi } from '@/services/api'
import { formatarData } from '@/utils/formatacao'
import { IdentificacaoRevisao, TransfusaoRevisao } from './revisao'
import { normalizarAboRh, normalizarRaca, traduzirAboRh, traduzirRaca, traduzirSexo } from './traducao'

// Ligar a ficha em revisão a um paciente que já está no banco (botão "Pesquisar paciente").

export type CampoIdentificacao = keyof IdentificacaoRevisao
export type ValoresIdentificacao = Record<CampoIdentificacao, string | null>

/** Campo em que o cadastro e a ficha nova têm valores diferentes: a revisora escolhe um. */
export interface Divergencia {
  campo: CampoIdentificacao
  banco: string
  ficha: string
}

/** Cadastro do paciente no mesmo formato dos campos da tela de revisão. */
export function identificacaoDoBanco(p: FichaCompletaApi['paciente']): ValoresIdentificacao {
  return {
    nome: p.nome,
    prontuario: p.prontuario === null ? null : String(p.prontuario),
    dataNascimento: p.dataNascimento || null,
    sexo: p.sexo,
    nomeMae: p.nomeMae,
    racaCor: normalizarRaca(p.raca) ?? p.raca,
    aboRh: normalizarAboRh(p.aboRh) ?? p.aboRh,
    municipio: p.municipio,
    diagnostico: p.diagnostico,
    cartaoSus: p.cartaoSus
  }
}

// "Cuiabá / MT" e "cuiaba/mt" são o mesmo valor.
const comparavel = (v: string) =>
  v.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '').toLowerCase()

/** Campos vazios na ficha que o cadastro preenche, e os que divergem. */
export function compararComBanco(ficha: IdentificacaoRevisao, banco: ValoresIdentificacao) {
  const preencher: CampoIdentificacao[] = []
  const divergencias: Divergencia[] = []
  for (const campo of Object.keys(banco) as CampoIdentificacao[]) {
    const doBanco = banco[campo]
    const daFicha = ficha[campo].valor
    if (!doBanco) continue
    if (!daFicha) preencher.push(campo)
    else if (comparavel(doBanco) !== comparavel(daFicha)) divergencias.push({ campo, banco: doBanco, ficha: daFicha })
  }
  return { preencher, divergencias }
}

/** Valor como a revisora lê (data em dd/mm/aaaa, rótulos de sexo, raça e ABO/Rh). */
export function textoDoValor(campo: CampoIdentificacao, valor: string): string {
  if (campo === 'dataNascimento') return formatarData(valor)
  if (campo === 'sexo') return traduzirSexo(valor)
  if (campo === 'racaCor') return traduzirRaca(valor)
  if (campo === 'aboRh') return traduzirAboRh(valor)
  return valor
}

// ── Transfusões já gravadas no prontuário do paciente vinculado ──

const ROTULOS_TRANSFUSAO: Partial<Record<keyof TransfusaoRevisao, string>> = {
  dataEnvio: 'data', tipoHemocomponente: 'hemocomponente', grsRhd: 'GR.S/RhD', volMl: 'volume',
  testesPai: 'PAI', provaCruzada: 'prova cruzada', destino: 'destino', instituicaoDestino: 'instituição',
  responsavelLiberacao: 'responsável'
}

/** Transfusão do banco no formato da linha da tela de revisão. */
export function transfusaoDoBanco(t: TransfusaoApi): TransfusaoRevisao {
  return {
    dataEnvio: t.dataEnvio.slice(0, 10),
    tipoHemocomponente: t.tipoHemocomponente,
    numeroDoacao: t.numeroDoacao,
    grsRhd: traduzirAboRh(t.grsRhd),
    volMl: String(t.volMl),
    testesPai: t.testesPai,
    provaCruzada: t.provaCruzada,
    destino: t.destino,
    instituicaoDestino: t.instituicaoDestino ?? null,
    responsavelLiberacao: t.responsavelLiberacao
  }
}

/** Campos em que a linha da ficha difere da transfusão gravada. Vazio na ficha não conta: não apaga o banco. */
export function diferencasDaTransfusao(linha: TransfusaoRevisao, t: TransfusaoApi): string[] {
  const banco = transfusaoDoBanco(t)
  // "Cuiabá" e "Cuiabá / MT" são o mesmo destino
  const texto = (k: keyof TransfusaoRevisao, v: string | null) =>
    comparavel((k === 'destino' ? v?.split('/')[0] : v) ?? '')
  return (Object.keys(ROTULOS_TRANSFUSAO) as (keyof TransfusaoRevisao)[])
    .filter(k => linha[k] && texto(k, linha[k]) !== texto(k, banco[k]))
    .map(k => ROTULOS_TRANSFUSAO[k] as string)
}
