import { FichaCompletaApi } from '@/services/api'
import { formatarData } from '@/utils/formatacao'
import { IdentificacaoRevisao } from './revisao'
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
